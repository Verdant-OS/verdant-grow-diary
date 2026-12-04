/**
 * The VPD the Dashboard's Stage-aware VPD card shows, and whether it is stale.
 *
 * A stored VPD is shown only when its capture is at least as new as the
 * temperature and RH pair (`storedVpdSupersededByPair`, VER-535): a blank-VPD
 * manual reading newer than the stored VPD shows the VPD calculated from that
 * reading, never the older stored one.
 *
 * A stored VPD is shown dated by the snapshot, unless the temperature and RH
 * beside it are stuck or unrealistic: then it reads Invalid, as Tonight does,
 * because a stored 1.10 kPa next to RH 0% is not a reading to trust (Seat C on
 * #3135 at 974572b2, P2-1). A VPD calculated
 * from the snapshot's temperature and RH (`withCaptureDerivedVpd`, #3134) is
 * shown only under the fences Tonight applies to its own calculated VPD, so
 * the card never paints a green "in range" that Tonight withholds (Copilot on
 * #3135 at d98cc5f1):
 *
 * - no rejected climate row (temperature, RH or VPD, Tonight's
 *   `isClimateMetric`) from the pair's own capture, matched by capture identity
 *   including the device when both are known, else by instant, as Tonight's
 *   `captureHasRejectedSibling` does: a rejected CO2 row, or another device's
 *   rejected temperature at the same instant, leaves the pair alone (Seat C,
 *   P2-2);
 * - temperature and RH from one source (a live temperature and a manual RH at
 *   the same instant are two readings, not one capture);
 * - not two known, different devices; a metric a Quick Log reading supplies
 *   has no device, so a sensor device id the merge kept from the base snapshot
 *   never splits a manual pair (Seat C, P2-3, the #3134 case);
 * - freshness from the pair's own capture time, never the snapshot's newest
 *   timestamp, which a newer CO2-only reading can move;
 * - realistic inputs and result under the repo's sensor-truth rules: RH stuck
 *   at 0% or 100% (`isHumidityStuckExtreme`, the stuck guard Tonight applies
 *   too), or an unrealistic temperature, RH or calculated VPD
 *   (`classifyManualMetric`), shows as invalid with no VPD, and says which:
 *   stuck or unrealistic inputs, or a calculated VPD outside the realistic
 *   range (25°C at 95% RH is 0.16 kPa, a real clone-dome reading, not a stuck
 *   sensor). Missing is not invalid: no temperature or no RH is simply no VPD.
 *
 * Pure: no React, no I/O; the clock is a parameter.
 */
import {
  hasCalculatedVpd,
  withCaptureDerivedVpd,
  type AlertEvaluationSnapshot,
} from "@/lib/alertSnapshotDerivedVpdRules";
import type { QuickLogMergedSnapshot } from "@/lib/latestSnapshotQuickLogMerge";
import { CaptureFreshness } from "@/lib/captureFreshnessRules";
import { isSnapshotStale, type SensorSnapshot } from "@/lib/sensorSnapshot";
import type { SensorSnapshotCaptureEvidence } from "@/lib/sensorSnapshotCaptureEvidence";
import { captureRefsMatch, sensorCaptureRef } from "@/lib/sensorCaptureRefRules";
import { classifyManualMetric, isHumidityStuckExtreme } from "@/lib/sensorTruthRules";
import {
  snapshotMetricCapturedAt,
  storedVpdSupersededByPair,
} from "@/lib/snapshotVpdPrecedenceRules";
import { isClimateMetric, TONIGHT_FUTURE_SKEW_MS } from "@/lib/tonightTentHomeViewModel";
import { classifyCurrentStateSource } from "@/lib/sensorTruthCanon";
import { classifyLiveMembershipRoles } from "@/lib/sensorLiveMembership";
import { VPD_KPA_REALISTIC } from "@/constants/sensorTruthRanges";
import { vpdMetricChipStatus, type VpdClassificationResult } from "@/lib/vpdStageTargetRules";

/** The Stage card's line when the pair is invalid; data, so tests pin it. */
export const DASHBOARD_STAGE_VPD_INVALID_TEXT =
  "Invalid reading: temperature or humidity looks stuck or unrealistic, so no VPD is shown.";

/** The Stage card's line when the pair is realistic but its VPD is not. */
export const DASHBOARD_STAGE_VPD_OUT_OF_RANGE_TEXT =
  `Invalid reading: the calculated VPD is outside the ${VPD_KPA_REALISTIC.min}–` +
  `${VPD_KPA_REALISTIC.max.toFixed(1)} kPa range Verdant trusts, so it is not shown. ` +
  `Very humid air, such as a clone dome, can read below ${VPD_KPA_REALISTIC.min} kPa.`;

/** Why the Stage card withholds a VPD as invalid. */
export type DashboardStageVpdInvalidReason = "inputs" | "vpd_range";

/** The Stage card's invalid line for `reason`. */
export function dashboardStageVpdInvalidText(reason: DashboardStageVpdInvalidReason): string {
  return reason === "vpd_range"
    ? DASHBOARD_STAGE_VPD_OUT_OF_RANGE_TEXT
    : DASHBOARD_STAGE_VPD_INVALID_TEXT;
}

/** The Latest Environment panel's VPD tile labels; data, so tests pin them. */
export const DASHBOARD_LATEST_ENV_VPD_LABEL = {
  stored: "VPD",
  calculated: "VPD (calculated)",
} as const;

/**
 * The Latest Environment panel's VPD tile. It reads the VPD the alerts grade
 * (`withCaptureDerivedVpd`), so a blank-VPD reading newer than the stored VPD
 * shows its calculated VPD, labelled as calculated (VER-535).
 */
export function dashboardLatestEnvironmentVpd(snapshot: SensorSnapshot | null | undefined): {
  label: (typeof DASHBOARD_LATEST_ENV_VPD_LABEL)[keyof typeof DASHBOARD_LATEST_ENV_VPD_LABEL];
  kpa: number | null;
} {
  const shown = withCaptureDerivedVpd(snapshot ?? null);
  return {
    label: hasCalculatedVpd(shown)
      ? DASHBOARD_LATEST_ENV_VPD_LABEL.calculated
      : DASHBOARD_LATEST_ENV_VPD_LABEL.stored,
    kpa: shown?.vpd ?? null,
  };
}

/** The Stage card badge's tone: green, amber or muted. */
export type DashboardStageVpdTone = "ok" | "warn" | "muted";

/**
 * The Stage card badge's tone. Green only when the shared chip rule calls the
 * VPD ok, so a stale in-target VPD is never green (#3135 follow-up); it reads
 * amber, like an out-of-target one. No value or no stage stays muted.
 */
export function dashboardStageVpdTone(vpd: VpdClassificationResult): DashboardStageVpdTone {
  if (vpdMetricChipStatus(vpd) === "ok") return "ok";
  switch (vpd.classification) {
    case "in_target":
    case "below_target":
    case "above_target":
      return "warn";
    default:
      return "muted";
  }
}

type StageCardSnapshot = SensorSnapshot &
  SensorSnapshotCaptureEvidence &
  Pick<QuickLogMergedSnapshot, "manual_metric_refs">;

export interface DashboardStageCardVpd {
  value: number | null;
  stale: boolean;
  /** True when a VPD was withheld as invalid. */
  invalid?: true;
  /** Set with `invalid`: stuck or unrealistic inputs, or an out-of-range calculated VPD. */
  invalidReason?: DashboardStageVpdInvalidReason;
}

function invalidVpd(reason: DashboardStageVpdInvalidReason, stale: boolean): DashboardStageCardVpd {
  return { value: null, stale, invalid: true, invalidReason: reason };
}

export function dashboardStageCardVpd(
  snapshot: StageCardSnapshot | null | undefined,
  graded: AlertEvaluationSnapshot | null | undefined,
  nowMs: number,
): DashboardStageCardVpd {
  if (!snapshot) return { value: null, stale: false };
  const snapshotStale = isSnapshotStale(snapshot, nowMs);
  const inputsInvalid = presentPairInvalid(snapshot);
  if (
    typeof snapshot.vpd === "number" &&
    Number.isFinite(snapshot.vpd) &&
    !storedVpdSupersededByPair(snapshot)
  ) {
    if (inputsInvalid) return invalidVpd("inputs", snapshotStale);
    // A stored VPD passes the same fences as a calculated one: no capture
    // time (an inherited value after a Quick Log merge), a time past Tonight's
    // skew, or imported/unknown provenance shows no grade (Seat A on #3135 at
    // 7d2acec1, P2-1).
    const vpdAt = snapshotMetricCapturedAt(snapshot, "vpd");
    const vpdMs = vpdAt ? Date.parse(vpdAt) : Number.NaN;
    if (!Number.isFinite(vpdMs) || vpdMs > nowMs + TONIGHT_FUTURE_SKEW_MS) {
      return { value: null, stale: snapshotStale };
    }
    if (!isGradeablePairSource(metricSource(snapshot, "vpd"))) {
      return { value: null, stale: true };
    }
    const vpdDevice = snapshot.manual_metric_refs?.vpd
      ? null
      : (snapshot.metric_device_ids?.vpd ?? null);
    const vpdRef = sensorCaptureRef(vpdAt, metricSource(snapshot, "vpd"), vpdDevice);
    const rejected = (snapshot.rejected_quality_rows ?? []).some((row) => {
      if (!isClimateMetric(row.metric)) return false;
      const rowRef = sensorCaptureRef(row.captured_at, row.source, row.device_id);
      if (vpdRef && rowRef) return captureRefsMatch(vpdRef, rowRef);
      return Date.parse(row.captured_at) === vpdMs;
    });
    if (rejected) return { value: null, stale: snapshotStale };
    // Its own capture time decides freshness: a temperature-only Quick Log
    // advances the snapshot time but leaves a two-day-old stored VPD two days
    // old (Seat A on #3135 at cb6b4fe4).
    return {
      value: snapshot.vpd,
      stale: CaptureFreshness.stale(vpdAt, nowMs, metricSource(snapshot, "vpd")),
    };
  }
  if (!graded || !hasCalculatedVpd(graded) || typeof graded.vpd !== "number") {
    // The calculation refuses a pair it cannot use (25°C at 101% RH): a present
    // but unrealistic pair still reads Invalid, not missing (Copilot on #3135
    // at 41cf7f44).
    return inputsInvalid
      ? invalidVpd("inputs", snapshotStale)
      : { value: null, stale: snapshotStale };
  }
  const tempAt = snapshotMetricCapturedAt(snapshot, "temp");
  const rhAt = snapshotMetricCapturedAt(snapshot, "rh");
  const tempMs = tempAt ? Date.parse(tempAt) : Number.NaN;
  if (!Number.isFinite(tempMs) || !rhAt || Date.parse(rhAt) !== tempMs) {
    return { value: null, stale: snapshotStale };
  }
  // A pair dated past Tonight's skew (a phone clock a few minutes fast) is
  // not a reading yet: Tonight and /tents show it as Unknown, so the card
  // shows no VPD rather than a current grade (Seat C on #3135 at cbde028f).
  if (tempMs > nowMs + TONIGHT_FUTURE_SKEW_MS) {
    return { value: null, stale: snapshotStale };
  }
  const tempSource = metricSource(snapshot, "temp");
  const rhSource = metricSource(snapshot, "rh");
  if (tempSource === null || rhSource === null) {
    return { value: null, stale: snapshotStale };
  }
  if (sourceFamily(tempSource) !== sourceFamily(rhSource)) {
    return { value: null, stale: snapshotStale };
  }
  const tempDevice = metricDevice(snapshot, "temp");
  const rhDevice = metricDevice(snapshot, "rh");
  if (tempDevice && rhDevice && tempDevice !== rhDevice) {
    return { value: null, stale: snapshotStale };
  }
  const pairRef = sensorCaptureRef(tempAt, tempSource, tempDevice ?? rhDevice ?? null);
  const rejected = (snapshot.rejected_quality_rows ?? []).some((row) => {
    if (!isClimateMetric(row.metric)) return false;
    const rowRef = sensorCaptureRef(row.captured_at, row.source, row.device_id);
    if (pairRef && rowRef) return captureRefsMatch(pairRef, rowRef);
    return Date.parse(row.captured_at) === tempMs;
  });
  if (rejected) return { value: null, stale: snapshotStale };
  if (inputsInvalid) return invalidVpd("inputs", snapshotStale);
  if (!classifyManualMetric("vpd_kpa", graded.vpd).valid) {
    return invalidVpd("vpd_range", snapshotStale);
  }
  // Only a live, manual or diary pair can be graded. An imported CSV pair (or
  // demo, sim or unknown provenance) is history: the card shows no VPD rather
  // than a grade, even when a manual CO2 at the same instant makes the
  // snapshot's aggregate source `manual`. A stale flag alone would still paint
  // the in-target tone (Seat C on #3135 at cbde028f).
  if (!isGradeablePairSource(tempSource)) {
    return { value: null, stale: true };
  }
  return {
    value: graded.vpd,
    stale: CaptureFreshness.stale(tempAt, nowMs, tempSource),
  };
}

/** Provenance a calculated pair needs before the card grades it. */
const CURRENT_PAIR_SOURCE_KINDS: ReadonlySet<string> = new Set(["live", "manual", "diary"]);

/**
 * Live, manual or diary provenance, or a real ingest transport (ESPHome, Home
 * Assistant, a generic webhook) or trust-live alias (`sensor`, `realtime`)
 * that the canon classifier leaves as unknown. Those still use the strict
 * 15-minute window, so a fresh ESPHome pair grades and an old one reads stale
 * (Seat A on #3135 at 7d2acec1, P2-2).
 */
function isGradeablePairSource(source: string | null): boolean {
  if (source === null) return false;
  if (CURRENT_PAIR_SOURCE_KINDS.has(classifyCurrentStateSource(source))) return true;
  return classifyLiveMembershipRoles(source).some(
    (role) => role === "receiving_transport" || role === "trust_live_alias",
  );
}

/** Both inputs present, and one is stuck or unrealistic under the sensor-truth rules. */
function presentPairInvalid(snapshot: StageCardSnapshot): boolean {
  const { temp, rh } = snapshot;
  if (typeof temp !== "number" || !Number.isFinite(temp)) return false;
  if (typeof rh !== "number" || !Number.isFinite(rh)) return false;
  return (
    isHumidityStuckExtreme(rh) ||
    !classifyManualMetric("temperature_c", temp).valid ||
    !classifyManualMetric("humidity_pct", rh).valid
  );
}

type PairKey = "temp" | "rh" | "vpd";

/** The sensor device behind `key`; none for a metric a Quick Log reading supplies. */
function metricDevice(snapshot: StageCardSnapshot, key: "temp" | "rh"): string | null {
  if (snapshot.manual_metric_refs?.[key]) return null;
  return snapshot.metric_device_ids?.[key] ?? null;
}

function metricSource(snapshot: StageCardSnapshot, key: PairKey): string | null {
  if (snapshot.manual_metric_refs?.[key]) return "manual";
  const source = snapshot.metric_refs?.[key]?.source ?? snapshot.source;
  return typeof source === "string" && source ? source.toLowerCase() : null;
}

/**
 * The pair's provenance family, so `pi_bridge` and `live` compare as one
 * live capture, as Tonight reads them (Copilot on #3135). A source the canon
 * classifier leaves unknown (ESPHome, Home Assistant, a webhook) keeps its
 * own token: two unknown vendors are not one family, and `metricSource`
 * itself stays the raw source, which the gradeable-source check and the
 * capture refs need.
 */
function sourceFamily(source: string): string {
  const kind = classifyCurrentStateSource(source);
  return kind === "unknown" ? source : kind;
}
