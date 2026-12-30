/**
 * Whose last watering filled in the Water amount, and what a target change does
 * to it. Pure: no I/O, no React, no clock.
 *
 * An amount copied from one plant's (or tent's) last watering belongs to that
 * target. When the grower switches, an untouched copy is cleared so it is never
 * saved for another target. An amount the grower typed or changed is theirs and
 * stays.
 */
import type { QuickLogWateringFormState } from "./quickLogWateringFormViewModel";

export type QuickLogWaterPrefillAmount = Pick<
  QuickLogWateringFormState,
  "volumeMl" | "volumeEntryText"
>;

export interface QuickLogWaterPrefill extends QuickLogWaterPrefillAmount {
  /** Quick Log target key (`plant:<id>` or `tent:<id>`) the amount came from. */
  targetKey: string;
}

/** none: nothing to decide. clear: untouched copy. keep: the grower's own amount. */
export type QuickLogWaterPrefillDecision = "none" | "clear" | "keep";

function amountOf(form: QuickLogWaterPrefillAmount): QuickLogWaterPrefillAmount {
  return form.volumeEntryText === undefined
    ? { volumeMl: form.volumeMl }
    : { volumeMl: form.volumeMl, volumeEntryText: form.volumeEntryText };
}

export function markQuickLogWaterPrefill(
  targetKey: string | null | undefined,
  form: QuickLogWaterPrefillAmount,
): QuickLogWaterPrefill | null {
  if (!targetKey?.trim() || form.volumeMl.trim() === "") return null;
  return { targetKey, ...amountOf(form) };
}

/** True while the box still holds exactly what was filled in. The entry unit is display only. */
export function isQuickLogWaterPrefillUntouched(
  form: QuickLogWaterPrefillAmount,
  prefill: QuickLogWaterPrefillAmount | null,
): boolean {
  return (
    prefill !== null &&
    form.volumeMl === prefill.volumeMl &&
    form.volumeEntryText === prefill.volumeEntryText
  );
}

export function decideQuickLogWaterPrefillForTarget(input: {
  prefill: QuickLogWaterPrefill | null;
  targetKey: string | null;
  form: QuickLogWaterPrefillAmount;
}): QuickLogWaterPrefillDecision {
  if (!input.prefill || input.prefill.targetKey === input.targetKey) return "none";
  return isQuickLogWaterPrefillUntouched(input.form, input.prefill) ? "clear" : "keep";
}

/** Empties the amount only. Readings and observations are the grower's and stay. */
export function clearQuickLogWaterAmount(
  form: QuickLogWateringFormState,
): QuickLogWateringFormState {
  return { ...form, volumeMl: "", volumeEntryText: undefined };
}

/** Reads the filled-in amount stored with a draft. Anything malformed is dropped. */
export function readQuickLogWaterPrefillAmount(
  value: unknown,
): QuickLogWaterPrefillAmount | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.volumeMl !== "string" || record.volumeMl.trim() === "") return undefined;
  return typeof record.volumeEntryText === "string"
    ? { volumeMl: record.volumeMl, volumeEntryText: record.volumeEntryText }
    : { volumeMl: record.volumeMl };
}
