/**
 * Stage-day for a plant: "Flower Day 14".
 *
 * Counts local calendar days from `plants.stage_started_at` (the date the
 * plant entered its current stage) to the moment asked about, with the same
 * day math as the Timeline's grow day (`resolveTimelineGrowDay`): the start
 * day is Day 0.
 *
 * Returns null, never a guess, when:
 *  - the stage start date is missing, unparseable, or after `at`;
 *  - the stage is blank or not one of the canonical stages.
 * Plant age (`plants.started_at`) is never used in its place.
 *
 * Pure: no React, no Supabase, no clock.
 */
import { resolveTimelineGrowDay } from "@/lib/plantStartDateRules";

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
  const day = resolveTimelineGrowDay(input.stageStartedAt ?? null, input.at);
  if (day === null) return null;
  return { stage, day, label: `${shortLabel} Day ${day}` };
}
