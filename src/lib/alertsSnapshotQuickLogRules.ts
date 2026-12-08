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
 * evidence, as the Dashboard does; with no sensor evidence and no cached Quick
 * Log reading it reports the read as unavailable, never as "No snapshot
 * available", because the failed read may hold the only reading.
 *
 * Older manual readings (Codex on #3144): when the sensor read has evidence, a
 * Quick Log capture older than that evidence is left out of the Alerts merge.
 * It can only fill a metric the newer sensor read lacks, and doing so would
 * turn the whole current snapshot manual and ineligible, so an old Quick Log
 * value would silence alerts from current sensor readings. With no sensor
 * evidence every manual reading still merges, as on the Dashboard; the
 * persistence gate's live window keeps an old one from saving alerts.
 *
 * Tent attribution: the merge keeps the sensor snapshot's tent when a base
 * exists. When a winning manual reading comes from another tent, the result
 * mixes two tents' evidence, so its tent is cleared (null), the established
 * "spans tents" value, rather than naming the sensor's tent for the other
 * tent's reading. The winning tents are the readings the merge actually took
 * for each metric (`winningQuickLogTents`), never every reading that shares a
 * capture time: two tents saved at the same instant must not clear a tent
 * whose own reading won (Codex on #3144).
 *
 * Saved alerts (Cheek, 2026-12-02: a Quick Log reading may create saved
 * alerts, like a Sensors-page manual reading). The merge marks every manual
 * win `alert_persistence_eligible: false`. Here a snapshot whose every value
 * comes from ONE Quick Log reading (`withQuickLogAlertEligibility`) is made
 * eligible again and attributed to that reading's tent, even when it replaced
 * every value of a base from another tent. Two tents' or two saves' readings
 * that share a capture time never count as one. While the Quick Log read has
 * failed, its cached readings still show but never back a saved alert
 * (Copilot on #3144). Such a snapshot is a plain
 * manual reading with one capture time, so the persistence gate's usual
 * manual rules (source, quality, the live window) decide. A snapshot that
 * still mixes in older sensor or diary values, or manual values from
 * different saves, stays ineligible: its single `ts` would date the older
 * values as new, and a saved alert row asserts the problem is happening now.
 *
 * Pure: no React, no I/O; the clock is a parameter.
 */
import type { SensorReading, SensorReadingMetricKey } from "@/mock";
import {
  LatestSnapshotQuickLogMerge,
  type QuickLogMergedSnapshot,
} from "@/lib/latestSnapshotQuickLogMerge";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import { buildDiaryEntryEvidenceRefs } from "@/lib/diaryEntryEvidenceRefRules";
import {
  normalizeOriginatingTimelineEvents,
  type OriginatingTimelineEventRef,
} from "@/lib/originatingTimelineEventRules";

/** The one Quick Log row behind a snapshot whose every manual value came from it. */
export interface QuickLogAlertEvidenceRef {
  id: string;
  type: "grow_event" | "diary_entry";
  occurred_at: string;
}

/**
 * A snapshot that may carry the Quick Log row behind it
 * (`withQuickLogAlertEligibility`, #3144). Alerts saved from it link that row
 * in `originating_timeline_events`. Kept off the shared `SensorSnapshot`,
 * which the Edge `_shared` mirror copies byte for byte.
 */
export type QuickLogAlertSnapshot = SensorSnapshot & {
  quick_log_evidence_ref?: QuickLogAlertEvidenceRef;
};

/** The read-state shape `useLatestSensorSnapshot` returns. */
export type AlertsSnapshotReadState = {
  status: "idle" | "loading" | "ok" | "unavailable";
  snapshot: QuickLogAlertSnapshot;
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
  const noManuals = (manuals ?? []).length === 0;
  if (manualsFailed && noManuals && state.snapshot.source === "unavailable") {
    return { ...state, status: "unavailable", snapshot: EMPTY_SNAPSHOT };
  }
  const candidates = manualsNotOlderThanSensorEvidence(state.snapshot, manuals);
  const merged = LatestSnapshotQuickLogMerge.merge(state.snapshot, candidates, tentIds, nowMs);
  if (merged === state.snapshot) return state;
  // A failed Quick Log read may hold cached readings that were since
  // corrected or replaced: they still show, but never back a saved alert.
  if (!manualsFailed) {
    const eligible = withQuickLogAlertEligibility(merged, candidates, tentIds);
    if (eligible !== merged) return { ...state, snapshot: eligible };
  }
  // A snapshot holds one tent. Readings from two tents, or from a tent other
  // than the base snapshot's, leave it with none, so the header never grades
  // one tent's temperature against another tent's stage. That holds on an
  // empty base too: temperature from tent A and RH from tent B used to keep
  // tent B (Seat C on #3144 at a03cf000, P2-3).
  const winners = winningQuickLogTents(merged, candidates, tentIds);
  const baseTent =
    state.snapshot.source !== "unavailable" ? (state.snapshot.tent_id ?? null) : null;
  const spansTents = winners.size > 1;
  const otherTent = baseTent !== null && [...winners].some((tentId) => tentId !== baseTent);
  if (spansTents || otherTent) return { ...state, snapshot: { ...merged, tent_id: null } };
  return { ...state, snapshot: merged };
}

/**
 * The merged snapshot, made `alert_persistence_eligible` when every value in it
 * comes from ONE Quick Log reading (`singleQuickLogCapture`, then one winning
 * reading for every manual metric), and attributed to that reading's tent.
 * Anything carried over from the replaced base that does not describe that
 * reading is cleared: the base's diary evidence link and device id (Copilot
 * on #3144), so a saved alert never points at an older, unrelated entry. Any
 * other snapshot, including two tents' or two saves' readings that share a
 * capture time, is returned unchanged. Pure.
 */
export function withQuickLogAlertEligibility<T extends QuickLogMergedSnapshot>(
  snapshot: T,
  manuals: readonly SensorReading[] | null | undefined,
  tentIds: readonly string[],
): T & Pick<QuickLogAlertSnapshot, "quick_log_evidence_ref"> {
  if (!singleQuickLogCapture(snapshot)) return snapshot;
  const winners = winningQuickLogReadings(snapshot, manuals, tentIds);
  const keys = Object.keys(snapshot.manual_metric_refs ?? {});
  if (keys.length === 0 || winners.size !== keys.length) return snapshot;
  const readings = new Set(winners.values());
  if (readings.size !== 1) return snapshot;
  const [reading] = readings;
  // A saved alert links the exact Quick Log row (Seat C on #3144 at bed53c90),
  // so a reading without an explicit row id never backs one.
  const evidenceId = reading.evidenceRef?.id?.trim() ?? "";
  const capturedAt = reading.capturedAt || reading.ts;
  if (!evidenceId || !reading.evidenceRef || !capturedAt) return snapshot;
  const { diary_evidence_ref: _droppedDiaryRef, ...rest } = snapshot;
  return {
    ...rest,
    alert_persistence_eligible: true,
    tent_id: reading.tentId.trim(),
    device_id: null,
    quick_log_evidence_ref: {
      id: evidenceId,
      type: reading.evidenceRef.type,
      occurred_at: capturedAt,
    },
  } as T & Pick<QuickLogAlertSnapshot, "quick_log_evidence_ref">;
}

/**
 * The `originating_timeline_events` of an alert saved from a snapshot that one
 * Quick Log reading backs: that reading's row, labelled manual. A diary-backed
 * Quick Log reading links its `diary_entries` row as an Environment Check
 * does; a structured one links its `grow_events` row. `[]` for any other
 * snapshot: never inferred. Pure.
 */
export function quickLogAlertEvidenceRefs(
  snapshot: QuickLogAlertSnapshot | null | undefined,
): OriginatingTimelineEventRef[] {
  const ref = snapshot?.quick_log_evidence_ref;
  if (!ref) return [];
  if (ref.type === "diary_entry") {
    return buildDiaryEntryEvidenceRefs({ id: ref.id, entry_at: ref.occurred_at, source: "manual" });
  }
  return normalizeOriginatingTimelineEvents([
    { id: ref.id, type: "grow_event", occurred_at: ref.occurred_at, source: "manual" },
  ]);
}

/** Appended to the reason of an alert graded on a Quick Log reading. */
export const QUICK_LOG_ALERT_SOURCE_NOTE = "Source: Quick Log manual reading.";

/**
 * Alerts graded on a snapshot that one Quick Log reading backs, with the
 * reading's provenance in their reason, as the stored range is. Any other
 * snapshot's alerts are returned unchanged. Pure.
 */
export function withQuickLogAlertSourceNote<A extends { reason: string }>(
  alerts: readonly A[],
  snapshot: QuickLogAlertSnapshot | null | undefined,
): A[] {
  if (!snapshot?.quick_log_evidence_ref) return [...alerts];
  return alerts.map((alert) =>
    alert.reason.includes(QUICK_LOG_ALERT_SOURCE_NOTE)
      ? alert
      : { ...alert, reason: `${alert.reason} ${QUICK_LOG_ALERT_SOURCE_NOTE}`.trim() },
  );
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

/**
 * The manual readings the Alerts merge may use: all of them when the sensor
 * read has no evidence, otherwise only captures at or after the sensor
 * snapshot's capture time (see file header). Pure.
 */
export function manualsNotOlderThanSensorEvidence(
  base: SensorSnapshot,
  manuals: readonly SensorReading[] | null | undefined,
): readonly SensorReading[] {
  const list = manuals ?? [];
  if (base.source === "unavailable") return list;
  const baseMs = parseMs(base.ts);
  if (baseMs === null) return list;
  return list.filter((reading) => {
    const ms = parseMs(reading?.capturedAt || reading?.ts);
    return ms !== null && ms >= baseMs;
  });
}

/**
 * The manual reading the merge actually took for each manual metric: the first
 * in-scope manual reading, in list order, at that metric's capture time that
 * observed the metric. This is the reading `LatestSnapshotQuickLogMerge`
 * keeps on a tie. A metric with no such reading is left out. Pure.
 */
export function winningQuickLogReadings(
  merged: QuickLogMergedSnapshot,
  manuals: readonly SensorReading[] | null | undefined,
  tentIds: readonly string[],
): Map<string, SensorReading> {
  const scope = new Set(tentIds.map((id) => id.trim()).filter(Boolean));
  const winners = new Map<string, SensorReading>();
  for (const [key, ref] of Object.entries(merged.manual_metric_refs ?? {})) {
    const at = ref?.captured_at;
    if (!at) continue;
    const winner = (manuals ?? []).find((reading) => {
      if (!reading || reading.source !== "manual") return false;
      if ((reading.capturedAt || reading.ts) !== at) return false;
      const tentId = typeof reading.tentId === "string" ? reading.tentId.trim() : "";
      if (!scope.has(tentId)) return false;
      if (!Array.isArray(reading.observedMetrics)) return false;
      if (!reading.observedMetrics.includes(key as SensorReadingMetricKey)) return false;
      const value = (reading as unknown as Record<string, unknown>)[key];
      return typeof value === "number" && Number.isFinite(value);
    });
    if (winner) winners.set(key, winner);
  }
  return winners;
}

/** The tents of `winningQuickLogReadings`. Pure. */
export function winningQuickLogTents(
  merged: QuickLogMergedSnapshot,
  manuals: readonly SensorReading[] | null | undefined,
  tentIds: readonly string[],
): Set<string> {
  const tents = new Set<string>();
  for (const reading of winningQuickLogReadings(merged, manuals, tentIds).values()) {
    tents.add(reading.tentId.trim());
  }
  return tents;
}

/**
 * React Query's fetch state for the Quick Log manual read ("fetching",
 * "paused" or "idle"). Typed as a string because the manuals hook returns it
 * widened; any other value counts as idle.
 */
export type QuickLogManualsFetchStatus = string | null | undefined;

/**
 * The combined read's refresh flags: the sensor read's, plus the Quick Log
 * read's own refetch (Codex on #3144). After a Quick Log save both reads
 * refetch; until both finish the combined evidence is not confirmed, so the
 * alert writer waits instead of saving a breach from the older snapshot. Pure.
 */
export function withQuickLogReadFlags<S extends AlertsSnapshotReadState>(
  state: S,
  manualsFetchStatus: QuickLogManualsFetchStatus,
): S {
  const isFetching = Boolean(state.isFetching) || manualsFetchStatus === "fetching";
  const isPaused = Boolean(state.isPaused) || manualsFetchStatus === "paused";
  if (isFetching === Boolean(state.isFetching) && isPaused === Boolean(state.isPaused)) {
    return state;
  }
  return { ...state, isFetching, isPaused };
}

function parseMs(value: string | null | undefined): number | null {
  if (typeof value !== "string" || !value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}
