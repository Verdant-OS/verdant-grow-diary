/**
 * Quick Log V2: automatic sensor context for a saved note.
 *
 * Decides, at save time, whether the tent's latest reading may travel with
 * the log as `details.sensor`, and always records why in
 * `details.sensor_context`, so a log saved without a reading says so instead
 * of leaving a blank the Timeline could read as "fine".
 *
 * It reuses the same trust path as the legacy Quick Log attach
 * (`buildQuickLogStripFromTentState` -> `trustBadge.attachable` ->
 * `buildSensorSnapshotSavePayload`), so the two save paths cannot disagree
 * about which readings are safe to persist. Freshness stays the canonical
 * live window from `latestSensorSnapshotRules` (15 minutes); this module
 * never widens it.
 *
 * Safety rules:
 *  - Never invents a reading. Missing metrics stay null inside the envelope.
 *  - A reading the strip calls stale, invalid, demo or not attachable is
 *    never attached; the context records `none` with the reason.
 *  - When the grower typed a reading on the sheet, the typed reading is the
 *    record (`details.manual_sensor_snapshot`); no device reading is added
 *    next to it, so one log never carries two competing sources.
 *  - Pure: no React, no Supabase, no clock unless `now` is omitted.
 */
import type { LatestTentSensorSnapshotStatus } from "@/lib/sensor";
import type { SensorSnapshot as StrictSensorSnapshot } from "@/lib/latestSensorSnapshotRules";
import { buildSensorSnapshotSavePayload, classifyFreshness } from "@/lib/latestSensorSnapshotRules";
import {
  buildQuickLogStripFromTentState,
  persistedSensorSourceLabel,
} from "@/lib/quickLogSnapshotStripAdapter";
import type { TemperatureUnitPreference } from "@/lib/temperatureUnitPreference";

export const QUICK_LOG_SENSOR_CONTEXT_VERSION = 1 as const;

export type QuickLogSensorContextNoneReason =
  /** The log has no tent, so there is no tent reading to look for. */
  | "no_tent"
  /** The tent read had not finished (or failed) when the grower saved. */
  | "not_loaded"
  /** The tent has no reading at all. */
  | "no_data"
  /** The newest reading is older than the live window. */
  | "stale"
  /** The newest reading failed validation or came from an untrusted source. */
  | "invalid"
  /** The strip shows the reading but its trust badge does not allow attaching it. */
  | "not_attachable";

export type QuickLogSensorContext =
  | {
      version: typeof QUICK_LOG_SENSOR_CONTEXT_VERSION;
      status: "attached";
      source: string | null;
      captured_at: string | null;
      checked_at: string;
    }
  | {
      version: typeof QUICK_LOG_SENSOR_CONTEXT_VERSION;
      status: "manual";
      checked_at: string;
    }
  | {
      version: typeof QUICK_LOG_SENSOR_CONTEXT_VERSION;
      status: "none";
      reason: QuickLogSensorContextNoneReason;
      checked_at: string;
    };

export type QuickLogSensorAttachEnvelope = NonNullable<
  ReturnType<typeof buildSensorSnapshotSavePayload>
>;

export interface ResolveQuickLogV2SensorContextInput {
  /** Server-trusted tent of the resolved Quick Log target, or null. */
  tentId: string | null;
  /** Loader state from `useLatestTentSensorSnapshot(tentId)`. */
  loaderStatus: LatestTentSensorSnapshotStatus;
  snapshot: StrictSensorSnapshot;
  /** True when the grower typed temperature, humidity, VPD or a structured reading. */
  growerTypedReading: boolean;
  temperatureUnit: TemperatureUnitPreference;
  now?: Date;
}

export interface QuickLogV2SensorContextResult {
  /** Redacted envelope for `details.sensor`, or null when nothing may be attached. */
  sensor: QuickLogSensorAttachEnvelope | null;
  /** Always present: what happened and why, for `details.sensor_context`. */
  context: QuickLogSensorContext;
}

export function resolveQuickLogV2SensorContext(
  input: ResolveQuickLogV2SensorContextInput,
): QuickLogV2SensorContextResult {
  const now = input.now ?? new Date();
  const checked_at = now.toISOString();
  const none = (reason: QuickLogSensorContextNoneReason): QuickLogV2SensorContextResult => ({
    sensor: null,
    context: { version: QUICK_LOG_SENSOR_CONTEXT_VERSION, status: "none", reason, checked_at },
  });

  if (input.growerTypedReading) {
    return {
      sensor: null,
      context: { version: QUICK_LOG_SENSOR_CONTEXT_VERSION, status: "manual", checked_at },
    };
  }

  const tentId = typeof input.tentId === "string" && input.tentId.length > 0 ? input.tentId : null;
  if (!tentId) return none("no_tent");

  if (
    input.loaderStatus === "idle" ||
    input.loaderStatus === "loading" ||
    input.loaderStatus === "error"
  ) {
    return none("not_loaded");
  }

  const strip = buildQuickLogStripFromTentState({
    status: input.loaderStatus,
    snapshot: input.snapshot,
    hasTent: true,
    tentId,
    attached: true,
    now,
    temperatureUnit: input.temperatureUnit,
  });

  if (strip.status === "no_data") return none("no_data");
  if (strip.status === "stale") return none("stale");
  if (strip.status !== "usable") return none("invalid");
  if (!strip.trustBadge.attachable) return none("not_attachable");

  // The loader graded freshness when it fetched; the sheet can stay open long
  // after that. Grade it again at the moment of save so a reading that aged
  // past the live window while the sheet was open is never stamped as current.
  const atSave = classifyFreshness(input.snapshot.captured_at, now);
  if (atSave.freshness === "stale") return none("stale");
  if (atSave.freshness !== "fresh") return none("invalid");

  const envelope = buildSensorSnapshotSavePayload({
    ...input.snapshot,
    // Same contract-valid source rewrite the legacy Quick Log uses for
    // manual/CSV aliases (Codex P1 + Copilot on #1170).
    source: persistedSensorSourceLabel(input.snapshot.source) as StrictSensorSnapshot["source"],
  });
  if (!envelope) return none("invalid");
  // Age as of the save, not as of the earlier fetch.
  const sensor: QuickLogSensorAttachEnvelope = { ...envelope, age_minutes: atSave.ageMinutes };

  return {
    sensor,
    context: {
      version: QUICK_LOG_SENSOR_CONTEXT_VERSION,
      status: "attached",
      source: sensor.source,
      captured_at: sensor.captured_at,
      checked_at,
    },
  };
}

/**
 * Merge the sensor context into caller-supplied details without touching any
 * other key. Returns a new object; `details` is never mutated.
 */
export function withQuickLogV2SensorContext(
  details: Record<string, unknown> | null | undefined,
  result: QuickLogV2SensorContextResult,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...(details ?? {}) };
  if (result.sensor) next.sensor = result.sensor;
  next.sensor_context = result.context;
  return next;
}
