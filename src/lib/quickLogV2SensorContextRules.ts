/**
 * Quick Log V2: attach the tent's sensor reading to a new Note.
 *
 * The V2 sheet reads the tent's latest snapshot and hands the result to
 * `buildQuickLogV2SavePayload` through its `snapshotAttach` pass-through
 * (#3233). The decision is #3233's own `resolveQuickLogAttachWiring`, run
 * against the log's own time, so both Quick Log save paths agree:
 *  - a live, manual or CSV reading captured within 60 minutes before the log
 *    (or up to 5 minutes after) attaches as `details.sensor`;
 *  - a loaded reading older than that window writes #3233's marker,
 *    `details.sensor_context = { status: "no_recent_sensor_data", window_minutes: 60 }`.
 *    The loaded reading is the tent's latest, so nothing newer exists and the
 *    marker is true;
 *  - a loaded reading taken more than 5 minutes after the log's time (a
 *    backdated note) writes neither. Only the latest reading is loaded, so it
 *    cannot show whether the tent had a reading near the log's time;
 *  - nothing loaded, no tent, an unreadable log time, or a reading the grower
 *    typed on the sheet writes neither (the typed reading is the record, as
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
  OPTIONAL_SNAPSHOT_METRICS,
  REQUIRED_SNAPSHOT_METRICS,
  buildSensorSnapshot,
  buildSensorSnapshotSavePayload,
  type RawSensorRow,
  type SensorMetricKey,
} from "@/lib/latestSensorSnapshotRules";
import { persistedSensorSourceLabel } from "@/lib/quickLogSnapshotStripAdapter";
import {
  QUICK_LOG_SNAPSHOT_ATTACH_FUTURE_SKEW_MS,
  resolveQuickLogAttachWiring,
} from "@/lib/quickLogSnapshotAttachWindowRules";
import type { BuildQuickLogV2PayloadInput } from "@/lib/quickLogV2SavePayload";

const SNAPSHOT_METRIC_KEYS: readonly SensorMetricKey[] = [
  ...REQUIRED_SNAPSHOT_METRICS,
  ...OPTIONAL_SNAPSHOT_METRICS,
];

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

/**
 * Recompute a snapshot's age, freshness, status, badge and usability as of
 * `now`. The sheet's snapshot is built when it last rendered, so a sheet left
 * open would otherwise save an old age or a Live badge that no longer holds.
 *
 * The snapshot is rebuilt by `buildSensorSnapshot` itself, from one
 * long-format row per metric it already carries, all at its own captured_at
 * and source. Status, freshness, warnings and badge wording therefore come
 * from the one snapshot builder and cannot drift from it; nothing here
 * re-implements them, and the edge-mirrored snapshot rules stay unchanged.
 * Metric values, the snapshot id, tent and confidence carry over. An empty
 * snapshot, or one without a captured_at to age from, is returned as it is.
 */
export function reageSensorSnapshotForSave(
  snapshot: StrictSensorSnapshot,
  now: Date,
): StrictSensorSnapshot {
  if (snapshot.status === "empty") return snapshot;
  const capturedAt = snapshot.captured_at;
  if (typeof capturedAt !== "string" || capturedAt.length === 0) return snapshot;
  const rows: RawSensorRow[] = [];
  for (const key of SNAPSHOT_METRIC_KEYS) {
    const value = snapshot.metrics[key];
    if (value === null || value === undefined) continue;
    rows.push({
      id: snapshot.sensor_snapshot_id,
      tent_id: snapshot.tent_id,
      metric: key,
      value,
      source: snapshot.source,
      captured_at: capturedAt,
      ts: capturedAt,
      created_at: capturedAt,
    });
  }
  // No metric to rebuild from: nothing to re-age, so keep the snapshot.
  if (rows.length === 0) return snapshot;
  return buildSensorSnapshot(rows, {
    now,
    tentId: snapshot.tent_id,
    confidence: snapshot.confidence,
  });
}

function instantMs(value: string | Date | null): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value !== "string" || value.length === 0) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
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
  // A log time that cannot be read cannot be held against any reading.
  const logMs = instantMs(input.logTime);
  if (logMs === null) return null;

  const atSave = reageSensorSnapshotForSave(input.snapshot, input.saveNow);
  const persisted: StrictSensorSnapshot = {
    ...atSave,
    // Same contract-valid source rewrite the legacy Quick Log uses.
    source: persistedSensorSourceLabel(atSave.source) as StrictSensorSnapshot["source"],
  };
  // The loader holds only the tent's latest reading. When that reading was
  // taken more than 5 minutes after the log's time (a backdated note), it
  // cannot say what the tent had at the log's time: readings inside the
  // window may exist that this sheet never loaded. Write neither the reading
  // nor the no-recent marker, rather than a marker that may be false.
  const capturedMs = instantMs(persisted.captured_at);
  if (capturedMs !== null && capturedMs - logMs > QUICK_LOG_SNAPSHOT_ATTACH_FUTURE_SKEW_MS) {
    return null;
  }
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
