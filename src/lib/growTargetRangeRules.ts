/**
 * growTargetRangeRules — save checks for the manual grow targets editor.
 *
 * Two checks, in field order, first failure wins:
 *   1. Entry bounds, only for fields listed in GROW_TARGET_ENTRY_BOUNDS.
 *      Humidity is relative humidity in percent, so 0..100 inclusive
 *      (RH_PCT_RANGE, the same physical bound sensor entry uses).
 *   2. min must be ≤ max when both are entered (every field; unchanged
 *      behavior that existed in GrowTargetsEditor before this module).
 *
 * Empty and one-sided bounds stay allowed ("no target"). Stored rows are
 * never rewritten here: an out-of-range value loaded from an old row is
 * shown as entered and blocks the next save until the grower fixes it.
 *
 * Pure: no React, no I/O, no clock.
 */
import { RH_PCT_RANGE, type RangeMinMax } from "@/constants/sensorTruthRanges";

export type GrowTargetFieldKey =
  "temp" | "rh" | "vpd" | "soil_wc" | "soil_ec" | "soil_temp" | "ppfd";

export interface GrowTargetRangeField {
  readonly key: GrowTargetFieldKey;
  readonly label: string;
}

export interface GrowTargetEntryBound extends RangeMinMax {
  readonly unit: string;
}

/** Physical entry limits. Not cultivation advice. Fields absent here have no entry limit. */
export const GROW_TARGET_ENTRY_BOUNDS: Readonly<
  Partial<Record<GrowTargetFieldKey, GrowTargetEntryBound>>
> = {
  rh: { min: RH_PCT_RANGE.min, max: RH_PCT_RANGE.max, unit: "%" },
};

/** Blank or whitespace → null ("no target"). Non-finite text → null, as before. */
export function parseGrowTargetInput(value: string | null | undefined): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function outOfBoundsMessage(
  label: string,
  side: "min" | "max",
  bound: GrowTargetEntryBound,
): string {
  return `${label} ${side} must be between ${bound.min} and ${bound.max}${bound.unit}`;
}

/** First problem that should block saving, or null when the form can be saved. */
export function findGrowTargetRangeError(
  form: Readonly<Record<string, string | null | undefined>>,
  fields: readonly GrowTargetRangeField[],
): string | null {
  for (const field of fields) {
    const min = parseGrowTargetInput(form[`${field.key}_min`]);
    const max = parseGrowTargetInput(form[`${field.key}_max`]);
    const bound = GROW_TARGET_ENTRY_BOUNDS[field.key];
    if (bound) {
      if (min !== null && (min < bound.min || min > bound.max)) {
        return outOfBoundsMessage(field.label, "min", bound);
      }
      if (max !== null && (max < bound.min || max > bound.max)) {
        return outOfBoundsMessage(field.label, "max", bound);
      }
    }
    if (min !== null && max !== null && min > max) {
      return `${field.label} min must be ≤ max`;
    }
  }
  return null;
}
