/**
 * Quick Log Feed: typed feed amount and runoff in ml, L or gal → the canonical
 * millilitre text the feeding payload already saves.
 *
 * Pure. No React, no I/O, no clock. Conversion is watering's exact rule
 * (waterEntryToCanonicalMlText), used unchanged. This module adds only what the
 * feeding form needs on top of it, because feeding parses its ml text with
 * Number() and allows 1,000,000 ml where watering stops at 50,000 ml.
 */
import { FEEDING_SERVER_NUMERIC_BOUNDS } from "./quickLogFeedingFormViewModel";
import {
  isWaterEntryUnit,
  maxInWaterEntryUnit,
  waterEntryDisplayText,
  waterEntryToCanonicalMlText,
  type WaterEntryUnit,
} from "./quickLogWaterVolumeUnitRules";
import { MAX_WATER_VOLUME_TEXT_LENGTH } from "./quickLogWaterVolumeWarningRules";

/** Feed opens in ml, as it always has, on a phone where no unit was ever picked. */
export const DEFAULT_FEEDING_ENTRY_UNIT: WaterEntryUnit = "ml";

const WHOLE_ML = /^\d+$/;

/**
 * Canonical ml text for the feeding payload.
 * - `ml` returns the text unchanged (today's behaviour).
 * - `L` / `gal` convert once and round once to whole ml. Blank stays blank.
 * - Text watering's rule cannot read ("1e3", "0x10", "abc") must never reach
 *   Number() as if it were ml, so it keeps its unit symbol ("1e3 L"), which
 *   every feeding check rejects. A negative number stays as typed: it is below
 *   zero in any unit and is still named by its own range message.
 */
export function feedingEntryToCanonicalMlText(text: string, unit: WaterEntryUnit): string {
  if (unit === "ml") return text;
  const trimmed = text.trim();
  if (trimmed === "") return "";
  const converted = waterEntryToCanonicalMlText(trimmed, unit);
  if (trimmed.length <= MAX_WATER_VOLUME_TEXT_LENGTH && WHOLE_ML.test(converted)) return converted;
  return Number(trimmed) < 0 ? trimmed : `${trimmed} ${unit}`;
}

/**
 * The text a feed amount or runoff field shows. Watering's display text, except
 * that a stored amount it cannot show in L or gal (a negative one from an older
 * draft) appears as stored, so the grower can see and clear what blocks the save.
 */
export function feedingEntryDisplayText(
  enteredText: string | undefined,
  canonicalMlText: string,
  unit: WaterEntryUnit,
): string {
  if (enteredText !== undefined) return enteredText;
  return waterEntryDisplayText(undefined, canonicalMlText, unit) || canonicalMlText.trim();
}

/** "3,785" for an amount feeding would save, else null (blank, zero, invalid, too large). */
export function feedingSavesAsMlAmount(canonicalMlText: string): string | null {
  const trimmed = canonicalMlText.trim();
  if (trimmed === "") return null;
  const ml = Number(trimmed);
  if (!Number.isFinite(ml) || ml <= 0 || ml > FEEDING_SERVER_NUMERIC_BOUNDS.volume_ml.max) {
    return null;
  }
  return ml.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

/** The largest feed amount or runoff, in `unit`, rounded down: "1,000" L, "264.1" gal. */
export function maxFeedingEntryAmount(unit: WaterEntryUnit): string {
  const max = maxInWaterEntryUnit(FEEDING_SERVER_NUMERIC_BOUNDS.volume_ml.max, unit);
  return unit === "ml" ? max : Number(max).toLocaleString("en-US");
}

export interface FeedingVolumeEntry {
  volumeEntryUnit?: WaterEntryUnit;
  volumeEntryText?: string;
  runoffEntryText?: string;
}

/**
 * The typed unit and text of a stored draft. The stored ml is what gets saved,
 * so typed text comes back only with a known unit and only when it still means
 * that ml. Anything else (an older draft, a damaged one) is a plain ml amount.
 */
export function readFeedingVolumeEntry(
  record: Readonly<Record<string, unknown>>,
  canonical: { volumeMl: string; runoffMl: string },
): FeedingVolumeEntry {
  const unit = record.volumeEntryUnit;
  if (!isWaterEntryUnit(unit)) return {};
  const matching = (text: unknown, ml: string): text is string =>
    typeof text === "string" && feedingEntryToCanonicalMlText(text, unit) === ml;
  const { volumeEntryText, runoffEntryText } = record;
  return {
    volumeEntryUnit: unit,
    ...(matching(volumeEntryText, canonical.volumeMl) ? { volumeEntryText } : {}),
    ...(matching(runoffEntryText, canonical.runoffMl) ? { runoffEntryText } : {}),
  };
}
