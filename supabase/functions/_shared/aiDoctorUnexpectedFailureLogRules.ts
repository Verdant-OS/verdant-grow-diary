/**
 * The one log line ai-doctor-review writes when its outer catch fires.
 *
 * Before this module the catch logged only `status=unexpected`, so a live
 * failure (2026-12-03 11:57 and 11:58 UTC, two POSTs, HTTP 200) said nothing
 * about which step threw or what kind of error it was. The grower saw the
 * generic "could not be safely displayed" copy and the log could not name a fix.
 *
 * The line names the last handler stage reached and the thrown value's class
 * name. It never includes the error message, stack, request data, user id or
 * any configuration value: a message can carry URLs, keys or grower text.
 *
 * Pure: no Deno, no I/O, no clock.
 */

export const AI_DOCTOR_UNEXPECTED_STAGES = [
  "auth",
  "config",
  "request",
  "packet",
  "receipt",
  "prompt",
  "credit_spend",
  "credit_decision",
  "model_call",
  "result",
  "finalize",
] as const;

export type AiDoctorUnexpectedStage = (typeof AI_DOCTOR_UNEXPECTED_STAGES)[number];

const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

/**
 * The class name of a thrown value, or a fixed word. Only an identifier-shaped
 * name passes, so nothing taken from the value can carry free text.
 */
export function safeThrownName(thrown: unknown): string {
  if (thrown === null) return "null";
  if (thrown === undefined) return "undefined";
  if (typeof thrown !== "object" && typeof thrown !== "function") return typeof thrown;
  let name: unknown;
  try {
    name = (thrown as { name?: unknown }).name;
    if (typeof name !== "string" || name.length === 0) {
      name = (thrown as { constructor?: { name?: unknown } }).constructor?.name;
    }
  } catch {
    return "unreadable";
  }
  return typeof name === "string" && SAFE_NAME.test(name) ? name : "unknown";
}

export function formatAiDoctorUnexpectedLog(input: {
  stage: AiDoctorUnexpectedStage;
  thrown: unknown;
  creditSpendMayExist: boolean;
}): string {
  return (
    `ai-doctor-review status=unexpected stage=${input.stage}` +
    ` error=${safeThrownName(input.thrown)}` +
    ` spend_may_exist=${input.creditSpendMayExist ? "yes" : "no"}`
  );
}
