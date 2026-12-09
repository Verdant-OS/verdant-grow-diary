/**
 * Quick Log snapshot attach window.
 *
 * Attaching a sensor snapshot to a diary log uses the log's own time, not
 * the clock at render. A qualifying snapshot is the newest live, manual, or
 * csv row whose captured time is in [log_time - 60 min, log_time + 5 min].
 *
 * This window is for attaching only. The Live freshness label stays on the
 * 15-minute canon in sensorTruthCanon / sensorTiming. This module never
 * rewrites source, status, or badge_label, so a 40-minute-old live reading
 * can attach while remaining unlabeled as Live, and a manual reading never
 * becomes Live.
 *
 * Pure: no React, no Supabase, no fetch, no Date.now().
 */

export const QUICK_LOG_SNAPSHOT_ATTACH_LOOKBACK_MINUTES = 60;
export const QUICK_LOG_SNAPSHOT_ATTACH_FUTURE_SKEW_MINUTES = 5;
export const QUICK_LOG_SNAPSHOT_ATTACH_LOOKBACK_MS =
  QUICK_LOG_SNAPSHOT_ATTACH_LOOKBACK_MINUTES * 60 * 1000;
export const QUICK_LOG_SNAPSHOT_ATTACH_FUTURE_SKEW_MS =
  QUICK_LOG_SNAPSHOT_ATTACH_FUTURE_SKEW_MINUTES * 60 * 1000;

export const QUICK_LOG_NO_RECENT_SENSOR_CONTEXT = Object.freeze({
  status: "no_recent_sensor_data" as const,
  window_minutes: QUICK_LOG_SNAPSHOT_ATTACH_LOOKBACK_MINUTES,
});

/** In-window snapshot that is not a Live (15-minute) reading. */
export const QUICK_LOG_IN_WINDOW_ATTACH_COPY =
  "This sensor snapshot will attach to this log. It is not labelled Live.";

/** Loaded live, manual, or csv snapshot outside the attach window. */
export const QUICK_LOG_NO_RECENT_READING_COPY = "No recent sensor reading will be attached.";

export type QuickLogNoRecentSensorContext = typeof QUICK_LOG_NO_RECENT_SENSOR_CONTEXT;

const ATTACH_SOURCES = new Set(["live", "manual", "csv"]);

export interface QuickLogSnapshotAttachCandidate {
  source?: string | null;
  captured_at?: string | null;
  status?: string | null;
}

export type QuickLogSnapshotAttachSelection<T extends QuickLogSnapshotAttachCandidate> =
  | {
      kind: "attach";
      snapshot: T;
    }
  | {
      kind: "none";
      sensor_context: QuickLogNoRecentSensorContext;
    };

function parseInstantMs(value: unknown): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim().length > 0) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

export function normalizeQuickLogAttachSource(source: unknown): string {
  return typeof source === "string" ? source.trim().toLowerCase() : "";
}

/** Live, manual, and csv may attach. Demo, sim, unknown, and invalid never do. */
export function isQuickLogAttachSource(source: unknown): boolean {
  return ATTACH_SOURCES.has(normalizeQuickLogAttachSource(source));
}

/**
 * Inclusive window against the log's own time:
 * captured_at in [log_time - 60 min, log_time + 5 min].
 */
export function quickLogSnapshotCapturedAtInAttachWindow(
  capturedAt: unknown,
  logTime: Date | string | number,
): boolean {
  const capturedMs = parseInstantMs(capturedAt);
  const logMs = parseInstantMs(logTime);
  if (capturedMs === null || logMs === null) return false;
  const deltaMs = capturedMs - logMs;
  return (
    deltaMs >= -QUICK_LOG_SNAPSHOT_ATTACH_LOOKBACK_MS &&
    deltaMs <= QUICK_LOG_SNAPSHOT_ATTACH_FUTURE_SKEW_MS
  );
}

/**
 * Newest qualifying snapshot, passed through unchanged. When nothing
 * qualifies, the caller stores the no-recent marker and does not attach
 * `details.sensor`.
 */
export function selectQuickLogSnapshotForAttach<T extends QuickLogSnapshotAttachCandidate>(
  candidates: readonly T[] | null | undefined,
  logTime: Date | string | number,
): QuickLogSnapshotAttachSelection<T> {
  const list = Array.isArray(candidates) ? candidates : [];
  let best: { snapshot: T; capturedMs: number; index: number } | null = null;
  for (let index = 0; index < list.length; index += 1) {
    const snapshot = list[index];
    if (!snapshot || typeof snapshot !== "object") continue;
    if (!isQuickLogAttachSource(snapshot.source)) continue;
    if (snapshot.status === "invalid" || snapshot.status === "empty") continue;
    const capturedMs = parseInstantMs(snapshot.captured_at);
    if (capturedMs === null) continue;
    if (!quickLogSnapshotCapturedAtInAttachWindow(capturedMs, logTime)) continue;
    if (
      best === null ||
      capturedMs > best.capturedMs ||
      (capturedMs === best.capturedMs && index < best.index)
    ) {
      best = { snapshot, capturedMs, index };
    }
  }
  if (best === null) {
    return { kind: "none", sensor_context: QUICK_LOG_NO_RECENT_SENSOR_CONTEXT };
  }
  return { kind: "attach", snapshot: best.snapshot };
}

export interface QuickLogAttachWiring<T extends QuickLogSnapshotAttachCandidate> {
  /** Eligible for the attach toggle: in-window live, manual, or csv. */
  attachable: boolean;
  /** Toggle is on and the snapshot is eligible. The only path that writes details.sensor. */
  saveSensor: boolean;
  /**
   * A snapshot was loaded and it is not eligible. Toggle OFF on an eligible
   * snapshot does not write this marker.
   */
  saveMarker: boolean;
  selection: QuickLogSnapshotAttachSelection<T>;
}

function snapshotWasLoaded<T extends QuickLogSnapshotAttachCandidate>(
  snapshot: T | null | undefined,
): snapshot is T {
  return (
    snapshot != null &&
    snapshot.status !== "empty" &&
    typeof snapshot.captured_at === "string" &&
    snapshot.captured_at.length > 0
  );
}

/**
 * One decision for the toggle, the copy, and the save payload.
 * `toggleOn` is the grower's switch. An eligible snapshot with the switch
 * off saves neither details.sensor nor the no-recent marker.
 */
export function resolveQuickLogAttachWiring<T extends QuickLogSnapshotAttachCandidate>(
  snapshot: T | null | undefined,
  logTime: Date | string | number,
  toggleOn: boolean,
): QuickLogAttachWiring<T> {
  const loaded = snapshotWasLoaded(snapshot);
  const selection = selectQuickLogSnapshotForAttach(loaded ? [snapshot] : [], logTime);
  const attachable = selection.kind === "attach";
  return {
    attachable,
    saveSensor: attachable && toggleOn,
    saveMarker: loaded && !attachable,
    selection,
  };
}
