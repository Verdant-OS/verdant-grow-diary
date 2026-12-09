/**
 * Timeline: a sensor reading that was saved with a Quick Log note.
 *
 * Both Quick Log save paths persist the redacted envelope from
 * `buildSensorSnapshotSavePayload` under `details.sensor`, with the metric
 * values nested under `metrics` and `humidity_pct` for humidity. The Timeline
 * chip view model reads top-level fields only, so those notes showed no
 * numbers. Its source classifier also (correctly) refuses to call a saved
 * `live` label live, so the same notes showed "Source: invalid".
 *
 * This module fixes the read side without touching either rule:
 *  - `projectSavedSensorEnvelope` lifts the nested metrics to the top-level
 *    keys the chip view model already reads. Existing top-level values win,
 *    nothing is invented, and the stored row is never rewritten.
 *  - `resolveTimelineReadingAtSave` labels such a reading "Reading at save":
 *    the sensor measured it when the note was saved. It is never shown as
 *    Live and never feeds a stage assessment (the badge's `canAssessStage`
 *    stays false), because it describes the tent at that moment, not now.
 *
 * Pure: no React, no I/O, no clock.
 */
import { classifyTimelineSensorSource } from "@/lib/timelineSensorSourceBadgeRules";

export const READING_AT_SAVE_LABEL = "Reading at save";
export const READING_AT_SAVE_DESCRIPTION =
  "Measured by the tent's sensor when this note was saved. It shows the tent at that time, not now.";

/** Nested envelope metric key -> top-level key the chip view model reads. */
const METRIC_PROJECTION: ReadonlyArray<readonly [string, string]> = [
  ["temp_f", "temp_f"],
  ["humidity_pct", "rh"],
  ["vpd_kpa", "vpd_kpa"],
  ["soil_moisture_pct", "soil_moisture_pct"],
  ["co2_ppm", "co2_ppm"],
];

/** Top-level keys that already count as a humidity value. */
const HUMIDITY_KEYS = ["rh", "humidity", "humidity_percent", "relative_humidity"] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function hasValue(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key) && obj[key] != null;
}

/** True for the save envelope shape: a `metrics` object and a parseable capture time. */
export function isSavedSensorEnvelope(sensor: unknown): sensor is Record<string, unknown> {
  if (!isPlainObject(sensor) || !isPlainObject(sensor.metrics)) return false;
  const capturedAt = sensor.captured_at;
  return (
    typeof capturedAt === "string" &&
    capturedAt.trim().length > 0 &&
    Number.isFinite(Date.parse(capturedAt))
  );
}

/**
 * Return the sensor object with nested envelope metrics lifted to top-level
 * keys. Anything that is not a save envelope is returned unchanged (same
 * reference), so every other persisted shape renders exactly as before.
 */
export function projectSavedSensorEnvelope<T extends Record<string, unknown> | undefined>(
  sensor: T,
): T {
  if (!sensor || !isSavedSensorEnvelope(sensor)) return sensor;
  const metrics = sensor.metrics as Record<string, unknown>;
  const next: Record<string, unknown> = { ...sensor };
  let changed = false;
  for (const [from, to] of METRIC_PROJECTION) {
    const value = metrics[from];
    if (!isFiniteNumber(value)) continue;
    if (to === "rh" && HUMIDITY_KEYS.some((key) => hasValue(sensor, key))) continue;
    if (hasValue(sensor, to)) continue;
    next[to] = value;
    changed = true;
  }
  return (changed ? next : sensor) as T;
}

export interface TimelineReadingAtSave {
  label: typeof READING_AT_SAVE_LABEL;
  description: typeof READING_AT_SAVE_DESCRIPTION;
}

/**
 * Decide whether a persisted reading is a device reading saved with the note.
 *
 * Applies only when the persisted-snapshot classifier fenced the reading
 * (`sourceKind === "invalid"`), the stored source label itself is the
 * canonical live label, and the row is a save envelope with a capture time.
 * Manual, CSV, demo, unknown and malformed sources keep their existing badge.
 */
export function resolveTimelineReadingAtSave(input: {
  sensor: Record<string, unknown> | null | undefined;
  rawSource: string | null | undefined;
  sourceKind: string;
}): TimelineReadingAtSave | null {
  if (input.sourceKind !== "invalid") return null;
  if (!isSavedSensorEnvelope(input.sensor)) return null;
  const direct = classifyTimelineSensorSource({
    rawSource: input.rawSource ?? null,
    fallback: "invalid",
    context: "direct",
  });
  if (direct.kind !== "live") return null;
  return { label: READING_AT_SAVE_LABEL, description: READING_AT_SAVE_DESCRIPTION };
}
