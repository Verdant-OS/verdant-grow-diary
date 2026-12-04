/**
 * Which VPD a snapshot shows: the stored one, or the one calculated from its
 * temperature and RH (VER-535).
 *
 * The Quick Log merge keeps each metric's newest value on its own, so a
 * blank-VPD manual reading of temperature and RH leaves an older stored VPD
 * beside the newer pair. A stored VPD is shown only when its capture is at
 * least as new as the pair's. When the pair is newer, the VPD is calculated
 * from the pair, as Tonight already does for raw rows (#2268).
 *
 * The Stage VPD card, the alert path, the Latest Environment panel and the
 * /tents VPD all read this one rule.
 *
 * Pure: no React, no I/O, no clock.
 */
import type { SensorSnapshot } from "@/lib/sensorSnapshot";

type CaptureRefs = Partial<Record<string, { captured_at?: string } | undefined>>;

/** The snapshot fields the capture time of one metric depends on. */
export type SnapshotMetricCaptureInput = Pick<SensorSnapshot, "ts" | "diary_evidence_ref"> & {
  metric_refs?: CaptureRefs;
  manual_metric_refs?: CaptureRefs;
};

export type SnapshotClimateKey = "temp" | "rh" | "vpd";

/**
 * When one metric of the snapshot was captured: its Quick Log manual ref, else
 * its sensor row ref. After a Quick Log merge, `ts` is the newest manual
 * reading, not the time of a metric the merge kept, so an inherited metric
 * uses the retained diary entry time, or none (Seat C on #3135 at 7d2acec1,
 * P2-1). Otherwise the snapshot `ts`.
 */
export function snapshotMetricCapturedAt(
  snapshot: SnapshotMetricCaptureInput,
  key: SnapshotClimateKey,
): string | null {
  const own =
    snapshot.manual_metric_refs?.[key]?.captured_at ?? snapshot.metric_refs?.[key]?.captured_at;
  if (own) return own;
  if (Object.keys(snapshot.manual_metric_refs ?? {}).length > 0) {
    return snapshot.diary_evidence_ref?.entry_at ?? null;
  }
  return snapshot.ts ?? null;
}

function capturedMs(snapshot: SnapshotMetricCaptureInput, key: SnapshotClimateKey): number {
  const at = snapshotMetricCapturedAt(snapshot, key);
  return at ? Date.parse(at) : Number.NaN;
}

/** The capture instant temperature and RH share, or NaN when they do not share one. */
export function snapshotPairCapturedMs(snapshot: SnapshotMetricCaptureInput): number {
  const tempMs = capturedMs(snapshot, "temp");
  return Number.isFinite(tempMs) && tempMs === capturedMs(snapshot, "rh") ? tempMs : Number.NaN;
}

/**
 * True when the snapshot's temperature and RH are one capture that is newer
 * than its stored VPD, or the stored VPD has no known capture time. Then the
 * stored VPD is not shown, and the VPD comes from the pair. False when there
 * is no finite pair: a stored VPD is then never replaced.
 */
export function storedVpdSupersededByPair(
  snapshot: SnapshotMetricCaptureInput & Pick<SensorSnapshot, "temp" | "rh">,
): boolean {
  if (typeof snapshot.temp !== "number" || !Number.isFinite(snapshot.temp)) return false;
  if (typeof snapshot.rh !== "number" || !Number.isFinite(snapshot.rh)) return false;
  const pairMs = snapshotPairCapturedMs(snapshot);
  if (!Number.isFinite(pairMs)) return false;
  const vpdMs = capturedMs(snapshot, "vpd");
  return !Number.isFinite(vpdMs) || pairMs > vpdMs;
}
