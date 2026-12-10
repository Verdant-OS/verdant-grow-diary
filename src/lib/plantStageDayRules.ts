/**
 * Stage-day for a plant: "Flower Day 14".
 *
 * Counts from `plants.stage_started_at` (the date the plant entered its
 * current stage) to the moment asked about with `calculateStageRelativeDay`,
 * the same calculation behind the existing "Flower day N of M" label
 * (`deriveFlowerWindowCalendar`). The app has one stage-day rule: whole
 * 24-hour periods since the stage started, so the start day is Day 0 and the
 * count does not depend on the device's time zone.
 *
 * Returns null, never a guess, when:
 *  - the stage start date is missing, unparseable, or after `at`;
 *  - the stage is blank or not one of the canonical stages.
 * Plant age (`plants.started_at`) is never used in its place.
 *
 * Pure: no React, no Supabase, no clock.
 */
import { calculateStageRelativeDay } from "@/lib/relativeStageTimelineRules";

const STAGE_DAY_SHORT_LABELS: Readonly<Record<string, string>> = Object.freeze({
  seedling: "Seedling",
  veg: "Veg",
  flower: "Flower",
  flush: "Flush",
  harvest: "Harvest",
  // plants.stage persists "cure" (validate_plant_row); diary rows say "drying".
  cure: "Cure",
  drying: "Drying",
});

export interface PlantStageDay {
  stage: string;
  day: number;
  /** e.g. "Flower Day 14". */
  label: string;
}

export interface ResolvePlantStageDayInput {
  stage: string | null | undefined;
  stageStartedAt: string | null | undefined;
  /** The moment to count to: an entry's time for a saved log, or now. */
  at: Date;
}

export function resolvePlantStageDay(input: ResolvePlantStageDayInput): PlantStageDay | null {
  const stage = typeof input.stage === "string" ? input.stage.trim().toLowerCase() : "";
  // Own keys only: "constructor" or "__proto__" must not resolve to a label.
  if (!Object.prototype.hasOwnProperty.call(STAGE_DAY_SHORT_LABELS, stage)) return null;
  const shortLabel = STAGE_DAY_SHORT_LABELS[stage];
  if (!(input.at instanceof Date) || !Number.isFinite(input.at.getTime())) return null;
  const day = calculateStageRelativeDay({
    stageStartedAt: input.stageStartedAt ?? null,
    eventAt: input.at,
  });
  if (day === null) return null;
  return { stage, day, label: `${shortLabel} Day ${day}` };
}
