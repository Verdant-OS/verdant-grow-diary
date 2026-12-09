/**
 * Quick Log V2: attach the tent's sensor reading to a new Note.
 *
 * The V2 sheet reads the tent's latest snapshot and hands the result to
 * `buildQuickLogV2SavePayload` through its `snapshotAttach` pass-through
 * (#3233). The decision is #3233's own `resolveQuickLogAttachWiring`, run
 * against the log's own time, so both Quick Log save paths agree:
 *  - a live, manual or CSV reading captured within 60 minutes before the log
 *    (or up to 5 minutes after) attaches as `details.sensor`;
 *  - a loaded reading outside that window writes #3233's marker,
 *    `details.sensor_context = { status: "no_recent_sensor_data", window_minutes: 60 }`;
 *  - nothing loaded, no tent, or a reading the grower typed on the sheet
 *    writes neither (the typed reading is the record, as
 *    `details.manual_sensor_snapshot`).
 *
 * This module never writes `details.sensor_context` in any other shape. The
 * Live label keeps the 15-minute canon; attaching never makes a reading Live.
 * The saved age, freshness and badge are recomputed at the moment of saving.
 *
 * Pure: no React, no Supabase. The caller passes the clock (`saveNow`).
 */
import type { LatestTentSensorSnapshotStatus } from "@/lib/sensor";
import type { SensorSnapshot as StrictSensorSnapshot } from "@/lib/latestSensorSnapshotRules";
import {
  REQUIRED_SNAPSHOT_METRICS,
  buildSensorSnapshotSavePayload,
  classifyFreshness,
  type SensorSnapshotStatus,
} from "@/lib/latestSensorSnapshotRules";
import { persistedSensorSourceLabel } from "@/lib/quickLogSnapshotStripAdapter";
import { resolveQuickLogAttachWiring } from "@/lib/quickLogSnapshotAttachWindowRules";
import type { BuildQuickLogV2PayloadInput } from "@/lib/quickLogV2SavePayload";

export type QuickLogV2SnapshotAttach = NonNullable<BuildQuickLogV2PayloadInput["snapshotAttach"]>;

export interface ResolveQuickLogV2SnapshotAttachInput {
  /** Server-trusted tent of the resolved Quick Log target, or null. */
  tentId: string | null;
  /** Loader state from `useLatestTentSensorSnapshot(tentId)`. */
  loaderStatus: LatestTentSensorSnapshotStatus;
  snapshot: StrictSensorSnapshot | null | undefined;
  /** True when the grower typed temperature, humidity, VPD or a structured reading. */
  growerTypedReading: boolean;
  /** The log's own time (`occurredAt`), which can be backdated. */
  logTime: string | Date;
  /**
   * The moment of saving. The saved age, freshness and Live badge are
   * recomputed at this instant, because the sheet may have sat open since the
   * snapshot was built. The attach window still uses `logTime`.
   */
  saveNow: Date;
}

function formatAge(ageMinutes: number | null): string {
  if (ageMinutes === null) return "unknown age";
  const m = Math.max(0, ageMinutes);
  if (m === 0) return "just now";
  if (m === 1) return "1 min ago";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h === 1 ? "1 hr ago" : `${h} hr ago`;
}

/** Same wording as `buildSensorSnapshot`'s badge; a test pins the two together. */
function badgeLabel(
  status: SensorSnapshotStatus,
  source: string | null,
  ageMinutes: number | null,
): string {
  switch (status) {
    case "fresh_live":
      return `Live • as of ${formatAge(ageMinutes)} • source: ${source ?? "live"}`;
    case "fresh_non_live":
      return `${source ?? "manual"} • as of ${formatAge(ageMinutes)}`;
    case "stale":
      return `Stale • as of ${formatAge(ageMinutes)} • source: ${source ?? "unknown"}`;
    case "invalid":
      return `Invalid • source: ${source ?? "unknown"}`;
    case "empty":
    default:
      return "No sensor data yet";
  }
}

/**
 * Recompute a snapshot's age, freshness, status, badge and usability as of
 * `now`, from its own captured_at, source and metric checks. Metric values
 * and ids are unchanged; an empty snapshot is returned as it is. The sheet's
 * snapshot is built when it last rendered, so this keeps a sheet left open
 * from saving an old age or Live badge. It matches `buildSensorSnapshot` on
 * the same rows at `now` (tested), and lives here so the edge-mirrored
 * snapshot rules stay unchanged.
 */
export function reageSensorSnapshotForSave(
  snapshot: StrictSensorSnapshot,
  now: Date,
): StrictSensorSnapshot {
  if (snapshot.status === "empty") return snapshot;
  const metrics = snapshot.metrics;
  const details = snapshot.metricDetails;
  const requiredPresent = REQUIRED_SNAPSHOT_METRICS.filter((k) => metrics[k] !== null);
  const requiredInvalid = requiredPresent.some((k) => details[k]?.valid === false);
  const freshness = classifyFreshness(snapshot.captured_at, now);

  let status: SensorSnapshotStatus;
  if (requiredPresent.length === 0) {
    status = freshness.freshness === "invalid" ? "invalid" : "empty";
  } else if (requiredInvalid || freshness.freshness === "invalid") {
    status = "invalid";
  } else if (freshness.freshness === "stale") {
    status = "stale";
  } else if (snapshot.source === "live") {
    status = "fresh_live";
  } else {
    status = "fresh_non_live";
  }

  const warnings = snapshot.warnings.filter((w) => !w.startsWith("captured_at: "));
  if (freshness.reason) warnings.push(`captured_at: ${freshness.reason}`);

  return {
    ...snapshot,
    age_minutes: freshness.ageMinutes,
    freshness: freshness.freshness,
    status,
    badge_label: badgeLabel(status, snapshot.source, freshness.ageMinutes),
    warnings,
    usable:
      status !== "invalid" && status !== "empty" && requiredPresent.length > 0 && !requiredInvalid,
  };
}

/**
 * Returns the `snapshotAttach` value for `buildQuickLogV2SavePayload`, or null
 * when the save should carry neither `details.sensor` nor the marker.
 */
export function resolveQuickLogV2SnapshotAttach(
  input: ResolveQuickLogV2SnapshotAttachInput,
): QuickLogV2SnapshotAttach | null {
  if (input.growerTypedReading) return null;
  const tentId = typeof input.tentId === "string" && input.tentId.length > 0 ? input.tentId : null;
  if (!tentId) return null;
  // Only a finished read can say what the tent had. Loading, idle or a failed
  // read is not "no recent data", so no marker is written for them.
  if (input.loaderStatus !== "ready") return null;
  if (!input.snapshot) return null;

  const atSave = reageSensorSnapshotForSave(input.snapshot, input.saveNow);
  const persisted: StrictSensorSnapshot = {
    ...atSave,
    // Same contract-valid source rewrite the legacy Quick Log uses.
    source: persistedSensorSourceLabel(atSave.source) as StrictSensorSnapshot["source"],
  };
  const wiring = resolveQuickLogAttachWiring(persisted, input.logTime, true);
  if (wiring.saveSensor && wiring.selection.kind === "attach") {
    const envelope = buildSensorSnapshotSavePayload(wiring.selection.snapshot);
    return envelope
      ? { kind: "attach", sensor: envelope as unknown as Record<string, unknown> }
      : null;
  }
  if (wiring.saveMarker && wiring.selection.kind === "none") {
    return { kind: "none", sensor_context: wiring.selection.sensor_context };
  }
  return null;
}
