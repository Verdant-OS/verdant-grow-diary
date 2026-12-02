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
 * is about to replace. A failed Quick Log read keeps a sensor read that has
 * evidence, as the Dashboard does; with no sensor evidence it reports the read
 * as unavailable, never as "No snapshot available", because the failed read
 * may hold the only reading.
 *
 * Tent attribution: the merge keeps the sensor snapshot's tent when a base
 * exists. When a winning manual reading comes from another tent, the result
 * mixes two tents' evidence, so its tent is cleared (null), the established
 * "spans tents" value, rather than naming the sensor's tent for the other
 * tent's reading.
 *
 * Saved alerts (Cheek, 2026-12-02: a Quick Log reading may create saved
 * alerts, like a Sensors-page manual reading). The merge marks every manual
 * win `alert_persistence_eligible: false`. Here a snapshot whose every value
 * comes from ONE Quick Log capture is made eligible again: it is a plain
 * manual reading with one capture time, so the persistence gate's usual
 * manual rules (source, quality, the live window) decide. A snapshot that
 * still mixes in older sensor or diary values, or manual values from
 * different saves, stays ineligible: its single `ts` would date the older
 * values as new, and a saved alert row asserts the problem is happening now.
 *
 * Pure: no React, no I/O; the clock is a parameter.
 */
import type { SensorReading } from "@/mock";
import {
  LatestSnapshotQuickLogMerge,
  type QuickLogMergedSnapshot,
} from "@/lib/latestSnapshotQuickLogMerge";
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
  manualsFailed = false,
): S {
  if (state.status !== "ok") return state;
  if (manualsPending) return { ...state, status: "loading", snapshot: EMPTY_SNAPSHOT };
  if (manualsFailed && state.snapshot.source === "unavailable") {
    return { ...state, status: "unavailable", snapshot: EMPTY_SNAPSHOT };
  }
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
  if (singleQuickLogCapture(merged)) {
    return { ...state, snapshot: { ...merged, alert_persistence_eligible: true } };
  }
  return { ...state, snapshot: merged };
}

/** Every value metric a snapshot can carry, manual-mergeable or not. */
const VALUE_METRICS = ["temp", "rh", "vpd", "co2", "soil", "ppfd", "soil_ec", "soil_temp"] as const;

/**
 * True when every non-null value of the merged snapshot is a Quick Log manual
 * value and all of them share one capture time, with no sensor row backing
 * any metric. Pure.
 */
export function singleQuickLogCapture(snapshot: QuickLogMergedSnapshot): boolean {
  const manualRefs = snapshot.manual_metric_refs ?? {};
  const captures = new Set<string | undefined>(
    Object.values(manualRefs).map((ref) => ref?.captured_at),
  );
  if (captures.size !== 1 || captures.has(undefined)) return false;
  if (snapshot.metric_refs && Object.keys(snapshot.metric_refs).length > 0) return false;
  return VALUE_METRICS.every((key) => {
    const value = snapshot[key];
    if (value === null || value === undefined) return true;
    return (manualRefs as Record<string, unknown>)[key] !== undefined;
  });
}
