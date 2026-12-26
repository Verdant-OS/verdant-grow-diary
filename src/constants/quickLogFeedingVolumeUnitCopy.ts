/** Copy for Quick Log Feed amounts in ml, L or gal. In ml every string is today's. */
import { WATER_ENTRY_UNIT_LABELS } from "@/constants/quickLogWaterVolumeUnitCopy";
import { feedingFormReasonToHelper } from "@/lib/quickLogFeedingFormViewModel";
import { maxFeedingEntryAmount } from "@/lib/quickLogFeedingVolumeUnitRules";
import type { WaterEntryUnit } from "@/lib/quickLogWaterVolumeUnitRules";

const FEED_VOLUME_PLACEHOLDER_AMOUNTS: Readonly<Record<WaterEntryUnit, string>> = Object.freeze({
  ml: "750",
  L: "1.5",
  gal: "0.5",
});

export function feedVolumeFieldLabel(unit: WaterEntryUnit): string {
  return `Applied volume (${WATER_ENTRY_UNIT_LABELS[unit]})`;
}

export function feedVolumePlaceholder(unit: WaterEntryUnit): string {
  return `e.g. ${FEED_VOLUME_PLACEHOLDER_AMOUNTS[unit]}`;
}

/** Why a feeding was not saved, with amount messages in the unit the grower typed. */
export function feedingFormReasonToUnitHelper(reason: string, unit: WaterEntryUnit): string {
  if (unit === "ml") return feedingFormReasonToHelper(reason);
  const max = `${maxFeedingEntryAmount(unit)} ${WATER_ENTRY_UNIT_LABELS[unit]}`;
  switch (reason) {
    case "volume_ml:invalid":
    case "volume_ml:out_of_range":
      return `Applied volume must be a positive number of ${unit === "L" ? "liters" : "gallons"}, up to ${max}.`;
    case "runoff_ml:out_of_range":
      return `Runoff volume must be between 0 and ${max}.`;
    default:
      return feedingFormReasonToHelper(reason);
  }
}
