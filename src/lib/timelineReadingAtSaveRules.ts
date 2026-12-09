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
 *    it was attached when the note was saved and keeps its own capture time,
 *    which can be earlier than the save (#3233 attaches readings up to an
 *    hour old). It is never shown as Live and never feeds a stage assessment
 *    (the badge's `canAssessStage` stays false), because it describes the
 *    tent when the reading was taken, not now.
 *
 * Pure: no React, no I/O, no clock.
 */
export const READING_AT_SAVE_LABEL = "Reading at save";
export const READING_AT_SAVE_DESCRIPTION =
  "Attached when this note was saved. It shows the tent when the sensor took this reading, not now.";

/**
 * Nested envelope metric key -> top-level key to fill, plus every top-level
 * alias the chip view model reads for that metric. Any alias with a value
 * means the row already carries that metric, so nothing is projected for it.
 */
const METRIC_PROJECTION: ReadonlyArray<{
  from: string;
  to: string;
  aliases: readonly string[];
}> = [
  {
    from: "temp_f",
    to: "temp_f",
    aliases: [
      "temp_f",
      "temperature_f",
      "tempF",
      "temperatureF",
      "temp_c",
      "temperature_c",
      "tempC",
      "temperatureC",
      "temp",
      "temperature",
    ],
  },
  {
    from: "humidity_pct",
    to: "rh",
    aliases: ["rh", "humidity", "humidity_percent", "relative_humidity", "relativeHumidity"],
  },
  { from: "vpd_kpa", to: "vpd_kpa", aliases: ["vpd", "vpd_kpa", "vpdKpa"] },
  {
    from: "soil_moisture_pct",
    to: "soil_moisture_pct",
    aliases: [
      "soil",
      "soil_moisture",
      "soil_moisture_pct",
      "soilMoisture",
      "soil_water_content",
      "soilWaterContent",
      "swc",
    ],
  },
  { from: "co2_ppm", to: "co2_ppm", aliases: ["co2", "co2_ppm", "co2Ppm"] },
];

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
  for (const { from, to, aliases } of METRIC_PROJECTION) {
    const value = metrics[from];
    if (!isFiniteNumber(value)) continue;
    if (aliases.some((key) => hasValue(sensor, key))) continue;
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
 * (`sourceKind === "invalid"`), the envelope's own stored source is exactly
 * the canonical `live` label (not an alias the direct classifier would also
 * call live, and not a fallback from `details.source`), and the row is a save
 * envelope with a capture time. Every other source keeps its existing badge.
 */
export function resolveTimelineReadingAtSave(input: {
  sensor: Record<string, unknown> | null | undefined;
  sourceKind: string;
}): TimelineReadingAtSave | null {
  if (input.sourceKind !== "invalid") return null;
  if (!isSavedSensorEnvelope(input.sensor)) return null;
  const stored = input.sensor.source;
  if (typeof stored !== "string" || stored.trim().toLowerCase() !== "live") return null;
  return { label: READING_AT_SAVE_LABEL, description: READING_AT_SAVE_DESCRIPTION };
}
