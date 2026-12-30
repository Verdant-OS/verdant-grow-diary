// ai-doctor-review — first live AI review slice. Server-side validated.
// Never returns raw model text. A private completion fact is recorded only
// after a fresh response passes the contract. Fails closed.
//
// Hard constraints:
//  - No direct DB writes. Credit spending/refunds, atomic result/receipt finalization,
//    and one protected fresh-review completion RPC are the only persistence.
//    No ai_doctor_sessions / alerts / action_queue / sensor_readings writes.
//    No equipment / device control.
//  - GEMINI_API_KEY stays server-only. Never echoed to client.
//  - Response is always { ok: true, result, credit? } or
//    { ok: false, reason, credit? }.
//  - Model tier + weight are decided SERVER-SIDE. Client cannot self-discount.
//  - Logs include only safe status/reason codes — never raw model text,
//    full packets, secrets, tokens, or unvalidated AI output.
//
// Deployment order is mandatory:
// 0. Drain old ai-doctor-review Edge traffic before the receipt migration; a
//    stale build can otherwise create a cache-only result with no receipt.
// 1. Provision server-only AI_DOCTOR_RECEIPT_HMAC_KEY (32+ UTF-8 bytes) and
//    set AI_DOCTOR_RECEIPT_HMAC_KEY_ID configuration; rotate them together.
// 2. Apply 20260719043000_ai_credit_result_cache.sql, then
//    20260719180000_ai_doctor_review_evidence_receipts.sql.
// Apply both migrations before deploying this function.
// 3. Deploy this function, then publish the client with optional session/collection metadata.
// Reopen traffic only after the new finalizer smoke passes; do not roll back to
// a pre-receipt Edge build without a deliberate compatibility procedure.
// Cached replays are immutable original responses. They are never re-grounded
// against a newer client packet and never refunded from the cached branch:
// idempotency does not bind the old packet. A future receipt/cache schema
// marker is required before legacy cache rows can be distinguished as grounded.

import { readJsonUntilAbort } from "../_shared/providerBody.ts";
import { validateAiDoctorReviewResult } from "./contract.ts";
// All src/lib touch-points routed through _shared/ shims. See
// _shared/unionEntitlementLookup.ts for the re-export convention: this
// function must not import from ../../../src/lib (any depth) directly.
// (Do not write the glob form here — a "/" + "*" sequence inside a line
// comment opens a phantom block for the naive comment-strippers used by
// the static boundary tests, swallowing real code between comments.)
import { buildAiDoctorPromptMessages } from "../_shared/aiDoctorPromptAssembly.ts";
import { parseAiDoctorReviewRequestEnvelope } from "../_shared/aiDoctorReviewRequestTransportRules.ts";
import { validateAndNormalizeAiDoctorReviewRequestPacket } from "../_shared/aiDoctorReviewRequestPacketValidationRules.ts";
import { applyStageTargetSeverityToPacket } from "../_shared/aiDoctorPacketStageTargetRules.ts";
import { applyServerFreshnessToPacket } from "../_shared/aiDoctorPacketServerFreshnessRules.ts";
import { validateAiDoctorReviewGrounding } from "../_shared/aiDoctorReviewGroundingRules.ts";
import {
  buildAiDoctorReviewEvidenceReceiptSnapshot,
  isAiDoctorReviewEvidenceAcceptanceCoherentWithPacket,
  isAiDoctorReviewEvidenceReceiptSnapshot,
  normalizeAiDoctorReviewEvidenceAcceptance,
} from "../_shared/aiDoctorReviewEvidenceReceiptRules.ts";
import {
  classifyAiDoctorCreditSpend,
  isConfirmedAiDoctorCreditRefund,
  parseAiDoctorResultAttachment,
} from "../_shared/aiDoctorCreditReplayRules.ts";
import { resolveRequiredServerBillingEnvironment } from "../_shared/unionEntitlementLookup.ts";
// Measurement-only cost wiring. Pure helpers; no persistence, no I/O.
import {
  attachProviderResponseUsageToAiDoctorPromptMeasurement,
  buildAiDoctorPromptMeasurement,
} from "../_shared/cost.ts";
import {
  buildGeminiDirectChatRequest,
  lookupGeminiDirectRoute,
  readGeminiDirectApiKey,
  resolveGeminiDirectChat,
} from "../_shared/geminiDirectChat.ts";
import {
  formatAiDoctorUnexpectedLog,
  type AiDoctorUnexpectedStage,
} from "../_shared/aiDoctorUnexpectedFailureLogRules.ts";
import {
  captureAiGeneration,
  requestGrantsAnalyticsCapture,
} from "../_shared/posthogAiObservability.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-retry-count, x-verdant-analytics-consent",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};

type AiDoctorCreateClient = (
  url: string,
  key: string,
  options?: Record<string, unknown>,
) => {
  auth: { getUser(): Promise<{ data: { user: { id: string } | null } | null }> };
  rpc(
    name: string,
    params?: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

export type AiDoctorHandlerDeps = {
  createClient?: AiDoctorCreateClient;
};

// The specifier must stay a string literal. Supabase bundles only the imports
// it can see in the source; a computed specifier left supabase-js out of the
// deployed function, which then threw TypeError at stage=auth (live log
// 2026-12-04). Tests inject createClient and never load this module.
async function loadSupabaseClientFactory(): Promise<AiDoctorCreateClient> {
  const mod = await import("./supabaseClientFactory.ts");
  return mod.createClient as unknown as AiDoctorCreateClient;
}

const TIMEOUT_MS = 25_000;
// S2: server-pinned tier/feature. Escalation is deferred.
const FEATURE = "ai_doctor_review";
const MODEL_TIER = "standard";
const doctorRoute = lookupGeminiDirectRoute(FEATURE, MODEL_TIER);
if (!doctorRoute.ok) {
  throw new Error("ai-doctor-review standard Gemini route is not configured");
}
const GATEWAY_URL = doctorRoute.url;
const MODEL = doctorRoute.recordedModelId;
const WIRE_MODEL = doctorRoute.geminiModelId;
// Ceiling on one Gemini reply, sent as max_tokens. Google counts thinking
// tokens toward the output limit (ai.google.dev/gemini-api/docs/thinking), and
// gemini-3-flash-preview thinks at "high" by default. Google publishes no
// token budget for that level, so the cap plans on 24,576 thinking tokens (the
// "high" budget ai.google.dev/gemini-api/docs/openai gives for 2.5 models)
// plus 8,192 for the review itself, and halves the model's own 65,536-token
// output limit. A reply that hits it is refunded through the existing "parse"
// path below.
export const AI_DOCTOR_REVIEW_MAX_OUTPUT_TOKENS = 32_768;
const COMPLETION_WRITE_TIMEOUT_MS = 1_500;
const RESULT_PERSISTENCE_TIMEOUT_MS = 3_000;
const TOOL_SCHEMA_VERSION = "ai-doctor-review-tool-v1";
// v2 signs the native Gemini id in WIRE_MODEL. v1 receipts stay historical:
// they were signed with the provider-prefixed model id under the same field.
const PROMPT_CONTRACT_VERSION = "ai-doctor-review-prompt-v2";
const RECEIPT_HMAC_SECRET_ENV = "AI_DOCTOR_RECEIPT_HMAC_KEY";
const RECEIPT_HMAC_KEY_ID_ENV = "AI_DOCTOR_RECEIPT_HMAC_KEY_ID";

// Base system prompt is composed inside buildAiDoctorPromptMessages so
// imported CSV/XLSX history guidance and missing-live-readings notes can
// be appended deterministically without duplicating copy in this file.

const TOOL_SCHEMA = {
  type: "function" as const,
  function: {
    name: "submit_ai_doctor_review",
    description: "Return a cautious AI Doctor review for the supplied plant.",
    parameters: {
      type: "object",
      properties: {
        summary: { type: "string" },
        likely_issue: { type: "string" },
        confidence: { type: "string", enum: ["low", "medium", "high"] },
        evidence: { type: "array", items: { type: "string" } },
        missing_information: { type: "array", items: { type: "string" } },
        possible_causes: { type: "array", items: { type: "string" } },
        immediate_action: { type: "string" },
        what_not_to_do: { type: "string" },
        twenty_four_hour_follow_up: { type: "string" },
        three_day_recovery_plan: { type: "string" },
        risk_level: {
          type: "string",
          enum: ["low", "watch", "elevated", "high"],
        },
      },
      required: [
        "summary",
        "likely_issue",
        "confidence",
        "evidence",
        "missing_information",
        "possible_causes",
        "immediate_action",
        "what_not_to_do",
        "twenty_four_hour_follow_up",
        "three_day_recovery_plan",
        "risk_level",
      ],
      additionalProperties: false,
    },
  },
};

function calmFailure(reason: string, extra?: Record<string, unknown>): Response {
  return new Response(JSON.stringify({ ok: false, reason, ...(extra ?? {}) }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function safeOk(result: unknown, credit?: Record<string, unknown>): Response {
  return new Response(JSON.stringify({ ok: true, result, ...(credit ? { credit } : {}) }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function buildAiCreditReceiptContext(
  spend: Record<string, unknown>,
  replayed = false,
): Record<string, unknown> {
  return {
    remaining: spend.remaining,
    scope: spend.scope,
    scope_used: spend.scope_used,
    scope_limit: spend.scope_limit,
    plan_id: spend.plan_id,
    funded_by: spend.funded_by,
    pack_balance: spend.pack_balance,
    ...(replayed ? { replayed: true } : {}),
  };
}

function isUuid(s: unknown): s is string {
  return (
    typeof s === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
  );
}

function isReceiptHmacKeyId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,80}$/.test(value);
}

/**
 * Computes a server-keyed integrity HMAC over the exact outbound request frame.
 * Neither the prompt text nor the HMAC secret is returned, stored in browser
 * rows, or logged. The HMAC is not used to authorize, price, or select a model.
 */
export function buildAiDoctorSigningFrame(
  prompt: ReturnType<typeof buildAiDoctorPromptMessages>,
): string {
  return JSON.stringify({
    version: PROMPT_CONTRACT_VERSION,
    model: WIRE_MODEL,
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ],
    tools: [TOOL_SCHEMA],
    tool_choice: { type: "function", function: { name: "submit_ai_doctor_review" } },
  });
}

export async function signAiDoctorPrompt(
  prompt: ReturnType<typeof buildAiDoctorPromptMessages>,
  secret: string,
): Promise<string> {
  const frame = buildAiDoctorSigningFrame(prompt);
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(frame));
  const hex = Array.from(new Uint8Array(signature), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `hmac-sha256:${hex}`;
}
async function settleResultPersistence<T>(operation: PromiseLike<T>): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(operation),
      new Promise<never>((_resolve, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error("result_persistence_timeout")),
          RESULT_PERSISTENCE_TIMEOUT_MS,
        );
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

/**
 * Records only the fact that a freshly generated, contract-validated review
 * completed. It deliberately runs after the provider/result boundary and
 * never changes the grower's response if measurement storage is unavailable.
 */
async function recordFreshAiDoctorReviewCompletion(userId: string, spendId: string): Promise<void> {
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  if (!serviceRoleKey || !supabaseUrl) {
    console.log("ai-doctor-review completion=unavailable");
    return;
  }

  try {
    const serviceSupabase = (await loadSupabaseClientFactory())(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const { data, error } = await Promise.race([
        serviceSupabase.rpc("record_ai_doctor_review_completion", {
          p_spend_id: spendId,
          p_expected_user_id: userId,
        }),
        new Promise<never>((_resolve, reject) => {
          timeoutId = setTimeout(
            () => reject(new Error("completion_timeout")),
            COMPLETION_WRITE_TIMEOUT_MS,
          );
        }),
      ]);
      if (
        error ||
        !data ||
        typeof data !== "object" ||
        (data as Record<string, unknown>).ok !== true
      ) {
        console.log("ai-doctor-review completion=not_recorded");
        return;
      }
      console.log("ai-doctor-review completion=recorded");
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    }
  } catch {
    console.log("ai-doctor-review completion=not_recorded");
  }
}

if (import.meta.main) {
  Deno.serve((req) => handleAiDoctorReviewRequest(req));
}

export async function handleAiDoctorReviewRequest(
  req: Request,
  deps: AiDoctorHandlerDeps = {},
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return calmFailure("http");
  }

  // Once a spend RPC begins, any unexpected failure is ambiguous: the database
  // may have committed even if this invocation did not receive the response.
  // Preserve the same logical request key so replay can resolve it safely.
  let creditSpendMayExist = false;
  // Last stage reached, named in the outer catch's log line so an unexpected
  // throw says where it happened (live failure 2026-12-03, `status=unexpected`).
  let stage: AiDoctorUnexpectedStage = "auth";
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return calmFailure("http");
    const createClient = deps.createClient ?? (await loadSupabaseClientFactory());
    // createClient throws on a missing URL or key, which would surface as an
    // unexpected failure instead of the configuration outage it is.
    const authSupabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!authSupabaseUrl || !supabaseAnonKey) {
      const missing = !authSupabaseUrl ? "supabase_url" : "supabase_anon_key";
      console.log(`ai-doctor-review status=config_missing missing=${missing}`);
      return calmFailure("config");
    }
    const supabase = createClient(authSupabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: auth } },
    });
    const { data: u } = await supabase.auth.getUser();
    if (!u?.user) return calmFailure("http");
    const userId = u.user.id;
    stage = "config";

    const receiptHmacSecret = Deno.env.get(RECEIPT_HMAC_SECRET_ENV);
    const receiptHmacKeyId = Deno.env.get(RECEIPT_HMAC_KEY_ID_ENV);
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const billingEnvironmentResolution = resolveRequiredServerBillingEnvironment();
    // Name the failed precondition with a fixed code (never a value) so an
    // operator can tell which server configuration is missing from the logs.
    const configMissing = !serviceRoleKey
      ? "service_role_key"
      : !supabaseUrl
        ? "supabase_url"
        : !billingEnvironmentResolution.ok
          ? billingEnvironmentResolution.reason
          : !receiptHmacSecret
            ? "receipt_hmac_key"
            : new TextEncoder().encode(receiptHmacSecret).byteLength < 32
              ? "receipt_hmac_key_too_short"
              : !isReceiptHmacKeyId(receiptHmacKeyId)
                ? "receipt_hmac_key_id"
                : null;
    if (
      !serviceRoleKey ||
      !supabaseUrl ||
      !billingEnvironmentResolution.ok ||
      !receiptHmacSecret ||
      new TextEncoder().encode(receiptHmacSecret).byteLength < 32 ||
      !isReceiptHmacKeyId(receiptHmacKeyId)
    ) {
      console.log(`ai-doctor-review status=config_missing missing=${configMissing ?? "unknown"}`);
      return calmFailure("config");
    }
    const creditSupabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const billingEnvironment = billingEnvironmentResolution.environment;

    const apiKey = readGeminiDirectApiKey(Deno.env);
    const geminiResolution = resolveGeminiDirectChat({
      feature: FEATURE,
      tier: MODEL_TIER,
      apiKey,
    });
    if (!geminiResolution.ok || apiKey === null) {
      const missing =
        geminiResolution.ok || geminiResolution.reason === "missing_api_key"
          ? "gemini_api_key"
          : geminiResolution.reason;
      console.log(`ai-doctor-review status=config_missing missing=${missing}`);
      return calmFailure("config");
    }

    stage = "request";
    let requestBody: unknown;
    try {
      requestBody = await req.json();
    } catch {
      return calmFailure("parse");
    }
    const request = parseAiDoctorReviewRequestEnvelope(requestBody);
    if (!request) {
      return calmFailure("shape");
    }
    // Validate the complete model-context schema before the first credit RPC.
    // Reconstruction drops unknown/prototype keys and bounds every promptable
    // string, array, and number; malformed packets fail without a spend.
    stage = "packet";
    const normalizedPacket = validateAndNormalizeAiDoctorReviewRequestPacket(request.packet);
    if (!normalizedPacket) {
      return calmFailure("shape");
    }
    // The browser's stale/trust/missing-live labels are claims, not evidence.
    // Re-derive freshness from the capture time and this server's clock,
    // downgrade-only, so an old reading sent as fresh live cannot be called
    // current (AI-DOCTOR-EDGE-AUDIT gap G1). Grading below then words any
    // breach on a stale reading as historical.
    const freshnessCheckedPacket = applyServerFreshnessToPacket(normalizedPacket, new Date());
    // Grade the current reading against the plant's stage targets here too.
    // The client does this before send (BUG-008), but a direct caller could
    // send an out-of-target reading as "ok", and the grounding rules would let
    // the model call it stable (Codex review on #1683). Idempotent for a packet
    // the client already graded; everything below sees only the graded packet.
    const validatedPacket = applyStageTargetSeverityToPacket(freshnessCheckedPacket);

    // Server resolves grow scope from an untrusted transport envelope; the
    // atomic credit RPC re-checks ownership. `request.packet` is deliberately
    // separate; only its validated reconstruction may enter prompt assembly.
    const growId = isUuid(request.growId) ? request.growId.toLowerCase() : null;
    if (!isUuid(request.idempotencyKey)) {
      return calmFailure("shape");
    }
    const idempotencyKey = request.idempotencyKey;

    const rawSessionId = request.sessionId;
    const sessionId =
      rawSessionId === undefined || rawSessionId === null
        ? null
        : isUuid(rawSessionId)
          ? rawSessionId.toLowerCase()
          : null;
    if (rawSessionId !== undefined && rawSessionId !== null && sessionId === null) {
      return calmFailure("shape");
    }

    const rawEvidenceAcceptance = request.evidenceAcceptance;
    const evidenceAcceptance =
      rawEvidenceAcceptance === undefined
        ? null
        : normalizeAiDoctorReviewEvidenceAcceptance(rawEvidenceAcceptance);
    if (
      rawEvidenceAcceptance !== undefined &&
      (!evidenceAcceptance ||
        !isAiDoctorReviewEvidenceAcceptanceCoherentWithPacket(validatedPacket, evidenceAcceptance))
    ) {
      return calmFailure("shape");
    }

    stage = "receipt";
    const evidenceReceipt = buildAiDoctorReviewEvidenceReceiptSnapshot({
      packet: validatedPacket,
      clientCollectionDecision: evidenceAcceptance,
    });
    if (!evidenceReceipt || !isAiDoctorReviewEvidenceReceiptSnapshot(evidenceReceipt)) {
      return calmFailure("shape");
    }

    stage = "prompt";
    const promptMessages = buildAiDoctorPromptMessages(validatedPacket);
    let promptHmac: string;
    try {
      promptHmac = await signAiDoctorPrompt(promptMessages, receiptHmacSecret);
    } catch {
      console.log("ai-doctor-review status=prompt_hmac_unavailable");
      return calmFailure("config");
    }
    // ---- ai_credit_spend (atomic check-and-spend) ---------------------------
    creditSpendMayExist = true;
    stage = "credit_spend";
    const spendResponse = await creditSupabase.rpc("ai_credit_spend", {
      p_user_id: userId,
      p_billing_environment: billingEnvironment,
      p_feature: FEATURE,
      p_grow_id: growId,
      p_model_tier: MODEL_TIER,
      p_idempotency_key: idempotencyKey,
      p_result: null,
    });
    const { data: spend, error: spendErr } = spendResponse;
    if (spendErr || !spend || typeof spend !== "object") {
      console.log(`ai-doctor-review status=credit_rpc_error`);
      return calmFailure("credit_rpc");
    }
    stage = "credit_decision";
    const spendObj = spend as Record<string, unknown>;

    type RefundOutcome = "confirmed" | "unconfirmed";

    async function refund(spendId: string | null, reason: string): Promise<RefundOutcome> {
      if (!spendId) return "unconfirmed";
      const refundKey = `refund:${spendId}`;
      try {
        const refundResponse = await settleResultPersistence(
          creditSupabase.rpc("ai_credit_refund", {
            p_expected_user_id: userId,
            p_spend_id: spendId,
            p_idempotency_key: refundKey,
            p_reason: reason,
          }),
        );
        if (!refundResponse.error && isConfirmedAiDoctorCreditRefund(refundResponse.data)) {
          console.log("ai-doctor-review refund=confirmed");
          return "confirmed";
        }
      } catch {
        // The outcome is intentionally ambiguous; a retry must keep the same
        // request key until the credit ledger resolves it.
      }
      console.log("ai-doctor-review refund=unconfirmed");
      return "unconfirmed";
    }

    async function failureAfterRefund(
      spendId: string | null,
      refundReason: string,
      terminalReason: string,
    ): Promise<Response> {
      const outcome = await refund(spendId, refundReason);
      return calmFailure(outcome === "confirmed" ? terminalReason : "result_pending");
    }

    const spendDecision = classifyAiDoctorCreditSpend(spendObj, Date.now());
    if (spendDecision.kind === "refunded") {
      console.log("ai-doctor-review status=result_recording_failed");
      return calmFailure("result_recording_failed");
    }
    if (spendDecision.kind === "denied") {
      console.log("ai-doctor-review status=credit_denied");
      return calmFailure("credit_denied", { credit: spendObj });
    }
    if (spendDecision.kind === "conflict") {
      console.log("ai-doctor-review status=idempotency_conflict");
      return calmFailure("invalid");
    }
    if (spendDecision.kind === "invalid") {
      console.log("ai-doctor-review status=credit_status_invalid");
      return calmFailure("credit_rpc");
    }

    // Keep this edge's pinned review scope authoritative before accepting a
    // replay or spending result from either rollout-compatible RPC shape.
    if (
      spendObj.feature !== FEATURE ||
      spendObj.model_tier !== MODEL_TIER ||
      spendObj.grow_id !== growId
    ) {
      console.log("ai-doctor-review status=credit_scope_mismatch");
      return calmFailure("credit_rpc");
    }

    if (spendDecision.kind === "pending") {
      console.log("ai-doctor-review status=result_pending");
      return calmFailure("result_pending");
    }
    if (spendDecision.kind === "stale") {
      console.log("ai-doctor-review status=stale_resultless_replay");
      return failureAfterRefund(
        spendDecision.spendId,
        "stale_resultless_replay",
        "result_recording_failed",
      );
    }
    if (spendDecision.kind === "cached") {
      const cached = validateAiDoctorReviewResult(spendDecision.result);
      if (cached.ok === false) {
        console.log("ai-doctor-review status=cached_result_invalid");
        return calmFailure("invalid");
      }
      // A replay key is not packet-bound. Never evaluate a persisted result
      // against a newer packet or mutate the original spend/refund ledger here.
      // Fresh responses pass the grounding gate before this cache can exist.
      console.log("ai-doctor-review status=ok_replayed");
      return safeOk(cached.result, buildAiCreditReceiptContext(spendObj, true));
    }

    const spendId = spendDecision.spendId;
    stage = "model_call";

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    // Build the prompt once so the assembled text can feed both the upstream
    // call AND an in-memory cost measurement. Measurement is local-only;
    // never persisted, logged, or returned to the client.

    const promptMeasurement = buildAiDoctorPromptMeasurement({
      promptName: FEATURE,
      recordedAt: new Date().toISOString(),
      userPromptText: promptMessages.user,
    }).measurement;
    const aiInput = [
      { role: "system", content: promptMessages.system },
      { role: "user", content: promptMessages.user },
    ];
    const providerStartedAt = performance.now();
    const captureGeneration = (details: {
      response?: unknown;
      httpStatus?: number;
      error?: string;
    }) =>
      captureAiGeneration({
        distinctId: userId,
        traceId: idempotencyKey,
        spanName: FEATURE,
        model: WIRE_MODEL,
        provider: "gemini",
        consentGranted: requestGrantsAnalyticsCapture(req),
        providerResponse: details.response,
        httpStatus: details.httpStatus,
        error: details.error,
        startedAt: providerStartedAt,
      });
    let upstream: Response;
    try {
      const providerRequest = buildGeminiDirectChatRequest({
        apiKey,
        geminiModelId: WIRE_MODEL,
        signal: ctrl.signal,
        body: {
          messages: aiInput,
          max_tokens: AI_DOCTOR_REVIEW_MAX_OUTPUT_TOKENS,
          tools: [TOOL_SCHEMA],
          tool_choice: {
            type: "function",
            function: { name: "submit_ai_doctor_review" },
          },
        },
      });
      upstream = await fetch(GATEWAY_URL, providerRequest);
    } catch {
      clearTimeout(timer);
      captureGeneration({ error: "network_or_timeout" });
      console.log("ai-doctor-review status=timeout_or_network");
      return failureAfterRefund(spendId, "upstream_timeout", "timeout");
    }

    if (upstream.status === 402) {
      clearTimeout(timer);
      void upstream.body?.cancel().catch(() => undefined);
      captureGeneration({ httpStatus: upstream.status, error: "upstream_credit_exhausted" });
      console.log("ai-doctor-review status=upstream_credit_exhausted");
      return failureAfterRefund(spendId, "upstream_402", "upstream_credit_exhausted");
    }

    if (upstream.status === 429) {
      clearTimeout(timer);
      void upstream.body?.cancel().catch(() => undefined);
      captureGeneration({ httpStatus: upstream.status, error: "upstream_credit_exhausted" });
      console.log("ai-doctor-review status=upstream_credit_exhausted");
      return failureAfterRefund(spendId, "upstream_429", "upstream_credit_exhausted");
    }

    if (!upstream.ok) {
      clearTimeout(timer);
      void upstream.body?.cancel().catch(() => undefined);
      captureGeneration({ httpStatus: upstream.status, error: "upstream_http_error" });
      console.log(`ai-doctor-review status=http_${upstream.status}`);
      return failureAfterRefund(spendId, `upstream_http_${upstream.status}`, "http");
    }

    let payload: unknown;
    try {
      payload = await readJsonUntilAbort(upstream, ctrl.signal);
    } catch {
      if (ctrl.signal.aborted) {
        captureGeneration({ httpStatus: upstream.status, error: "network_or_timeout" });
        return failureAfterRefund(spendId, "upstream_timeout", "timeout");
      }
      captureGeneration({ httpStatus: upstream.status, error: "invalid_json_response" });
      console.log("ai-doctor-review status=parse_error");
      return failureAfterRefund(spendId, "upstream_parse", "parse");
    } finally {
      clearTimeout(timer);
    }

    captureGeneration({ httpStatus: upstream.status, response: payload });

    // Provider response boundary: attach provider-reported token usage to the
    // in-memory prompt measurement. Pure, immutable; never persisted, never
    // logged, never returned. Raw `payload` is NOT stored anywhere downstream.
    const measurementWithProviderUsage = attachProviderResponseUsageToAiDoctorPromptMeasurement(
      promptMeasurement,
      payload,
    );
    // Reference the result so future safe consumers (none yet) can extend
    // this boundary without changing the call site. No persistence here.
    void measurementWithProviderUsage;

    stage = "result";
    if (stoppedAtLengthLimit(payload)) {
      // A reply cut at max_tokens is incomplete even when its JSON parses.
      console.log("ai-doctor-review status=upstream_truncated");
      return failureAfterRefund(spendId, "upstream_truncated", "parse");
    }
    const toolArgsStr = readToolArguments(payload);
    if (!toolArgsStr) {
      console.log("ai-doctor-review status=empty");
      return failureAfterRefund(spendId, "upstream_empty", "empty");
    }
    let candidate: unknown;
    try {
      candidate = JSON.parse(toolArgsStr);
    } catch {
      console.log("ai-doctor-review status=parse_error");
      return failureAfterRefund(spendId, "upstream_parse", "parse");
    }

    const v = validateAiDoctorReviewResult(candidate);
    if (v.ok === false) {
      console.log("ai-doctor-review status=invalid");
      return failureAfterRefund(spendId, `invalid_${v.reason}`, "invalid");
    }
    const grounding = validateAiDoctorReviewGrounding(v.result, validatedPacket);
    if (grounding.ok === false) {
      console.log("ai-doctor-review status=grounding_invalid");
      return failureAfterRefund(spendId, `grounding_${grounding.reason}`, "invalid");
    }

    stage = "finalize";
    let finalization: ReturnType<typeof parseAiDoctorResultAttachment> = "ambiguous";
    try {
      const finalizationResponse = await settleResultPersistence(
        creditSupabase.rpc("ai_doctor_finalize_review", {
          p_expected_user_id: userId,
          p_spend_id: spendId,
          p_result: v.result,
          p_evidence: evidenceReceipt,
          p_prompt_hmac_sha256: promptHmac,
          p_prompt_hmac_key_id: receiptHmacKeyId,
          p_model_id: MODEL,
          p_tool_schema_version: TOOL_SCHEMA_VERSION,
          p_prompt_contract_version: PROMPT_CONTRACT_VERSION,
          p_session_id: sessionId,
        }),
      );
      if (!finalizationResponse.error) {
        finalization = parseAiDoctorResultAttachment(finalizationResponse.data);
      }
    } catch {
      // Timeout/transport ambiguity must preserve the spend and request key.
      // A same-key retry can then recover a fully committed atomic pair.
    }
    if (finalization === "ambiguous") {
      console.log("ai-doctor-review status=result_finalization_pending");
      return calmFailure("result_pending");
    }
    if (finalization === "rejected") {
      // An explicit RPC rejection completed without accepting the atomic pair.
      // Unlike a timeout, it can safely receive the normal idempotent refund.
      console.log("ai-doctor-review status=result_finalization_rejected");
      return failureAfterRefund(spendId, "result_finalization_rejected", "result_recording_failed");
    }

    if (finalization === "recorded") {
      // Fresh atomic finalization only: cached spend replays and idempotent
      // finalizer replays must not increment completion measurement.
      await recordFreshAiDoctorReviewCompletion(userId, spendId);
    }
    console.log("ai-doctor-review status=ok");
    return safeOk(v.result, buildAiCreditReceiptContext(spendObj));
  } catch (thrown) {
    console.log(formatAiDoctorUnexpectedLog({ stage, thrown, creditSpendMayExist }));
    return calmFailure(creditSpendMayExist ? "result_pending" : "http");
  }
}

// OpenAI's finish_reason for a reply cut at max_tokens is "length". Gemini's
// native name is MAX_TOKENS; both spellings are accepted because the
// compatibility page does not list its finish_reason values.
function stoppedAtLengthLimit(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const choices = (payload as { choices?: unknown[] }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return false;
  const reason = (choices[0] as { finish_reason?: unknown } | null)?.finish_reason;
  if (typeof reason !== "string") return false;
  const normalized = reason.trim().toLowerCase();
  return normalized === "length" || normalized === "max_tokens";
}

function readToolArguments(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const choices = (payload as { choices?: unknown[] }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0] as { message?: { tool_calls?: unknown[] } };
  const calls = first?.message?.tool_calls;
  if (!Array.isArray(calls) || calls.length === 0) return null;
  const c = calls[0] as { function?: { arguments?: unknown } };
  const args = c?.function?.arguments;
  return typeof args === "string" && args.trim().length > 0 ? args : null;
}
