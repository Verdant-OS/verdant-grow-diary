/**
 * What the Environment section on Grow → Tent calls a sensor capture that one
 * of the app's own checks doubts (Cheek, 2026-12-25). The section names its
 * source twice, in the header chip and in the snapshot strip under it, and
 * both use this label so they cannot disagree.
 *
 * The section describes the sensor's capture as a whole, so every temperature,
 * RH and VPD in it counts, including one that a newer hand-typed value replaces
 * in the chips above. When hand-typed values replace both temperature and RH,
 * the section describes those instead and this label is not used.
 *
 * Age alone is not a flag here: the section already has a "Stale" badge for it.
 *
 * Pure: no React, no I/O, no clock.
 */
import type { SnapshotSource } from "@/lib/sensorSnapshot";
import type { SensorTruthAssessment } from "@/lib/sensorTruthRules";
import {
  TENT_SENSOR_STRIP_PILL_COPY,
  tentSensorStripClimateQuality,
} from "@/lib/tentSensorStripPillRules";
import { TENT_SENSOR_STRIP_COPY } from "@/lib/tentSensorStripRules";

export const TENT_ENVIRONMENT_VPD_INVALID = "VPD invalid";

const NONE_REPLACED = { temp: false, rh: false };

/**
 * The words that replace "Live sensor", or null when the source keeps its own
 * label: a capture no check doubts, and any source that is not live (Manual,
 * CSV and the rest never claim to be).
 */
export function tentEnvironmentFlaggedSourceLabel(input: {
  /** The sensor snapshot's resolved source. */
  source: SnapshotSource | null;
  truth: Pick<
    SensorTruthAssessment,
    "invalidFields" | "suspiciousFields" | "timestampInvalid"
  > | null;
  /** The rows the sensor header was built from, in the same order. */
  rows: Parameters<typeof tentSensorStripClimateQuality>[0]["rows"];
  /** The header's capture time. */
  capturedAt: string | null;
  /** True when the section already shows its "Stale" badge for this capture. */
  stale: boolean;
  /** The page's own verdict on the stored VPD row (`tentDetailVpdRowUntrusted`). */
  vpdRowUntrusted: boolean;
}): string | null {
  const { truth } = input;
  if (input.source !== "live") return null;
  const copy = TENT_SENSOR_STRIP_PILL_COPY;
  const flagged = (word: string) => `${TENT_SENSOR_STRIP_COPY.sensorFallback} · ${word}`;
  if (truth?.timestampInvalid) return flagged(copy.invalidTime);
  const quality = tentSensorStripClimateQuality({
    truth,
    rows: input.rows,
    capturedAt: input.capturedAt,
    replacedByManual: NONE_REPLACED,
  });
  if (quality === "rejected") return flagged(copy.invalid);
  if (quality === "stale") {
    return input.stale ? TENT_SENSOR_STRIP_COPY.sensorFallback : flagged(copy.stale);
  }
  if (quality === "suspicious") return flagged(copy.unverified);
  if (input.vpdRowUntrusted || truth?.invalidFields.includes("vpd")) {
    return flagged(TENT_ENVIRONMENT_VPD_INVALID);
  }
  return null;
}
