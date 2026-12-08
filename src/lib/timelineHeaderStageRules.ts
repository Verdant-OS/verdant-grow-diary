/**
 * Timeline header stage and "day N".
 *
 * The header used to read the grow row only, so a Flower plant in a grow
 * (or tent) still marked Veg read "Vegetative · day 92". When the Timeline
 * is scoped to a plant or tent, that record describes what the grower is
 * looking at, so it wins:
 *
 *  - Stage: plant > plants in view > tent > grow. A missing, blank or
 *    whitespace stage falls through to the next record. With no plant
 *    picked, "plants in view" is the stage every active plant in the view
 *    (the tent when one is picked, else the grow) shares; if they disagree,
 *    one has no stage, or there are none, it is absent and the tent or grow
 *    stage shows (`resolveTimelineInViewPlantsStage`).
 *  - Day: the plant's start date when the plant has one, else the grow start.
 *    Plant starts are the calendar date the grower picked (UTC midnight is
 *    that date, see `resolvePlantStartCalendarDate`); grow starts are
 *    timestamptz instants read in local days (`resolveTimelineGrowDay`).
 *    A future or unreadable plant start yields no day rather than borrowing
 *    the grow's, so the header never shows a day for the wrong record.
 *
 * Pure: no React, no Supabase. `now` is injected.
 */
import {
  calendarDaysBetween,
  localCalendarDate,
  resolvePlantStartCalendarDate,
  resolveTimelineGrowDay,
} from "@/lib/plantStartDateRules";

export interface TimelineHeaderStageInput {
  plant?: { stage?: string | null; started_at?: string | null } | null;
  /** The stage every plant in view shares, when no plant is picked. */
  plantsInView?: { stage?: string | null } | null;
  tent?: { stage?: string | null } | null;
  grow?: { stage?: string | null; started_at?: string | null } | null;
}

export type TimelineHeaderStageSource = "plant" | "plants" | "tent" | "grow" | "none";
export type TimelineHeaderStartSource = "plant" | "grow" | "none";

export interface TimelineHeaderStage {
  stage: string | null;
  stageSource: TimelineHeaderStageSource;
  startedAt: string | null;
  startedAtSource: TimelineHeaderStartSource;
  day: number | null;
}

function present(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function plantStartDay(iso: string, now: Date): number | null {
  const start = resolvePlantStartCalendarDate(iso);
  if (!start) return null;
  const days = calendarDaysBetween(start, localCalendarDate(now));
  return days < 0 ? null : days;
}

export function resolveTimelineHeaderStage(
  input: TimelineHeaderStageInput,
  now: Date,
): TimelineHeaderStage {
  const plantStage = present(input.plant?.stage);
  const plantsInViewStage = present(input.plantsInView?.stage);
  const tentStage = present(input.tent?.stage);
  const growStage = present(input.grow?.stage);

  let stage: string | null = null;
  let stageSource: TimelineHeaderStageSource = "none";
  if (plantStage) {
    stage = plantStage;
    stageSource = "plant";
  } else if (plantsInViewStage) {
    stage = plantsInViewStage;
    stageSource = "plants";
  } else if (tentStage) {
    stage = tentStage;
    stageSource = "tent";
  } else if (growStage) {
    stage = growStage;
    stageSource = "grow";
  }

  const plantStart = present(input.plant?.started_at);
  if (plantStart) {
    return {
      stage,
      stageSource,
      startedAt: plantStart,
      startedAtSource: "plant",
      day: plantStartDay(plantStart, now),
    };
  }

  const growStart = present(input.grow?.started_at);
  if (growStart) {
    return {
      stage,
      stageSource,
      startedAt: growStart,
      startedAtSource: "grow",
      day: resolveTimelineGrowDay(growStart, now),
    };
  }

  return { stage, stageSource, startedAt: null, startedAtSource: "none", day: null };
}

function growIdText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * A plant's effective grow, the same way `buildTimelinePlantTentLookup`
 * reads it: its own `grow_id`, or for a legacy null-grow plant its current
 * tent's grow. A malformed (non-null, non-string) `grow_id` resolves to null.
 */
export function resolveTimelineHeaderPlantGrowId(
  plantGrowId: unknown,
  plantTentGrowId: unknown,
): string | null {
  const direct = growIdText(plantGrowId);
  if (direct) return direct;
  if (plantGrowId != null) return null;
  return growIdText(plantTentGrowId);
}

/** True only when the record's grow is the Timeline's active grow. */
export function isTimelineHeaderRecordInGrow(
  recordGrowId: unknown,
  activeGrowId: unknown,
): boolean {
  const record = growIdText(recordGrowId);
  const active = growIdText(activeGrowId);
  return Boolean(record && active && record === active);
}

function rowOf(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

/**
 * The stage every active plant in the Timeline's view shares, for the header
 * when no plant is picked. The view is the picked tent, else the active grow.
 *
 * - A plant is in view when it is not archived, its effective grow (own
 *   `grow_id`, else its tent's for a legacy null-grow plant, looked up in
 *   `tentGrowIds`) is the active grow, and, with a tent picked, it sits in
 *   that tent.
 * - Returns the shared stage (trimmed and lower-cased, so it matches the
 *   canonical stage values `stageLabel` maps) only when every plant in view
 *   has one and they all match. No plants, a plant with
 *   no stage, or mixed stages return null, so the header keeps the tent or
 *   grow stage rather than guess.
 */
export function resolveTimelineInViewPlantsStage(
  plants: readonly unknown[] | null | undefined,
  tentGrowIds: ReadonlyMap<string, unknown>,
  activeGrowId: unknown,
  tentId: string | null,
): string | null {
  if (!Array.isArray(plants)) return null;
  let shared: string | null = null;
  let count = 0;
  for (const value of plants) {
    const plant = rowOf(value);
    if (!plant || plant.is_archived === true) continue;
    const plantTentId = growIdText(plant.tent_id);
    if (tentId && plantTentId !== tentId) continue;
    const effectiveGrowId = resolveTimelineHeaderPlantGrowId(
      plant.grow_id,
      plantTentId ? tentGrowIds.get(plantTentId) : null,
    );
    if (!isTimelineHeaderRecordInGrow(effectiveGrowId, activeGrowId)) continue;
    const stage = typeof plant.stage === "string" ? present(plant.stage)?.toLowerCase() : null;
    if (!stage) return null;
    if (shared === null) shared = stage;
    else if (shared !== stage) return null;
    count += 1;
  }
  return count > 0 ? shared : null;
}
