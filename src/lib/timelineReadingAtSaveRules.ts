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
 * The card, the evidence drawer and the diary summary export all use this
 * module, so one saved reading reads the same everywhere. (The source filter
 * still files these notes under Invalid; a "Reading at save" filter choice is
 * a follow-up.)
 *
 * Pure: no React, no I/O, no clock.
 */
import { classifyTimelineSensorSource } from "@/lib/timelineSensorSourceBadgeRules";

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
    // `rh_percent` is the one humidity alias the evidence drawer reads and the
    // chip view model does not. It has to block the nested copy, then be
    // lifted onto `rh` (below) or the card drops it.
    aliases: [
      "rh",
      "humidity",
      "humidity_percent",
      "relative_humidity",
      "relativeHumidity",
      "rh_percent",
    ],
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
    if (aliases.some((key) => hasValue(sensor, key))) {
      // A chip-read alias already wins, and stays on its own key. `rh_percent`
      // does not: lift that finite top-level value onto `rh` so the card and
      // the drawer show it instead of the nested humidity. Flat rows never
      // reach this loop.
      const chipReadsAnotherHumidityAlias = aliases.some(
        (key) => key !== "rh_percent" && hasValue(sensor, key),
      );
      if (to === "rh" && !chipReadsAnotherHumidityAlias && isFiniteNumber(sensor.rh_percent)) {
        next.rh = sensor.rh_percent;
        changed = true;
      }
      continue;
    }
    const value = metrics[from];
    if (!isFiniteNumber(value)) continue;
    next[to] = value;
    changed = true;
  }
  return (changed ? next : sensor) as T;
}

/**
 * Sensor input for the card's VPD stage hint. A save envelope's nested metrics
 * are lifted only when the envelope stores its own source; a source-less
 * envelope (which the evidence drawer and the diary export classify as
 * invalid) keeps its original shape, so its nested VPD gives no stage hint.
 * Anything that is not a save envelope is returned unchanged (same reference).
 */
export function resolveStageHintSensor<T extends Record<string, unknown> | undefined>(
  sensor: T,
): T {
  if (!sensor || !isSavedSensorEnvelope(sensor)) return sensor;
  const stored = sensor.source;
  if (typeof stored !== "string" || stored.trim().length === 0) return sensor;
  return projectSavedSensorEnvelope(sensor);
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

/**
 * The same decision as `resolveTimelineReadingAtSave`, for readers that do not
 * build the card's badge (evidence drawer, diary summary export). The stored
 * source goes through the same persisted-snapshot classifier, so the live
 * fence is unchanged: only an envelope whose stored source is exactly `live`
 * qualifies.
 */
export function resolvePersistedReadingAtSave(sensor: unknown): TimelineReadingAtSave | null {
  if (!isSavedSensorEnvelope(sensor)) return null;
  const rawSource = typeof sensor.source === "string" ? sensor.source : null;
  const sourceKind = classifyTimelineSensorSource({
    rawSource,
    fallback: "invalid",
    context: "persisted_snapshot",
  }).kind;
  return resolveTimelineReadingAtSave({ sensor, sourceKind });
}

/**
 * Source label for an exported line from a saved envelope that is not a
 * Reading at save and not manual or CSV (for example demo, stale, or a live
 * alias the persisted rule fences). The export has no source badge, so the
 * line names its source instead of passing as a plain reading. Null for
 * every other row, which keeps its existing export text.
 */
export function savedEnvelopeExportSourceLabel(sensor: unknown): string | null {
  if (!isSavedSensorEnvelope(sensor)) return null;
  const badge = classifyTimelineSensorSource({
    rawSource: typeof sensor.source === "string" ? sensor.source : null,
    fallback: "invalid",
    context: "persisted_snapshot",
  });
  if (badge.kind === "manual" || badge.kind === "csv") return null;
  if (resolveTimelineReadingAtSave({ sensor, sourceKind: badge.kind })) return null;
  return badge.label;
}

export const READING_AT_SAVE_NO_VALUES_MESSAGE = "No values were saved with this reading.";
export const READING_AT_SAVE_STALE_NOTE = "stale when saved";

export interface TimelineReadingAtSaveCaption {
  /** e.g. "Taken 12 min before this note", or null when the times cannot be read. */
  takenText: string | null;
  /** The envelope says the reading was already stale when it was attached. */
  staleAtSave: boolean;
  /** At least one plausible metric value was saved. */
  hasValues: boolean;
}

function parseTime(value: unknown): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

/**
 * Say when a saved reading was taken, relative to the note it was saved with.
 *
 * Uses only the stored capture time and the note's own time, so the text does
 * not depend on the device clock or time zone. A reading taken within a
 * minute of the note reads "Taken with this note".
 */
export function describeReadingAtSave(input: {
  sensor: Record<string, unknown> | null | undefined;
  noteAt: string | null | undefined;
}): TimelineReadingAtSaveCaption | null {
  const sensor = input.sensor;
  if (!isSavedSensorEnvelope(sensor)) return null;
  const metrics = sensor.metrics as Record<string, unknown>;
  // A value counts when it is under `metrics` or at a top-level alias the
  // card reads, so the caption never says "no values" beside a shown chip.
  const hasValues = METRIC_PROJECTION.some(
    ({ from, aliases }) =>
      isFiniteNumber(metrics[from]) || aliases.some((key) => isFiniteNumber(sensor[key])),
  );
  const freshness = typeof sensor.freshness === "string" ? sensor.freshness.toLowerCase() : "";
  const status = typeof sensor.status === "string" ? sensor.status.toLowerCase() : "";
  const staleAtSave = freshness === "stale" || status === "stale";

  const captured = parseTime(sensor.captured_at);
  const noteAt = parseTime(input.noteAt);
  let takenText: string | null = null;
  if (captured !== null && noteAt !== null) {
    const minutes = Math.round((noteAt - captured) / 60_000);
    if (minutes < -1) takenText = "Taken after this note";
    else if (minutes <= 1) takenText = "Taken with this note";
    else if (minutes < 120) takenText = `Taken ${minutes} min before this note`;
    else takenText = `Taken about ${Math.round(minutes / 60)} h before this note`;
  }
  return { takenText, staleAtSave, hasValues };
}

/** One line for the card and the drawer, e.g. "Taken 12 min before this note · stale when saved". */
export function formatReadingAtSaveCaption(
  caption: TimelineReadingAtSaveCaption | null | undefined,
): string | null {
  if (!caption) return null;
  const parts: string[] = [];
  if (caption.takenText) parts.push(caption.takenText);
  if (caption.staleAtSave) parts.push(READING_AT_SAVE_STALE_NOTE);
  if (!caption.hasValues) parts.push(READING_AT_SAVE_NO_VALUES_MESSAGE);
  return parts.length > 0 ? parts.join(" · ") : null;
}
