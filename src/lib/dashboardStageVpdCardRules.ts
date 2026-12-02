/**
 * The VPD the Dashboard's Stage-aware VPD card shows, and whether it is stale.
 *
 * A stored VPD is shown as before, dated by the snapshot. A VPD calculated
 * from the snapshot's temperature and RH (`withCaptureDerivedVpd`, #3134) is
 * shown only under the fences Tonight applies to its own calculated VPD, so
 * the card never paints a green "in range" that Tonight withholds (Copilot on
 * #3135 at d98cc5f1):
 *
 * - no rejected row (for example an invalid `vpd_kpa`) from the pair's capture;
 * - temperature and RH from one source (a live temperature and a manual RH at
 *   the same instant are two readings, not one capture);
 * - not two known, different devices;
 * - freshness from the pair's own capture time, never the snapshot's newest
 *   timestamp, which a newer CO2-only reading can move;
 * - realistic inputs and result under the repo's sensor-truth rules: RH stuck
 *   at 0% or 100% (`isHumidityStuckExtreme`, the stuck guard Tonight applies
 *   too), or an unrealistic temperature, RH or calculated VPD
 *   (`classifyManualMetric`), shows as invalid with no VPD. Missing is not
 *   invalid: no temperature or no RH is simply no VPD.
 *
 * Pure: no React, no I/O; the clock is a parameter.
 */
import { hasCalculatedVpd, type AlertEvaluationSnapshot } from "@/lib/alertSnapshotDerivedVpdRules";
import type { QuickLogMergedSnapshot } from "@/lib/latestSnapshotQuickLogMerge";
import { isCurrentStateStale, isSnapshotStale, type SensorSnapshot } from "@/lib/sensorSnapshot";
import type { SensorSnapshotCaptureEvidence } from "@/lib/sensorSnapshotCaptureEvidence";
import { classifyManualMetric, isHumidityStuckExtreme } from "@/lib/sensorTruthRules";

/** The Stage card's line when the pair is invalid; data, so tests pin it. */
export const DASHBOARD_STAGE_VPD_INVALID_TEXT =
  "Invalid reading: temperature or humidity looks stuck or unrealistic, so no VPD is shown.";

type StageCardSnapshot = SensorSnapshot &
  SensorSnapshotCaptureEvidence &
  Pick<QuickLogMergedSnapshot, "manual_metric_refs">;

export interface DashboardStageCardVpd {
  value: number | null;
  stale: boolean;
  /** True when a calculated VPD was withheld because its inputs are invalid. */
  invalid?: true;
}

export function dashboardStageCardVpd(
  snapshot: StageCardSnapshot | null | undefined,
  graded: AlertEvaluationSnapshot | null | undefined,
  nowMs: number,
): DashboardStageCardVpd {
  if (!snapshot) return { value: null, stale: false };
  const snapshotStale = isSnapshotStale(snapshot, nowMs);
  if (typeof snapshot.vpd === "number" && Number.isFinite(snapshot.vpd)) {
    return { value: snapshot.vpd, stale: snapshotStale };
  }
  if (!graded || !hasCalculatedVpd(graded) || typeof graded.vpd !== "number") {
    return { value: null, stale: snapshotStale };
  }
  const tempAt = metricCapturedAt(snapshot, "temp");
  const rhAt = metricCapturedAt(snapshot, "rh");
  const tempMs = tempAt ? Date.parse(tempAt) : Number.NaN;
  if (!Number.isFinite(tempMs) || !rhAt || Date.parse(rhAt) !== tempMs) {
    return { value: null, stale: snapshotStale };
  }
  const tempSource = metricSource(snapshot, "temp");
  if (tempSource === null || tempSource !== metricSource(snapshot, "rh")) {
    return { value: null, stale: snapshotStale };
  }
  const tempDevice = snapshot.metric_device_ids?.temp;
  const rhDevice = snapshot.metric_device_ids?.rh;
  if (tempDevice && rhDevice && tempDevice !== rhDevice) {
    return { value: null, stale: snapshotStale };
  }
  const rejected = (snapshot.rejected_quality_rows ?? []).some(
    (row) => Date.parse(row.captured_at) === tempMs,
  );
  if (rejected) return { value: null, stale: snapshotStale };
  if (
    isHumidityStuckExtreme(snapshot.rh) ||
    !classifyManualMetric("temperature_c", snapshot.temp).valid ||
    !classifyManualMetric("humidity_pct", snapshot.rh).valid ||
    !classifyManualMetric("vpd_kpa", graded.vpd).valid
  ) {
    return { value: null, stale: snapshotStale, invalid: true };
  }
  return {
    value: graded.vpd,
    stale: isCurrentStateStale(tempAt, { now: nowMs, source: tempSource }),
  };
}

function metricCapturedAt(snapshot: StageCardSnapshot, key: "temp" | "rh"): string | null {
  return (
    snapshot.manual_metric_refs?.[key]?.captured_at ??
    snapshot.metric_refs?.[key]?.captured_at ??
    snapshot.ts ??
    null
  );
}

function metricSource(snapshot: StageCardSnapshot, key: "temp" | "rh"): string | null {
  if (snapshot.manual_metric_refs?.[key]) return "manual";
  const source = snapshot.metric_refs?.[key]?.source ?? snapshot.source;
  return typeof source === "string" && source ? source.toLowerCase() : null;
}
