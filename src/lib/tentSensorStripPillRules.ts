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
import { isVerifiedSnapshotLiveRowSource } from "@/lib/sensorLiveMembership";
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

/** Pill words for sources that are not verified live. Anything else is "Unverified". */
const SOURCE_WORDS: Readonly<Record<string, string>> = {
  manual: "Manual",
  diary: "Diary",
  csv: "CSV",
  sim: "Simulated",
  demo: "Demo",
};

/** One read's state. A pending read that ran out of time counts as failed. */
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

/** How far the page's truth checks (`sensorTruthRules`) trust the shown sensor values. */
export type TentSensorStripQuality = "ok" | "suspicious" | "rejected";

/** Quality of the air temperature and RH the sensor still supplies to the strip. */
export function tentSensorStripClimateQuality(
  truth: Pick<SensorTruthAssessment, "invalidFields" | "suspiciousFields"> | null,
  replacedByManual: { temp: boolean; rh: boolean },
): TentSensorStripQuality {
  const shown = (["temp", "rh"] as const).filter((field) => !replacedByManual[field]);
  if (shown.some((field) => truth?.invalidFields.includes(field))) return "rejected";
  if (shown.some((field) => truth?.suspiciousFields.includes(field))) return "suspicious";
  return "ok";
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
  if (freshness.stale || source === "stale") {
    return { kind: "stale", label: `${copy.stale} · ${age}` };
  }
  const word = mixed
    ? copy.mixed
    : input.quality === "suspicious"
      ? copy.unverified
      : sourceWord(source);
  return { kind: word === copy.live ? "live" : "other", label: `${word} · ${age}` };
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
