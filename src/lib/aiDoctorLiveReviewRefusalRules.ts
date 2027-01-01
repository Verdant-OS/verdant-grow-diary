/**
 * aiDoctorLiveReviewRefusalRules — explains an AI Doctor review that came back
 * without a review, and says only what the page knows about the AI credit.
 *
 * The Edge Function answers business failures with HTTP 200 and
 * `{ ok: false, reason }`. The shared adapter folds several of those reasons
 * (and every unreadable success) into one client reason, so before this module
 * the plant page showed one generic sentence for a safety hold-back, a model
 * timeout, and a credit-check failure alike, and never said what happened to
 * the credit.
 *
 * Credit wording follows evidence on the wire, never a guess about refunds:
 *  - "not_used" only when the server's own reason proves no spend happened for
 *    this request (a scope denial from the credit check).
 *  - "same_request_on_retry" when the hook kept the request identity, so a
 *    retry asks the server for the same spend instead of a new one.
 *  - "unknown" otherwise. The server sends no credit outcome with a refusal,
 *    so the page says it cannot tell.
 *
 * Pure: no React, Supabase, network, clock, or randomness. Only allowlisted
 * reason tokens leave this module; server bodies are never echoed.
 */
import type { AiCreditedFailureReason } from "@/lib/aiCreditedResponseAdapter";

export type AiDoctorLiveReviewRefusalKind =
  /** The model answered, but the answer failed the safety or evidence checks. */
  | "held_back"
  /** The model did not answer in time or returned an error. */
  | "model_unavailable"
  /** The model's answer was incomplete or could not be read. */
  | "answer_incomplete"
  /** The server could not accept the request this page sent. */
  | "request_rejected"
  /** The server could not match the request to one of the grower's grows. */
  | "grow_scope"
  /** The server could not check AI credits. */
  | "credit_check"
  /** The server has not finished settling this request. */
  | "still_settling"
  /** The server could not record the finished review. */
  | "not_recorded"
  /** A review came back, but this page could not check it. */
  | "answer_unreadable";

export type AiDoctorLiveReviewCreditOutcome = "not_used" | "same_request_on_retry" | "unknown";

export interface AiDoctorLiveReviewRefusal {
  kind: AiDoctorLiveReviewRefusalKind | null;
  credit: AiDoctorLiveReviewCreditOutcome;
  /** Allowlisted support token, e.g. "server_reason:invalid". Null when a stop reference covers it. */
  reference: string | null;
}

/**
 * A transport error or exception may still have reached the server. The hook
 * keeps the request identity for those, so only the retry outcome is known.
 */
export const AI_DOCTOR_LIVE_REVIEW_TRANSPORT_REFUSAL: AiDoctorLiveReviewRefusal = Object.freeze({
  kind: null,
  credit: "same_request_on_retry",
  reference: null,
});

const SERVER_REASON_KIND: Partial<Record<AiCreditedFailureReason, AiDoctorLiveReviewRefusalKind>> =
  {
    invalid: "held_back",
    timeout: "model_unavailable",
    http: "model_unavailable",
    parse: "answer_incomplete",
    empty: "answer_incomplete",
    shape: "request_rejected",
    credit_denied: "grow_scope",
    credit_rpc: "credit_check",
    result_pending: "still_settling",
    result_recording_failed: "not_recorded",
  };

/** Reasons another surface already explains, including its credit outcome. */
const EXPLAINED_ELSEWHERE: ReadonlySet<string> = new Set(["config", "upstream_credit_exhausted"]);

const SAFE_TOKEN = /^[a-z][a-z0-9_]{0,47}$/;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isKnownServerReason(value: string): value is AiCreditedFailureReason {
  return value in SERVER_REASON_KIND || EXPLAINED_ELSEWHERE.has(value);
}

/**
 * Describe an answered request that produced no review.
 *
 * `adaptedReason` is what `adaptCreditedAiResponse` returned. `requestRetained`
 * is whether the hook kept the request identity for a retry. Returns null when
 * another surface owns the explanation (service unavailable, credit limit,
 * provider capacity).
 */
export function describeAiDoctorLiveReviewRefusal(input: {
  response: unknown;
  adaptedReason: AiCreditedFailureReason;
  requestRetained: boolean;
}): AiDoctorLiveReviewRefusal | null {
  const { response, adaptedReason, requestRetained } = input;
  if (EXPLAINED_ELSEWHERE.has(adaptedReason)) return null;
  if (adaptedReason === "credit_denied") return null;

  const retainedCredit: AiDoctorLiveReviewCreditOutcome = requestRetained
    ? "same_request_on_retry"
    : "unknown";

  if (!isPlainRecord(response) || response.ok !== false) {
    return {
      kind: "answer_unreadable",
      credit: retainedCredit,
      reference: `client_reason:${adaptedReason}`,
    };
  }

  const raw = typeof response.reason === "string" ? response.reason : null;
  if (raw === null || !isKnownServerReason(raw)) {
    const token = raw !== null && SAFE_TOKEN.test(raw) ? raw : "unrecognized";
    return { kind: null, credit: retainedCredit, reference: `server_reason:${token}` };
  }

  return {
    kind: SERVER_REASON_KIND[raw] ?? null,
    // The adapter turns a credit-scope denial into "invalid". A denial is the
    // credit check refusing to spend, so this request used no credit.
    credit: raw === "credit_denied" ? "not_used" : retainedCredit,
    reference: `server_reason:${raw}`,
  };
}

export const AI_DOCTOR_LIVE_REVIEW_REFUSAL_COPY = {
  held_back:
    "AI Doctor wrote an answer, but it did not pass Verdant's safety checks against your plant's logged evidence, so it was held back. Verdant does not show answers that fail those checks.",
  model_unavailable:
    "The AI model did not answer in time or returned an error, so there is no review to show. Try again in a few minutes.",
  answer_incomplete:
    "The AI model's answer came back incomplete, so there is no review to show. Try again in a few minutes.",
  request_rejected:
    "Verdant's server could not accept the review request this page sent, so no review ran.",
  grow_scope:
    "Verdant could not match this review to one of your grows, so it did not run. Open the plant from its grow and try again.",
  credit_check:
    "Verdant could not check your AI credits just now, so no review was shown. Try again in a minute.",
  still_settling:
    "Verdant has not finished settling this review yet. Try again in a minute to pick up the result.",
  not_recorded: "Verdant could not finish recording this review, so it was not shown.",
  answer_unreadable:
    "A review came back, but this page could not check it against the review format, so it was not shown.",
} as const satisfies Record<AiDoctorLiveReviewRefusalKind, string>;

export const AI_DOCTOR_LIVE_REVIEW_CREDIT_COPY = {
  not_used: "No AI credit was used.",
  unknown: "This page cannot tell whether an AI credit was used for this attempt.",
  same_request_on_retry: "This page cannot tell whether an AI credit was used for this attempt.",
} as const satisfies Record<AiDoctorLiveReviewCreditOutcome, string>;

/** Appended only while the page offers a retry that reuses the same request. */
export const AI_DOCTOR_LIVE_REVIEW_SAME_REQUEST_RETRY_COPY =
  "Trying again asks for the same review, so it will not use a second credit.";
