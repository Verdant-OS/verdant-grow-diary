/**
 * Reply-length cap for AI Plant Check (ai-doctor-review) and AI Coach.
 *
 * Both functions call Gemini through Google's OpenAI-compatible endpoint. Before
 * this cap neither request set max_tokens, so one reply could run to the
 * model's own output limit (65,536 tokens for gemini-3-flash-preview and
 * gemini-2.5-flash on Google's model pages). These cases run the real handlers
 * with an injected fetch and fake Supabase client:
 *   - the outbound Gemini body carries the pinned cap;
 *   - a reply that stopped at the length limit is refunded through the
 *     existing calm "parse" path, even when what came back happens to parse;
 *   - a normal "stop" reply still succeeds, so the cap does not reject it;
 *   - the AI Doctor HMAC frame is unchanged (the cap is not prompt content).
 */
import { describe, expect, it } from "vitest";

const USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SPEND_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const IDEMPOTENCY_KEY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
// Fixture only: the function needs 32+ bytes. Built at runtime so it never reads as a real key.
const RECEIPT_SIGNING_FIXTURE = "v".repeat(32);
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const SUPABASE_URL = "https://project.supabase.co";
const PHOTO_URL = `${SUPABASE_URL}/storage/v1/object/sign/diary-photos/leaf.jpg?token=t`;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0x00]);

type RpcCall = { name: string; params?: Record<string, unknown> };

async function loadDoctor() {
  const specifier = "../../supabase/functions/ai-doctor-review/index.ts";
  return import(/* @vite-ignore */ specifier);
}

async function loadCoach() {
  const specifier = "../../supabase/functions/ai-coach/index.ts";
  return import(/* @vite-ignore */ specifier);
}

function installDenoEnv(values: Record<string, string>): () => void {
  const host = globalThis as { Deno?: { env: { get(name: string): string | undefined } } };
  const previous = host.Deno;
  host.Deno = { env: { get: (name: string) => values[name] } };
  return () => {
    host.Deno = previous;
  };
}

const BASE_ENV = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY: "test-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  PAYMENTS_ENVIRONMENT: "live",
  GEMINI_API_KEY: "test-gemini-key-not-a-secret",
};

const DOCTOR_ENV = {
  ...BASE_ENV,
  AI_DOCTOR_RECEIPT_HMAC_KEY: RECEIPT_SIGNING_FIXTURE,
  AI_DOCTOR_RECEIPT_HMAC_KEY_ID: "test-key",
};

function createFakeClient(calls: RpcCall[], feature: string) {
  return () => ({
    auth: { getUser: () => Promise.resolve({ data: { user: { id: USER_ID } } }) },
    rpc: (name: string, params?: Record<string, unknown>) => {
      calls.push({ name, params });
      if (name === "ai_credit_spend") {
        return Promise.resolve({
          data: {
            ok: true,
            status: "spent",
            spend_id: SPEND_ID,
            feature,
            model_tier: "standard",
            grow_id: null,
          },
          error: null,
        });
      }
      if (name === "ai_credit_refund") {
        return Promise.resolve({ data: { ok: true, status: "refunded" }, error: null });
      }
      if (name === "ai_doctor_finalize_review" || name === "ai_credit_attach_result") {
        return Promise.resolve({ data: { ok: true, status: "recorded" }, error: null });
      }
      return Promise.resolve({ data: null, error: { message: "unexpected rpc" } });
    },
    from: () => {
      throw new Error("table read was not expected");
    },
  });
}

function doctorPacket() {
  const capturedAt = new Date(Date.now() - 60_000).toISOString();
  return {
    schemaVersion: 1,
    plant: { strain: "Northern Lights", stage: "flower", medium: "coco", potSize: "11 L" },
    readiness: { state: "strong", evidence: ["sensor-snapshot"], missing: [] },
    recentEvents: [],
    recentSensorSnapshot: {
      capturedAt,
      severity: "ok",
      readings: [{ field: "humidity_pct", value: 50, unit: "%" }],
    },
    recentSensorSnapshotAnnotation: {
      line: "[source=manual, trust=medium] humidity_pct=50 %",
      source: "manual",
      stale: false,
      trust: "medium",
      includesValues: true,
      safetyNotes: [],
      missingInformationHints: [],
    },
  };
}

const DOCTOR_REVIEW = {
  summary: "The available context supports a cautious observation-only review.",
  likely_issue: "A possible stress pattern needs follow-up evidence.",
  confidence: "medium",
  evidence: ["Humidity is 50 percent in the current snapshot."],
  missing_information: ["A fresh sensor snapshot is needed."],
  possible_causes: ["Normal variation remains possible."],
  immediate_action: "Observe the plant and add a follow-up note if its condition changes.",
  what_not_to_do: "Do not make abrupt equipment changes from this review.",
  twenty_four_hour_follow_up: "Recheck the plant and record any visible change within 24 hours.",
  three_day_recovery_plan: "Keep observations consistent and review the trend after three days.",
  risk_level: "watch",
};

const COACH_REPLY = {
  analysis: {
    summary: "Only one photo is available, so this is a low-confidence read.",
    likely_issue: null,
    confidence: "low",
    risk_level: "unknown",
    evidence: ["One photo was provided."],
    possible_causes: [],
    recommended_actions: ["Log a note with today's observations."],
    do_not_do: ["Avoid heavy defoliation from a single photo."],
    follow_up_24h: "Add one more observation within 24 hours.",
    follow_up_3_day: "Compare three days of notes before changing anything.",
  },
  diagnosis: null,
};

function geminiResponse(message: Record<string, unknown>, finishReason: string | undefined) {
  const choice: Record<string, unknown> = { index: 0, message };
  if (finishReason !== undefined) choice.finish_reason = finishReason;
  return new Response(JSON.stringify({ choices: [choice] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function doctorMessage() {
  return { tool_calls: [{ function: { arguments: JSON.stringify(DOCTOR_REVIEW) } }] };
}

function coachMessage() {
  return { role: "assistant", content: JSON.stringify(COACH_REPLY) };
}

async function runDoctor(finishReason: string | undefined) {
  const { handleAiDoctorReviewRequest } = await loadDoctor();
  const calls: RpcCall[] = [];
  const bodies: string[] = [];
  const restoreEnv = installDenoEnv(DOCTOR_ENV);
  const previous = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url === GEMINI_URL) bodies.push(typeof init?.body === "string" ? init.body : "");
    return geminiResponse(doctorMessage(), finishReason);
  }) as typeof fetch;
  try {
    const response = await handleAiDoctorReviewRequest(
      new Request(`${SUPABASE_URL}/functions/v1/ai-doctor-review`, {
        method: "POST",
        headers: { Authorization: "Bearer test-jwt", "Content-Type": "application/json" },
        body: JSON.stringify({ packet: doctorPacket(), idempotencyKey: IDEMPOTENCY_KEY }),
      }),
      { createClient: createFakeClient(calls, "ai_doctor_review") },
    );
    const body = (await response.json()) as { ok?: boolean; reason?: string };
    return { status: response.status, body, calls, bodies };
  } finally {
    globalThis.fetch = previous;
    restoreEnv();
  }
}

async function runCoach(finishReason: string | undefined) {
  const { handleAiCoachRequest } = await loadCoach();
  const calls: RpcCall[] = [];
  const bodies: string[] = [];
  const restoreEnv = installDenoEnv(BASE_ENV);
  const previous = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === GEMINI_URL) {
      bodies.push(typeof init?.body === "string" ? init.body : "");
      return geminiResponse(coachMessage(), finishReason);
    }
    if (url === PHOTO_URL) return new Response(JPEG, { status: 200 });
    return new Response("missing", { status: 404 });
  }) as typeof fetch;
  try {
    const response = await handleAiCoachRequest(
      new Request(`${SUPABASE_URL}/functions/v1/ai-coach`, {
        method: "POST",
        headers: { Authorization: "Bearer test-jwt", "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "diagnose",
          idempotencyKey: IDEMPOTENCY_KEY,
          photoUrl: PHOTO_URL,
        }),
      }),
      { createClient: createFakeClient(calls, "ai_coach") },
    );
    const body = (await response.json()) as { ok?: boolean; reason?: string };
    return { status: response.status, body, calls, bodies };
  } finally {
    globalThis.fetch = previous;
    restoreEnv();
  }
}

const MODEL_OUTPUT_LIMIT = 65_536;

describe("AI Plant Check (ai-doctor-review) reply-length cap", () => {
  it("pins a cap of 32,768 tokens, below the model's 65,536-token output limit", async () => {
    const doctor = await loadDoctor();
    expect(doctor.AI_DOCTOR_REVIEW_MAX_OUTPUT_TOKENS).toBe(32_768);
    expect(doctor.AI_DOCTOR_REVIEW_MAX_OUTPUT_TOKENS).toBeLessThan(MODEL_OUTPUT_LIMIT);
  });

  it("sends the cap as max_tokens on the Gemini request", async () => {
    const run = await runDoctor("stop");
    expect(run.bodies).toHaveLength(1);
    const outbound = JSON.parse(run.bodies[0] ?? "{}") as Record<string, unknown>;
    expect(outbound.max_tokens).toBe(32_768);
    expect(outbound).not.toHaveProperty("max_completion_tokens");
  });

  it("still records a normal reply that finished with stop", async () => {
    const run = await runDoctor("stop");
    expect(run.body.ok).toBe(true);
    expect(run.calls.filter((c) => c.name === "ai_doctor_finalize_review")).toHaveLength(1);
    expect(run.calls.filter((c) => c.name === "ai_credit_refund")).toHaveLength(0);
  });

  it.each(["length", "max_tokens", "MAX_TOKENS"])(
    "refunds a reply that stopped at the limit (finish_reason %s) even when it parses",
    async (finishReason) => {
      const run = await runDoctor(finishReason);
      expect(run.status).toBe(200);
      expect(run.body).toEqual({ ok: false, reason: "parse" });
      expect(run.calls.filter((c) => c.name === "ai_doctor_finalize_review")).toHaveLength(0);
      const refunds = run.calls.filter((c) => c.name === "ai_credit_refund");
      expect(refunds).toHaveLength(1);
      expect(refunds[0]?.params).toMatchObject({
        p_expected_user_id: USER_ID,
        p_spend_id: SPEND_ID,
        p_idempotency_key: `refund:${SPEND_ID}`,
        p_reason: "upstream_truncated",
      });
    },
  );

  it("keeps the HMAC frame to prompt content: the cap is not signed", async () => {
    const { buildAiDoctorSigningFrame } = await loadDoctor();
    const frame = JSON.parse(
      buildAiDoctorSigningFrame({
        system: "system text",
        user: "user text",
        guidance: [],
        importedHistoryBlock: null,
        missingLiveReadingsBlock: null,
      }),
    ) as Record<string, unknown>;
    expect(Object.keys(frame)).toEqual(["version", "model", "messages", "tools", "tool_choice"]);
    expect(frame.version).toBe("ai-doctor-review-prompt-v2");
  });
});

describe("AI Coach reply-length cap", () => {
  it("pins a cap of 32,768 tokens, below the model's 65,536-token output limit", async () => {
    const coach = await loadCoach();
    expect(coach.AI_COACH_MAX_OUTPUT_TOKENS).toBe(32_768);
    expect(coach.AI_COACH_MAX_OUTPUT_TOKENS).toBeLessThan(MODEL_OUTPUT_LIMIT);
  });

  it("sends the cap as max_tokens on the Gemini request", async () => {
    const run = await runCoach("stop");
    expect(run.bodies).toHaveLength(1);
    const outbound = JSON.parse(run.bodies[0] ?? "{}") as Record<string, unknown>;
    expect(outbound.max_tokens).toBe(32_768);
    expect(outbound).not.toHaveProperty("max_completion_tokens");
    expect(outbound.response_format).toEqual({ type: "json_object" });
  });

  it("still records a normal reply that finished with stop", async () => {
    const run = await runCoach("stop");
    expect(run.body.ok).toBe(true);
    expect(run.calls.filter((c) => c.name === "ai_credit_attach_result")).toHaveLength(1);
    expect(run.calls.filter((c) => c.name === "ai_credit_refund")).toHaveLength(0);
  });

  it("still records a normal reply that carries no finish_reason", async () => {
    const run = await runCoach(undefined);
    expect(run.body.ok).toBe(true);
    expect(run.calls.filter((c) => c.name === "ai_credit_refund")).toHaveLength(0);
  });

  it("refunds a reply that stopped at the limit even when its JSON parses", async () => {
    const run = await runCoach("length");
    expect(run.status).toBe(200);
    expect(run.body).toEqual({ ok: false, reason: "parse" });
    expect(run.calls.filter((c) => c.name === "ai_credit_attach_result")).toHaveLength(0);
    const refunds = run.calls.filter((c) => c.name === "ai_credit_refund");
    expect(refunds).toHaveLength(1);
    expect(refunds[0]?.params).toMatchObject({
      p_spend_id: SPEND_ID,
      p_reason: "upstream_truncated",
    });
  });
});
