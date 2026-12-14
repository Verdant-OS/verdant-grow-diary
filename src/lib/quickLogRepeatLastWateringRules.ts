/**
 * One-tap "Repeat last watering" for the selected plant or tent.
 * Reads saved rows only. Never invents an amount or a unit.
 */
import {
  normalizeDiaryEntries,
  sortDiaryEntriesNewestFirst,
  type NormalizedDiaryEntry,
} from "./diaryEntryRules";
import { formatWateringVolumeMlForPrefill } from "./wateringVolumeDefaultsViewModel";
import {
  EMPTY_QUICKLOG_WATERING_FORM,
  type QuickLogWateringFormState,
} from "./quickLogWateringFormViewModel";
import {
  formatStoredWaterVolume,
  isWaterEntryUnit,
  mlToWaterEntryDisplay,
  type WaterEntryUnit,
} from "./quickLogWaterVolumeUnitRules";

const UNTRUSTED = new Set(["demo", "stale", "invalid", "fixture", "mock", "unknown"]);

export type RepeatLastWateringTargetType = "plant" | "tent";

export interface RepeatLastWateringOffer {
  /** Canonical millilitres, the same text the watering form stores. */
  volumeMl: string;
  /** Unit recorded on the row, or ml when the row stored only millilitres. */
  unit: WaterEntryUnit;
  /** Amount in `unit`, for the button label. Not a second stored value. */
  entryText: string;
  sourceEntryId: string;
}

export class QuickLogRepeatLastWateringRules {
  static readonly ACTION_LABEL = "Repeat last watering";

  static readonly NO_PRIOR_PLANT_REASON = "No earlier watering for this plant.";

  static readonly NO_PRIOR_TENT_REASON = "No earlier watering for this tent.";

  static noPriorReason(targetType: RepeatLastWateringTargetType): string {
    return targetType === "tent" ? this.NO_PRIOR_TENT_REASON : this.NO_PRIOR_PLANT_REASON;
  }

  /**
   * Label only. A row that recorded gallons or liters keeps that unit.
   * Otherwise the label uses the unit the sheet is showing. The stored
   * amount stays the canonical millilitres on the offer.
   */
  static buttonLabel(offer: RepeatLastWateringOffer, growerUnit: WaterEntryUnit): string {
    const unit = offer.unit === "gal" || offer.unit === "L" ? offer.unit : growerUnit;
    return `${this.ACTION_LABEL}, ${formatStoredWaterVolume(Number(offer.volumeMl), unit)}`;
  }

  static offer(input: {
    rawEntries: readonly unknown[] | null | undefined;
    targetType: RepeatLastWateringTargetType | null;
    targetId: string | null;
  }): RepeatLastWateringOffer | null {
    if (input.targetType !== "plant" && input.targetType !== "tent") return null;
    const targetId = typeof input.targetId === "string" ? input.targetId.trim() : "";
    if (!targetId) return null;
    if (!Array.isArray(input.rawEntries) || input.rawEntries.length === 0) return null;

    const sorted = sortDiaryEntriesNewestFirst(
      normalizeDiaryEntries({ rawEntries: input.rawEntries }),
    );
    for (const entry of sorted) {
      if (!this.matchesTarget(entry, input.targetType, targetId)) continue;
      if (!this.isWatering(entry) || this.isUntrusted(entry)) continue;
      const volumeMl = entry.details.wateringAmountMl;
      if (typeof volumeMl !== "number") continue;
      const formatted = formatWateringVolumeMlForPrefill(volumeMl);
      if (formatted === null) continue;
      const unit = this.recordedUnit(entry);
      const entryText =
        unit === "ml" ? formatted : mlToWaterEntryDisplay(Number(formatted), unit);
      if (entryText === "") continue;
      return {
        volumeMl: formatted,
        unit,
        entryText,
        sourceEntryId: entry.id,
      };
    }
    return null;
  }

  /** Fresh watering form carrying only the prior amount and unit. */
  static applyToWateringForm(offer: RepeatLastWateringOffer): QuickLogWateringFormState {
    return {
      ...EMPTY_QUICKLOG_WATERING_FORM,
      volumeMl: offer.volumeMl,
      volumeEntryUnit: offer.unit,
      volumeEntryText: offer.unit === "ml" ? undefined : offer.entryText,
    };
  }

  private static matchesTarget(
    entry: NormalizedDiaryEntry,
    targetType: RepeatLastWateringTargetType,
    targetId: string,
  ): boolean {
    if (targetType === "plant") return entry.plantId === targetId;
    return entry.tentId === targetId && entry.plantId === null;
  }

  private static isWatering(entry: NormalizedDiaryEntry): boolean {
    if (entry.eventType === "watering") return true;
    if (entry.eventType === "feeding" || entry.eventType === "feed") return false;
    return entry.details.wateringAmountMl !== undefined;
  }

  private static isUntrusted(entry: NormalizedDiaryEntry): boolean {
    const extras = entry.details.extras;
    if (!extras) return false;
    for (const key of ["source", "provenance", "state"] as const) {
      const value = extras[key];
      if (typeof value === "string" && UNTRUSTED.has(value.trim().toLowerCase())) return true;
    }
    return false;
  }

  private static recordedUnit(entry: NormalizedDiaryEntry): WaterEntryUnit {
    const extras = entry.details.extras;
    if (!extras) return "ml";
    const raw = extras.volumeEntryUnit ?? extras.volume_entry_unit;
    return isWaterEntryUnit(raw) ? raw : "ml";
  }
}
