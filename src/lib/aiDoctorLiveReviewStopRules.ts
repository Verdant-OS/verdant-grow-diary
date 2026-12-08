/**
 * aiDoctorLiveReviewStopRules — names where a grower-started AI Doctor review
 * stopped when the page never received a usable server answer.
 *
 * Before this module, every client-side stop (request identity, request
 * envelope, browser transport) collapsed into one generic failure copy, so a
 * grower and a builder could not tell whether the request ever left the page.
 *
 * Pure: no React, Supabase, network, clock, or randomness. Only allowlisted
 * names and HTTP status numbers are kept. Error messages, URLs, packets, and
 * server bodies are never read into the result.
 */

export type AiDoctorLiveReviewStopStage =
  /** The per-request replay identity could not be created. Nothing was sent. */
  | "request_identity"
  /** The request envelope failed its own validation. Nothing was sent. */
  | "request_envelope"
  /** The browser could not get any answer from the AI Doctor server. */
  | "no_server_answer"
  /** The AI Doctor server answered with an error status. */
  | "server_error_status"
  /** The browser threw before the review finished. */
  | "browser_exception";

export interface AiDoctorLiveReviewStop {
  stage: AiDoctorLiveReviewStopStage;
  /** Allowlisted detail: a typed reason, an error class name, or "status_<code>". */
  detail: string | null;
}

/** True only for stages where the page is sure the request never left it. */
export function aiDoctorLiveReviewStopSentNothing(stop: AiDoctorLiveReviewStop): boolean {
  return stop.stage === "request_identity" || stop.stage === "request_envelope";
}

const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,47}$/;

function safeName(value: unknown): string | null {
  return typeof value === "string" && SAFE_NAME.test(value) ? value : null;
}

function readName(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null;
  try {
    return safeName((value as { name?: unknown }).name);
  } catch {
    return null;
  }
}

function readContext(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return undefined;
  try {
    return (value as { context?: unknown }).context;
  } catch {
    return undefined;
  }
}

function readStatus(value: unknown): number | null {
  if (typeof value !== "object" || value === null) return null;
  try {
    const status = (value as { status?: unknown }).status;
    return Number.isInteger(status) && (status as number) >= 100 && (status as number) <= 599
      ? (status as number)
      : null;
  } catch {
    return null;
  }
}

/** A client-side identity or envelope failure, before any network call. */
export function buildAiDoctorLiveReviewPreSendStop(
  stage: "request_identity" | "request_envelope",
  reason: unknown,
): AiDoctorLiveReviewStop {
  return { stage, detail: safeName(reason) };
}

/**
 * Classifies the `error` that `supabase.functions.invoke` resolves with.
 *
 * supabase-js names its function errors explicitly (the `name` survives
 * minification): `FunctionsFetchError` when fetch itself rejected (no answer
 * reached the page), `FunctionsRelayError` / `FunctionsHttpError` when a server
 * answered. Anything unrecognised returns null so callers keep their existing
 * generic failure copy rather than guess.
 */
export function classifyAiDoctorLiveReviewInvokeError(
  error: unknown,
): AiDoctorLiveReviewStop | null {
  const name = readName(error);
  if (name === "FunctionsFetchError") {
    return { stage: "no_server_answer", detail: readName(readContext(error)) };
  }
  if (name === "FunctionsHttpError" || name === "FunctionsRelayError") {
    const status = readStatus(readContext(error));
    return { stage: "server_error_status", detail: status === null ? name : `status_${status}` };
  }
  return null;
}

/** Classifies an exception thrown out of the request path. */
export function classifyAiDoctorLiveReviewThrown(error: unknown): AiDoctorLiveReviewStop {
  return { stage: "browser_exception", detail: readName(error) };
}

/** Short, shareable reference a grower can read back. Never holds free text. */
export function formatAiDoctorLiveReviewStopReference(stop: AiDoctorLiveReviewStop): string {
  return stop.detail ? `${stop.stage}:${stop.detail}` : stop.stage;
}

export const AI_DOCTOR_LIVE_REVIEW_STOP_COPY = {
  request_identity:
    "AI Doctor stopped before sending your review because this page could not prepare the request. Nothing was sent and no AI credit was used. Reload the page and try again.",
  request_envelope:
    "AI Doctor stopped before sending your review because this page could not prepare the request. Nothing was sent and no AI credit was used. Reload the page and try again.",
  no_server_answer:
    "AI Doctor did not get an answer from Verdant's server in this browser. Check your internet connection and any browser blocker for this site, then try again.",
  server_error_status:
    "Verdant's AI Doctor server returned an error, so no review was shown. Try again later.",
  browser_exception:
    "AI Doctor stopped in this browser before a review came back. Reload the page and try again.",
} as const satisfies Record<AiDoctorLiveReviewStopStage, string>;

export const AI_DOCTOR_LIVE_REVIEW_STOP_REFERENCE_LABEL = "Reference for support:";
