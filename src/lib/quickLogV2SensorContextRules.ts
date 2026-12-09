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
  buildSensorSnapshotSavePayload,
  reageSensorSnapshot,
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

  const atSave = reageSensorSnapshot(input.snapshot, input.saveNow);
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
