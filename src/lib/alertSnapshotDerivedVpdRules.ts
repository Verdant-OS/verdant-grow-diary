/**
 * Alert-evaluation VPD for a capture that logged temperature and RH but no VPD.
 *
 * A manual reading of temperature and RH stores no `vpd_kpa` row, so the
 * snapshot's `vpd` is null and both alert checks (default thresholds and
 * target comparison) skipped VPD, while the tent page already calculates and
 * grades it (issue #3124). This fills `vpd` for alert evaluation only, with
 * the same `calculateVpdKpa` the tent page uses, and marks it as calculated.
 *
 * - A stored VPD wins unless the pair is a newer capture
 *   (`storedVpdSupersededByPair`, VER-535). Then the stored VPD and its
 *   `metric_refs.vpd` link are dropped, so no alert grades or links the older
 *   row, and the VPD is calculated from the pair when it can be.
 * - Temperature and RH must come from one capture: the same instant on their
 *   per-metric refs (a Quick Log value merged over an older sensor value is
 *   not one capture), else the snapshot `ts`.
 * - The calculated VPD passes the Stage card's capture fences before alerts
 *   grade it: one source family, not two known devices, no rejected climate
 *   row from the pair's capture, realistic and unstuck inputs, and a VPD in
 *   the realistic range. A withheld value is kept only in
 *   `withheld_calculated_vpd`, so the Stage card can say why it shows none.
 * - No `metric_refs.vpd` is added: no `sensor_readings` row backs the value.
 * - Pure: no I/O, no React, no clock.
 */
import { calculateVpdKpa } from "@/lib/greenhouseClimateRules";
import type { QuickLogMergedSnapshot } from "@/lib/latestSnapshotQuickLogMerge";
import type { SensorSnapshot } from "@/lib/sensorSnapshot";
import type { SensorSnapshotCaptureEvidence } from "@/lib/sensorSnapshotCaptureEvidence";
import { captureRefsMatch, sensorCaptureRef } from "@/lib/sensorCaptureRefRules";
import { classifyCurrentStateSource } from "@/lib/sensorTruthCanon";
import { classifyManualMetric, isHumidityStuckExtreme } from "@/lib/sensorTruthRules";
import {
  snapshotMetricCapturedAt,
  snapshotPairCapturedMs,
  storedVpdSupersededByPair,
} from "@/lib/snapshotVpdPrecedenceRules";
import { isClimateMetric } from "@/lib/tonightTentHomeViewModel";

export const CALCULATED_VPD_ORIGIN = "calculated_from_temp_rh" as const;

/** Appended to a VPD alert reason when the VPD was calculated, not measured. */
export const CALCULATED_VPD_ALERT_NOTE =
  "VPD calculated from the temperature and RH of the same reading; no measured VPD was logged.";

export type AlertEvaluationSnapshot = SensorSnapshot & {
  vpd_origin?: typeof CALCULATED_VPD_ORIGIN;
  /** The pair's calculated VPD when the capture fences withheld it; never graded. */
  withheld_calculated_vpd?: number;
};

/** A snapshot with the per-metric capture evidence the pair fences read. */
export type PairSnapshot = SensorSnapshot &
  SensorSnapshotCaptureEvidence &
  Pick<QuickLogMergedSnapshot, "manual_metric_refs">;

export function withCaptureDerivedVpd(
  snapshot: PairSnapshot | null,
): AlertEvaluationSnapshot | null {
  if (!snapshot) return snapshot;
  const stored = typeof snapshot.vpd === "number" && Number.isFinite(snapshot.vpd);
  if (stored && !storedVpdSupersededByPair(snapshot)) return snapshot;
  const base = stored ? withoutStoredVpd(snapshot) : snapshot;
  if (!Number.isFinite(snapshotPairCapturedMs(base))) return base;
  const vpd = calculateVpdKpa({ tempC: base.temp, rhPercent: base.rh });
  if (vpd === null) return base;
  if (calculatedPairWithheld(base, vpd)) return { ...base, withheld_calculated_vpd: vpd };
  return { ...base, vpd, vpd_origin: CALCULATED_VPD_ORIGIN };
}

function calculatedPairWithheld(snapshot: PairSnapshot, vpd: number): boolean {
  const tempSource = pairMetricSource(snapshot, "temp");
  const rhSource = pairMetricSource(snapshot, "rh");
  if (tempSource === null || rhSource === null) return true;
  if (pairSourceFamily(tempSource) !== pairSourceFamily(rhSource)) return true;
  const tempDevice = pairMetricDevice(snapshot, "temp");
  const rhDevice = pairMetricDevice(snapshot, "rh");
  if (tempDevice && rhDevice && tempDevice !== rhDevice) return true;
  return (
    pairCaptureRejected(snapshot) ||
    pairInputsInvalid(snapshot) ||
    !classifyManualMetric("vpd_kpa", vpd).valid
  );
}

/** Both inputs present, and one is stuck or unrealistic under the sensor-truth rules. */
export function pairInputsInvalid(snapshot: PairSnapshot): boolean {
  const { temp, rh } = snapshot;
  if (typeof temp !== "number" || !Number.isFinite(temp)) return false;
  if (typeof rh !== "number" || !Number.isFinite(rh)) return false;
  return (
    isHumidityStuckExtreme(rh) ||
    !classifyManualMetric("temperature_c", temp).valid ||
    !classifyManualMetric("humidity_pct", rh).valid
  );
}

/**
 * A rejected climate row (temperature, RH or VPD) from the pair's own capture,
 * matched by capture identity including the device when both are known, else
 * by instant, as Tonight's `captureHasRejectedSibling` does.
 */
export function pairCaptureRejected(snapshot: PairSnapshot): boolean {
  const tempAt = snapshotMetricCapturedAt(snapshot, "temp");
  const tempMs = tempAt ? Date.parse(tempAt) : Number.NaN;
  const device = pairMetricDevice(snapshot, "temp") ?? pairMetricDevice(snapshot, "rh");
  const pairRef = sensorCaptureRef(tempAt, pairMetricSource(snapshot, "temp"), device);
  return (snapshot.rejected_quality_rows ?? []).some((row) => {
    if (!isClimateMetric(row.metric)) return false;
    const rowRef = sensorCaptureRef(row.captured_at, row.source, row.device_id);
    if (pairRef && rowRef) return captureRefsMatch(pairRef, rowRef);
    return Date.parse(row.captured_at) === tempMs;
  });
}

/** The sensor device behind `key`; none for a metric a Quick Log reading supplies. */
export function pairMetricDevice(snapshot: PairSnapshot, key: "temp" | "rh"): string | null {
  if (snapshot.manual_metric_refs?.[key]) return null;
  return snapshot.metric_device_ids?.[key] ?? null;
}

export function pairMetricSource(
  snapshot: PairSnapshot,
  key: "temp" | "rh" | "vpd",
): string | null {
  if (snapshot.manual_metric_refs?.[key]) return "manual";
  const source = snapshot.metric_refs?.[key]?.source ?? snapshot.source;
  return typeof source === "string" && source ? source.toLowerCase() : null;
}

/**
 * The pair's provenance family, so `pi_bridge` and `live` compare as one
 * live capture, as Tonight reads them (Copilot on #3135). A source the canon
 * classifier leaves unknown (ESPHome, Home Assistant, a webhook) keeps its
 * own token: two unknown vendors are not one family, and `pairMetricSource`
 * itself stays the raw source, which the gradeable-source check and the
 * capture refs need.
 */
export function pairSourceFamily(source: string): string {
  const kind = classifyCurrentStateSource(source);
  return kind === "unknown" ? source : kind;
}

/** The snapshot with no VPD: an older stored VPD is not graded beside a newer pair. */
function withoutStoredVpd(snapshot: PairSnapshot): PairSnapshot {
  const { metric_refs, ...rest } = snapshot;
  const { vpd: _olderVpdRow, ...refs } = metric_refs ?? {};
  return { ...rest, vpd: null, ...(Object.keys(refs).length > 0 ? { metric_refs: refs } : {}) };
}

export function hasCalculatedVpd(snapshot: SensorSnapshot | null | undefined): boolean {
  return (
    (snapshot as AlertEvaluationSnapshot | null | undefined)?.vpd_origin === CALCULATED_VPD_ORIGIN
  );
}
