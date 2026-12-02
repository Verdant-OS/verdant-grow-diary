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
 * While the Quick Log read is still on its first load, a completed sensor read
 * is reported as loading too: the page waits for both reads instead of saying
 * "No snapshot available" or judging an older reading that a newer manual one
 * is about to replace. A failed Quick Log read keeps the sensor read, as the
 * Dashboard does.
 *
 * Tent attribution: the merge keeps the sensor snapshot's tent when a base
 * exists. When a winning manual reading comes from another tent, the result
 * mixes two tents' evidence, so its tent is cleared (null), the established
 * "spans tents" value, rather than naming the sensor's tent for the other
 * tent's reading.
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
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";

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
  manualsPending = false,
): S {
  if (state.status !== "ok") return state;
  if (manualsPending) return { ...state, status: "loading", snapshot: EMPTY_SNAPSHOT };
  const merged = LatestSnapshotQuickLogMerge.merge(state.snapshot, manuals, tentIds, nowMs);
  if (merged === state.snapshot) return state;
  const baseTent = state.snapshot.tent_id ?? null;
  if (baseTent !== null && state.snapshot.source !== "unavailable") {
    const winningAt = new Set(
      Object.values(merged.manual_metric_refs ?? {}).map((ref) => ref?.captured_at),
    );
    const scope = new Set(tentIds);
    const otherTent = (manuals ?? []).some(
      (reading) =>
        winningAt.has(reading.capturedAt || reading.ts) &&
        scope.has(reading.tentId) &&
        reading.tentId !== baseTent,
    );
    if (otherTent) return { ...state, snapshot: { ...merged, tent_id: null } };
  }
  return { ...state, snapshot: merged };
}
