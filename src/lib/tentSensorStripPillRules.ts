/**
 * Status pill for the compact sensor strip on Grow → Tent (Cheek, 2026-12-25).
 * One short label says whether the reading the strip shows is current, old,
 * missing, or could not be loaded.
 *
 * The stale windows are the shared ones in `sensorTruthCanon` (live 15 minutes,
 * manual 24 hours): callers pass the `stale` flag the page already computed, so
 * the pill can never disagree with the Environment header. Only a verified live
 * source reads "Live". Copy names no sensor brand.
 *
 * Pure: no React, no I/O, no clock (callers pass `nowMs`).
 */
import { SENSOR_TRUTH_FUTURE_SKEW_MS } from "@/constants/sensorTruthRanges";
import { hasUsableDashboardQuality } from "@/lib/dashboardSensorEvidenceRules";
import { formatSensorSourceLabel } from "@/lib/manualSensorSourceLabel";
import { isVerifiedSnapshotLiveRowSource } from "@/lib/sensorLiveMembership";
import {
  resolveSensorObservationTime,
  type SensorObservationTimeLike,
} from "@/lib/sensorObservationTimeRules";
import type { SensorTruthAssessment } from "@/lib/sensorTruthRules";
import { TENT_SENSOR_STRIP_COPY, type TentSensorStripFreshness } from "@/lib/tentSensorStripRules";

/** A read still unanswered after this long counts as failed. */
export const TENT_SENSOR_STRIP_READ_TIMEOUT_MS = 10_000;

export type TentSensorReadState = "loading" | "ready" | "failed";

export type TentSensorStripPillKind =
  | "loading"
  | "offline"
  | "unchecked"
  | "not-linked"
  | "no-reading"
  | "untimed"
  | "invalid"
  | "stale"
  | "live"
  | "other";

export interface TentSensorStripPillView {
  kind: TentSensorStripPillKind;
  label: string;
  /** A line under the reading, when the pill alone would leave something out. */
  note?: string;
}

export const TENT_SENSOR_STRIP_PILL_COPY = {
  loading: "Checking…",
  offline: "Sensor offline",
  offlineNote: "Couldn't load sensor readings.",
  unchecked: "Couldn't check",
  notLinked: "No sensor linked",
  noReading: "No reading",
  untimed: "Time unknown",
  invalid: "Invalid",
  invalidTime: "Invalid time",
  stale: "Stale",
  live: "Live",
  mixed: "Mixed",
  unverified: "Unverified",
  emptyLoading: "Loading readings…",
  emptyFailed: "Couldn't load readings.",
} as const;

/** The app's own word for a live source, as the strip's source line gets it. */
const LIVE_SOURCE_LABEL = formatSensorSourceLabel({ source: "live" });

/** Pill words for sources that are not verified live. Anything else is "Unverified". */
const SOURCE_WORDS: Readonly<Record<string, string>> = {
  manual: "Manual",
  diary: "Diary",
  csv: "CSV",
  sim: "Simulated",
  demo: "Demo",
};

/**
 * True while a read has a request that has not answered: a first read, or a
 * refresh of data already on the page (React Query keeps `isPending` false for
 * that one).
 */
export function tentSensorReadWaiting(query: {
  isPending: boolean | undefined;
  fetchStatus: string | undefined;
}): boolean {
  return (
    query.isPending === true || query.fetchStatus === "fetching" || query.fetchStatus === "paused"
  );
}

/** One read's state. A read or refresh that ran out of time counts as failed. */
export function resolveTentSensorReadState(input: {
  isPending: boolean | undefined;
  isError: boolean | undefined;
  timedOut: boolean;
}): TentSensorReadState {
  if (input.isError || input.timedOut) return "failed";
  return input.isPending ? "loading" : "ready";
}

const DAY_MS = 24 * 60 * 60_000;

/** Compact age: "just now", "4m ago", "6h ago", and days only past 24 hours ("3d ago"). */
export function formatTentSensorStripAge(ageMs: number): string {
  const minutes = Math.floor(ageMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return ageMs > DAY_MS ? `${Math.floor(hours / 24)}d ago` : `${hours}h ago`;
}

function sourceWord(source: string | null): string {
  if (isVerifiedSnapshotLiveRowSource(source)) return TENT_SENSOR_STRIP_PILL_COPY.live;
  const key = typeof source === "string" ? source.trim().toLowerCase() : "";
  return Object.prototype.hasOwnProperty.call(SOURCE_WORDS, key)
    ? SOURCE_WORDS[key]!
    : TENT_SENSOR_STRIP_PILL_COPY.unverified;
}

/** How far the page trusts the sensor values the strip shows, best first. */
const QUALITIES = ["ok", "suspicious", "stale", "rejected"] as const;
export type TentSensorStripQuality = (typeof QUALITIES)[number];

interface TentSensorStripRow extends SensorObservationTimeLike {
  metric?: string | null;
  source?: string | null;
  quality?: string | null;
}

/**
 * One stored row's own flag. The usable set is the Dashboard's (no flag, or
 * ok), and an explicit stale or invalid source is a downgrade too, as in
 * `selectRejectedQualityRows`.
 */
function rowQuality(row: TentSensorStripRow): TentSensorStripQuality {
  const flags = [row.quality, row.source].map((flag) => flag?.trim().toLowerCase());
  if (flags.includes("invalid")) return "rejected";
  if (flags.includes("stale")) return "stale";
  return hasUsableDashboardQuality(row.quality) ? "ok" : "suspicious";
}

/**
 * Quality of the air temperature and RH the sensor still supplies to the strip:
 * the worst of the realism check (`sensorTruthRules`) and the flag stored on
 * the row behind each value. A metric replaced by a manual reading is left out.
 */
export function tentSensorStripClimateQuality(input: {
  truth: Pick<SensorTruthAssessment, "invalidFields" | "suspiciousFields"> | null;
  /** The rows the sensor header was built from, in the same order. */
  rows: readonly TentSensorStripRow[];
  /** The header's capture time. */
  capturedAt: string | null;
  replacedByManual: { temp: boolean; rh: boolean };
}): TentSensorStripQuality {
  const { truth, rows, replacedByManual } = input;
  const capturedMs = input.capturedAt === null ? Number.NaN : Date.parse(input.capturedAt);
  const found: TentSensorStripQuality[] = ["ok"];
  for (const [field, metric] of [
    ["temp", "temperature_c"],
    ["rh", "humidity_pct"],
  ] as const) {
    if (replacedByManual[field]) continue;
    if (truth?.invalidFields.includes(field)) found.push("rejected");
    if (truth?.suspiciousFields.includes(field)) found.push("suspicious");
    // The first row at the capture instant is the one `snapshotFromReadings` shows.
    const row = rows.find(
      (item) =>
        item.metric === metric &&
        Date.parse(resolveSensorObservationTime(item) ?? "") === capturedMs,
    );
    if (row) found.push(rowQuality(row));
  }
  return QUALITIES[Math.max(...found.map((quality) => QUALITIES.indexOf(quality)))]!;
}

/** Sources a grower writes. Their values do not come from the sensor. */
const GROWER_SOURCES: ReadonlySet<string> = new Set(["manual", "diary"]);

export function buildTentSensorStripPill(input: {
  /** The tent's sensor read. */
  read: TentSensorReadState;
  /** The tent's separate read of hand-typed Quick Log readings. */
  manualRead: TentSensorReadState;
  /** Freshness of the value the strip shows, from `tentSensorStripRules`. */
  freshness: TentSensorStripFreshness;
  /** Raw source of that value. Ignored for a mixed manual and sensor reading. */
  source: string | null;
  /** The sensor's own capture time: the older half of a mixed reading. */
  sensorCapturedAt: string | null;
  /** What the truth checks said about that value; a doubted value never reads "Live". */
  quality: TentSensorStripQuality;
  /** True when the tent has any stored reading, current or not. */
  hasStoredReadings: boolean;
  nowMs: number;
}): TentSensorStripPillView {
  const copy = TENT_SENSOR_STRIP_PILL_COPY;
  const { freshness } = input;
  if (input.read === "failed") {
    // A failed read says nothing about what the sensor is doing now, so a
    // sensor value kept from an earlier read never reads as live here. A value
    // the grower wrote does not depend on that read: it keeps its own source
    // and age, and the note says the sensor's readings are missing.
    const growerWrote =
      freshness.kind === "single" && GROWER_SOURCES.has(input.source?.trim().toLowerCase() ?? "");
    if (!growerWrote) return { kind: "offline", label: copy.offline };
    return { ...buildTentSensorStripPill({ ...input, read: "ready" }), note: copy.offlineNote };
  }
  if (freshness.kind === "none") {
    if (input.read === "loading" || input.manualRead === "loading")
      return { kind: "loading", label: copy.loading };
    // Without both answers the strip cannot say that nothing is there.
    if (input.manualRead === "failed") return { kind: "unchecked", label: copy.unchecked };
    return input.hasStoredReadings
      ? { kind: "no-reading", label: copy.noReading }
      : { kind: "not-linked", label: copy.notLinked };
  }
  const mixed = freshness.kind === "mixed";
  const capturedAt = mixed ? input.sensorCapturedAt : freshness.capturedAt;
  const capturedMs = capturedAt === null ? Number.NaN : Date.parse(capturedAt);
  if (!Number.isFinite(capturedMs)) return { kind: "untimed", label: copy.untimed };
  const ageMs = input.nowMs - capturedMs;
  if (-ageMs > SENSOR_TRUTH_FUTURE_SKEW_MS) return { kind: "invalid", label: copy.invalidTime };
  const age = formatTentSensorStripAge(ageMs);
  const source = mixed ? null : (input.source?.trim().toLowerCase() ?? null);
  if (source === "invalid" || input.quality === "rejected")
    return { kind: "invalid", label: `${copy.invalid} · ${age}` };
  if (freshness.stale || source === "stale" || input.quality === "stale") {
    return { kind: "stale", label: `${copy.stale} · ${age}` };
  }
  const word =
    input.quality === "suspicious" ? copy.unverified : mixed ? copy.mixed : sourceWord(source);
  return { kind: word === copy.live ? "live" : "other", label: `${word} · ${age}` };
}

/**
 * The source line under the reading, kept in step with the pill: the word
 * "Live" stays only under a pill that says Live. Under any other pill a live
 * source is just "Sensor".
 */
export function tentSensorStripShownFreshness(
  freshness: TentSensorStripFreshness,
  pill: TentSensorStripPillView,
): TentSensorStripFreshness {
  if (pill.kind === "live" || freshness.kind === "none") return freshness;
  const shown = (label: string) =>
    label === LIVE_SOURCE_LABEL ? TENT_SENSOR_STRIP_COPY.sensorFallback : label;
  return freshness.kind === "mixed"
    ? { ...freshness, sensorSourceLabel: shown(freshness.sensorSourceLabel) }
    : { ...freshness, sourceLabel: shown(freshness.sourceLabel) };
}

/** True when the pill already states the age, so the line below need not. */
export function tentSensorStripPillStatesAge(pill: TentSensorStripPillView): boolean {
  return pill.kind === "live" || pill.kind === "other" || pill.kind === "stale";
}

/** The line shown when the strip has no reading: never "none yet" before every read answers. */
export function tentSensorStripEmptyCopy(reads: readonly TentSensorReadState[]): string {
  if (reads.includes("loading")) return TENT_SENSOR_STRIP_PILL_COPY.emptyLoading;
  if (reads.includes("failed")) return TENT_SENSOR_STRIP_PILL_COPY.emptyFailed;
  return TENT_SENSOR_STRIP_COPY.none;
}
