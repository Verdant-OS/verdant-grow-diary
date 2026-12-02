/**
 * The Alerts page's latest-snapshot read, joined with Quick Log manuals the
 * same way the Dashboard joins them (#2821).
 *
 * A Quick Log whole-tent snapshot lives on `grow_events` and
 * `environment_events`, so `useLatestSensorSnapshot` cannot see it. The
 * Dashboard merges the manuals into its snapshot; the Alerts page did not, and
 * said "No snapshot available" two minutes after a fresh Quick Log reading
 * that the Dashboard and the tent page both showed (QA round 1, 2026-12-02).
 *
 * Only a completed read (`status: "ok"`) is merged, exactly as the Dashboard
 * does: a loading, idle or failed read stays as it is, so a pending sensor
 * read is never presented as "only a manual reading exists".
 *
 * Provenance is the merge's own: a winning manual metric makes the snapshot
 * `source: "manual"` with `alert_persistence_eligible: false`, so a Quick Log
 * value still never creates a saved alert (the persistence gate's
 * `provenance_ineligible` contract is unchanged).
 *
 * Pure: no React, no I/O; the clock is a parameter.
 */
import type { SensorReading } from "@/mock";
import { LatestSnapshotQuickLogMerge } from "@/lib/latestSnapshotQuickLogMerge";
import type { SensorSnapshot } from "@/lib/sensorSnapshot";

/** The read-state shape `useLatestSensorSnapshot` returns. */
export type AlertsSnapshotReadState = {
  status: "idle" | "loading" | "ok" | "unavailable";
  snapshot: SensorSnapshot;
  isFetching?: boolean;
  isPaused?: boolean;
};

export function mergeAlertsSnapshotWithQuickLogManuals<S extends AlertsSnapshotReadState>(
  state: S,
  manuals: readonly SensorReading[] | null | undefined,
  tentIds: readonly string[],
  nowMs: number,
): S {
  if (state.status !== "ok") return state;
  const snapshot = LatestSnapshotQuickLogMerge.merge(state.snapshot, manuals, tentIds, nowMs);
  return snapshot === state.snapshot ? state : { ...state, snapshot };
}
