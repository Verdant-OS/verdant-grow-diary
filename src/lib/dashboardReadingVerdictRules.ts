/**
 * One-word answers for the Dashboard TEMP, RH and VPD tiles.
 *
 * Pure: no React, no Supabase, no clock.
 *
 * The word follows the alert path (`environmentAlerts`) so a tile and an alert
 * cannot disagree about one reading:
 *  - once a grower has set any target for the grow, only their targets are
 *    used, and a metric they left out gets no word;
 *  - otherwise the tent's stage target is used, with its deadband;
 *  - an unknown stage, or a stage with no target, gets no word.
 *
 * One planned difference: a temperature under the stage target but inside the
 * night target reads "Low if lights are on". The stage target is a lights-on
 * range and a reading does not say whether the lights were on.
 *
 * Only a fresh reading that carries a `gradingValue` is compared. Anything
 * missing, stale, not trusted or not loaded yet gets no word, never a guess.
 */
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import { SOP_BLUEPRINT_TARGETS } from "@/constants/blueprintTargets";
import type { DashboardReadingTile } from "@/lib/dashboardRedesignRules";
import {
  compareSnapshotToTargets,
  type GrowTargets,
  type TargetRange,
} from "@/lib/environmentTargetComparison";
import {
  classifyRhAgainstStage,
  classifyTempAgainstStage,
} from "@/lib/environmentStageTargetRules";
import type { ReadingSlot } from "@/lib/fieldNotebookViewModel";
import type { SensorSnapshot } from "@/lib/sensorSnapshot";
import {
  celsiusToFahrenheit,
  type TemperatureUnitPreference,
} from "@/lib/temperatureUnitPreference";
import { classifyVpdAgainstStage, type VpdStage } from "@/lib/vpdStageTargetRules";

export type DashboardVerdictLabel = "TEMP" | "RH" | "VPD";

export interface DashboardReadingVerdict {
  /** The word beside the number. */
  word: string;
  /** Whose target it is and what it is, shown on tap. */
  target: string;
  /** One extra line for the two cases where the target alone would confuse. */
  note: string | null;
}

export type DashboardReadingVerdicts = Partial<
  Record<DashboardVerdictLabel, DashboardReadingVerdict>
>;

export interface DashboardVerdictContext {
  /** Grow that `targets` was loaded for. */
  targetsGrowId: string | null;
  /** The grower's own targets. Null when the read finished and none are set. */
  targets: GrowTargets | null;
  /** The stage each tent's readings are judged against, as the alerts resolve it. */
  stageByTentId: Readonly<Record<string, string | null>>;
  temperatureUnit: TemperatureUnitPreference;
}

type Metric = "temp" | "rh" | "vpd";
type Direction = "in_range" | "high" | "low";

const METRICS: ReadonlyArray<{ label: DashboardVerdictLabel; metric: Metric }> = [
  { label: "TEMP", metric: "temp" },
  { label: "RH", metric: "rh" },
  { label: "VPD", metric: "vpd" },
];

const WORDS: Record<Direction, string> = {
  in_range: DASHBOARD_REDESIGN_COPY.verdictInRange,
  high: DASHBOARD_REDESIGN_COPY.verdictHigh,
  low: DASHBOARD_REDESIGN_COPY.verdictLow,
};

function formatRange(
  range: TargetRange,
  metric: Metric,
  temperatureUnit: TemperatureUnitPreference,
): string {
  const fahrenheit = metric === "temp" && temperatureUnit === "fahrenheit";
  const unit = metric === "rh" ? "%" : metric === "vpd" ? " kPa" : fahrenheit ? "°F" : "°C";
  const digits = metric === "vpd" ? 2 : 1;
  const show = (value: number) =>
    String(Number((fahrenheit ? celsiusToFahrenheit(value) : value).toFixed(digits)));
  if (range.min !== null && range.max !== null) {
    return DASHBOARD_REDESIGN_COPY.verdictRange(show(range.min), show(range.max), unit);
  }
  if (range.min !== null) return DASHBOARD_REDESIGN_COPY.verdictAtLeast(show(range.min), unit);
  return range.max !== null ? DASHBOARD_REDESIGN_COPY.verdictUpTo(show(range.max), unit) : "";
}

/** One metric as a snapshot, so the grower's targets are compared by the alerts' own function. */
function oneMetricSnapshot(metric: Metric, value: number): SensorSnapshot {
  return {
    source: "live",
    ts: null,
    temp: null,
    rh: null,
    vpd: null,
    co2: null,
    soil: null,
    soil_ec: null,
    soil_temp: null,
    ppfd: null,
    [metric]: value,
  };
}

function stageResult(
  metric: Metric,
  value: number,
  stage: string | null,
): { stage: VpdStage; range: TargetRange; direction: Direction } | null {
  const result =
    metric === "temp"
      ? classifyTempAgainstStage(value, { stage })
      : metric === "rh"
        ? classifyRhAgainstStage(value, { stage })
        : classifyVpdAgainstStage({ value, stage });
  const direction: Direction | null =
    result.classification === "in_target"
      ? "in_range"
      : result.classification === "above_target"
        ? "high"
        : result.classification === "below_target"
          ? "low"
          : null;
  if (direction === null) return null;
  return {
    stage: result.band.stage,
    range: { min: result.band.min, max: result.band.max },
    direction,
  };
}

function verdictFor(
  metric: Metric,
  value: number,
  stage: string | null,
  context: DashboardVerdictContext,
): DashboardReadingVerdict | null {
  const own = compareSnapshotToTargets(oneMetricSnapshot(metric, value), context.targets);
  if (own.status !== "missing_targets") {
    const compared = own.metrics.find((row) => row.metric === metric);
    if (
      !compared ||
      (compared.state !== "in_range" && compared.state !== "low" && compared.state !== "high")
    ) {
      return null;
    }
    return {
      word: WORDS[compared.state],
      target: DASHBOARD_REDESIGN_COPY.verdictOwnTarget(
        formatRange(compared, metric, context.temperatureUnit),
      ),
      note: null,
    };
  }

  const graded = stageResult(metric, value, stage);
  if (!graded || graded.stage === "unknown" || graded.stage === "harvest") return null;
  const target = DASHBOARD_REDESIGN_COPY.verdictStageTarget(
    DASHBOARD_REDESIGN_COPY.verdictStages[graded.stage],
    formatRange(graded.range, metric, context.temperatureUnit),
  );
  const night = SOP_BLUEPRINT_TARGETS[graded.stage].tempC?.night;
  if (
    metric === "temp" &&
    graded.direction === "low" &&
    night &&
    value >= night.min &&
    value <= night.max
  ) {
    return {
      word: DASHBOARD_REDESIGN_COPY.verdictLowIfLightsOn,
      target,
      note: DASHBOARD_REDESIGN_COPY.verdictNightNote(
        formatRange(night, metric, context.temperatureUnit),
      ),
    };
  }
  const outsideButClose =
    graded.direction === "in_range" &&
    ((graded.range.min !== null && value < graded.range.min) ||
      (graded.range.max !== null && value > graded.range.max));
  return {
    word: WORDS[graded.direction],
    target,
    note: outsideButClose ? DASHBOARD_REDESIGN_COPY.verdictCloseEnough : null,
  };
}

/** Tent id to the stage its readings are judged against, from the page's tent rows. */
export function dashboardStageByTentId(
  rows: ReadonlyArray<{ tent: { id: string }; envStage: string | null }>,
): Record<string, string | null> {
  return Object.fromEntries(rows.map(({ tent, envStage }) => [tent.id, envStage]));
}

export function buildDashboardReadingVerdicts(input: {
  tiles: readonly DashboardReadingTile[];
  slots: readonly ReadingSlot[] | undefined;
  tentId: string;
  tentGrowId: string | null;
  /** Null until the grower's targets have loaded. */
  context: DashboardVerdictContext | null | undefined;
}): DashboardReadingVerdicts {
  const { context, tentGrowId } = input;
  const verdicts: DashboardReadingVerdicts = {};
  if (!context || !tentGrowId || context.targetsGrowId !== tentGrowId) return verdicts;
  const stage = context.stageByTentId[input.tentId] ?? null;
  for (const { label, metric } of METRICS) {
    const tile = input.tiles.find((row) => row.label === label);
    if (!tile || tile.word !== "fresh" || tile.value === null) continue;
    const value = input.slots?.find((slot) => slot.label === label)?.gradingValue;
    if (value === undefined || !Number.isFinite(value)) continue;
    const verdict = verdictFor(metric, value, stage, context);
    if (verdict) verdicts[label] = verdict;
  }
  return verdicts;
}
