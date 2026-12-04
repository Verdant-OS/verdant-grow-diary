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
 * - No `metric_refs.vpd` is added: no `sensor_readings` row backs the value.
 * - Pure: no I/O, no React, no clock.
 */
import { calculateVpdKpa } from "@/lib/greenhouseClimateRules";
import type { SensorSnapshot } from "@/lib/sensorSnapshot";
import {
  snapshotPairCapturedMs,
  storedVpdSupersededByPair,
} from "@/lib/snapshotVpdPrecedenceRules";

export const CALCULATED_VPD_ORIGIN = "calculated_from_temp_rh" as const;

/** Appended to a VPD alert reason when the VPD was calculated, not measured. */
export const CALCULATED_VPD_ALERT_NOTE =
  "VPD calculated from the temperature and RH of the same reading; no measured VPD was logged.";

export type AlertEvaluationSnapshot = SensorSnapshot & {
  vpd_origin?: typeof CALCULATED_VPD_ORIGIN;
};

export function withCaptureDerivedVpd(
  snapshot: SensorSnapshot | null,
): AlertEvaluationSnapshot | null {
  if (!snapshot) return snapshot;
  const stored = typeof snapshot.vpd === "number" && Number.isFinite(snapshot.vpd);
  if (stored && !storedVpdSupersededByPair(snapshot)) return snapshot;
  const base = stored ? withoutStoredVpd(snapshot) : snapshot;
  if (!Number.isFinite(snapshotPairCapturedMs(base))) return base;
  const vpd = calculateVpdKpa({ tempC: base.temp, rhPercent: base.rh });
  if (vpd === null) return base;
  return { ...base, vpd, vpd_origin: CALCULATED_VPD_ORIGIN };
}

/** The snapshot with no VPD: an older stored VPD is not graded beside a newer pair. */
function withoutStoredVpd(snapshot: SensorSnapshot): SensorSnapshot {
  const { metric_refs, ...rest } = snapshot;
  const { vpd: _olderVpdRow, ...refs } = metric_refs ?? {};
  return { ...rest, vpd: null, ...(Object.keys(refs).length > 0 ? { metric_refs: refs } : {}) };
}

export function hasCalculatedVpd(snapshot: SensorSnapshot | null | undefined): boolean {
  return (
    (snapshot as AlertEvaluationSnapshot | null | undefined)?.vpd_origin === CALCULATED_VPD_ORIGIN
  );
}
