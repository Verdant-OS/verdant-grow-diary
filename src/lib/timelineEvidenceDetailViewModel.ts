/**
 * timelineEvidenceDetailViewModel — pure presenter model for the
 * Timeline Evidence Detail Drawer.
 *
 * Strictly read-only. Deterministic. Null-safe. No DOM, no React, no
 * fetch, no DB, no AI, no Action Queue / alert / device / sensor work.
 *
 * Only a tiny allow-list of safe display fields is exposed. Raw payload
 * Authorization headers, bridge tokens, JWTs, privileged keys, ingest
 * URLs and similar secrets MUST NEVER appear in the returned model.
 */

import { isStuckZeroOrHundredPct } from "@/lib/ecowittTentSnapshotV0Rules";
import { FAHRENHEIT_LOOKS_LIKE_CELSIUS_MAX } from "@/lib/manualSensorSnapshotRules";
import { isCurrentStateStale } from "@/lib/sensorTruthCanon";
import {
  classifyManualMetric,
  classifySnapshotTimestamp,
  isHumidityStuckExtreme,
} from "@/lib/sensorTruthRules";
import { classifyTimelineSensorSource } from "@/lib/timelineSensorSourceBadgeRules";
import { fahrenheitToCelsius } from "@/lib/temperatureUnits";
import {
  READING_AT_SAVE_LABEL,
  describeReadingAtSave,
  formatReadingAtSaveCaption,
  isSavedSensorEnvelope,
  projectSavedSensorEnvelope,
  resolvePersistedReadingAtSave,
  type TimelineReadingAtSave,
} from "@/lib/timelineReadingAtSaveRules";
export type TimelineEvidenceSource =
  "manual" | "live" | "csv" | "demo" | "stale" | "invalid" | "unknown";

const ALLOWED_SOURCES: ReadonlySet<TimelineEvidenceSource> = new Set([
  "manual",
  "live",
  "csv",
  "demo",
  "stale",
  "invalid",
  "unknown",
]);

const SOURCE_LABELS: Record<TimelineEvidenceSource, string> = {
  manual: "Manual",
  live: "Live",
  csv: "CSV import",
  demo: "Demo",
  stale: "Stale",
  invalid: "Invalid",
  unknown: "Unknown",
};

const ASSISTANT_CHECK_IN_EVENT_KEY = ["ai", "doctor", "check", "in"].join("_");
const ASSISTANT_CHECK_IN_EVENT_LABEL = ["AI", "Doctor", "check-in"].join(" ");
const EVENT_TYPE_LABELS: Record<string, string> = {
  note: "Note",
  photo: "Photo",
  watering: "Watering",
  feeding: "Feeding",
  measurement: "Measurement",
  environment_check: "Environment check",
  pest_disease: "Pest / disease",
  training: "Training",
  action_followup: "Follow-up check",
  action_outcome: "Grower-recorded outcome",
  run_learning_decision: "Next-run learning decision",
  [ASSISTANT_CHECK_IN_EVENT_KEY]: ASSISTANT_CHECK_IN_EVENT_LABEL,
};

// Hard list of details keys the drawer may read. Anything outside this
// list — especially payload blobs, tokens, headers, URLs — is ignored.
const SAFE_DETAIL_KEYS: ReadonlySet<string> = new Set([
  "event_type",
  "plant_name",
  "tent_name",
  "source",
  "remind_at",
  "sensor",
  "sensor_snapshot",
  "watering_ml",
  "feeding_ec",
  "feeding_ph",
  "maturity_evidence",
  // Learning-loop friendly fields (values are safe enums, never ids/tokens).
  "outcome_status",
  "decision",
  // Grower-recorded follow-up response outcome (Slice 4c evidence rows).
  "outcome",
]);

export interface TimelineEvidenceDetailInput {
  id: string;
  note?: string | null;
  photo_url?: string | null;
  stage?: string | null;
  entry_at?: string | null;
  plant_id?: string | null;
  tent_id?: string | null;
  details?: Record<string, unknown> | null;
}

export interface TimelineEvidenceSensorSummary {
  source: TimelineEvidenceSource;
  capturedAt: string | null;
  isStale: boolean;
  tempC: number | null;
  rhPercent: number | null;
  vpdKpa: number | null;
  co2Ppm: number | null;
  soilPercent: number | null;
  warnings: string[];
  canSupportCurrentContext: boolean;
  /**
   * Set when this is a device reading saved with the note ("Reading at
   * save"). `source` stays the fenced kind; this only changes the label.
   */
  readingAtSave: TimelineReadingAtSave | null;
  /** e.g. "Taken 12 min before this note", for a reading at save only. */
  readingAtSaveCaption: string | null;
}

export interface TimelineEvidencePhotoSummary {
  hasPhoto: true;
  altText: string;
}

export interface TimelineMaturityEvidenceNote {
  label: string;
  value: string;
}

export interface TimelineMaturityEvidenceSummary {
  observedAt: string | null;
  advisoryOnly: boolean;
  clearPct: number | null;
  cloudyPct: number | null;
  amberPct: number | null;
  notes: TimelineMaturityEvidenceNote[];
}

export type TimelineEvidenceBadge =
  "photo" | "sensor" | "note" | "watering" | "feeding" | "stale_sensor" | "maturity_evidence";

export type TimelineEvidenceContext =
  "strong" | "partial_missing_photo" | "partial_missing_sensor" | "limited";

export interface TimelineEvidenceContextHint {
  level: TimelineEvidenceContext;
  label: string;
  description: string;
}

export interface TimelineEvidenceDetailViewModel {
  id: string;
  title: string;
  subtitle: string;
  eventType: string;
  eventTypeLabel: string;
  occurredAt: string | null;
  stageLabel: string | null;
  plantLabel: string | null;
  tentLabel: string | null;
  note: string;
  photo: TimelineEvidencePhotoSummary | null;
  sensor: TimelineEvidenceSensorSummary | null;
  sourceLabels: string[];
  watering: { volumeMl: number | null } | null;
  feeding: { ec: number | null; ph: number | null } | null;
  maturityEvidence: TimelineMaturityEvidenceSummary | null;
  remindAt: string | null;
  badges: TimelineEvidenceBadge[];
  contextHint: TimelineEvidenceContextHint;
}

function safeString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function safeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeSource(value: unknown): TimelineEvidenceSource {
  const s = typeof value === "string" ? value.trim().toLowerCase() : "";
  return ALLOWED_SOURCES.has(s as TimelineEvidenceSource)
    ? (s as TimelineEvidenceSource)
    : "unknown";
}

function readSafeDetail(details: Record<string, unknown> | null | undefined, key: string): unknown {
  if (!details || !SAFE_DETAIL_KEYS.has(key)) return undefined;
  return details[key];
}

/** First key with a non-null value, matching the Timeline card's key lookup. */
function pickFirst(obj: Record<string, unknown>, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (key in obj && obj[key] !== undefined && obj[key] !== null) return obj[key];
  }
  return undefined;
}

function readSensor(
  details: Record<string, unknown> | null | undefined,
  nowMs: number,
  noteAt: string | null,
): TimelineEvidenceSensorSummary | null {
  const raw = readSafeDetail(details, "sensor_snapshot") ?? readSafeDetail(details, "sensor");
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  // A reading saved with the note keeps its values under `metrics`; lift them
  // the same way the Timeline card does. Other shapes come back unchanged.
  const obj = projectSavedSensorEnvelope(raw as Record<string, unknown>);
  const readingAtSave = resolvePersistedReadingAtSave(raw);

  const rawCapturedAt = obj.ts ?? obj.captured_at;
  const capturedAt = safeString(rawCapturedAt);
  const source = classifyTimelineSensorSource({
    rawSource: safeString(obj.source) ?? safeString(readSafeDetail(details, "source")),
    fallback: "invalid",
    context: "persisted_snapshot",
  }).kind;
  const warnings: string[] = [];
  const readMetric = (value: unknown, metric: string): number | null => {
    if (value == null) return null;
    const number = typeof value === "number" ? value : Number.NaN;
    const truth = classifyManualMetric(metric, number);
    if (!truth.valid) {
      warnings.push(truth.chip ?? "Invalid reading");
      return null;
    }
    return number;
  };
  // A save envelope is read from the projected object with the same keys as
  // the Timeline card and the diary export (buildTimelineSensorSnapshotViewModel),
  // so all three readers show one value. The projection only fills a canonical key when no alias already
  // has a value, so a top-level alias wins everywhere and the nested metric
  // shows everywhere otherwise. Flat rows keep their existing Celsius-only
  // read. Full precision through validation; the drawer rounds for display.
  const envelope = isSavedSensorEnvelope(raw);
  // Celsius keys win over Fahrenheit, as on the card in Celsius mode and as
  // the drawer read before; a Fahrenheit value is used only when no Celsius
  // value was saved.
  const envelopeTempCRaw = envelope
    ? pickFirst(obj, ["temp_c", "temperature_c", "tempC", "temperatureC"])
    : undefined;
  const envelopeTempFRaw = envelope
    ? pickFirst(obj, ["temp_f", "temperature_f", "tempF", "temperatureF"])
    : undefined;
  const dualTempMismatch =
    typeof envelopeTempCRaw === "number" &&
    Number.isFinite(envelopeTempCRaw) &&
    typeof envelopeTempFRaw === "number" &&
    Number.isFinite(envelopeTempFRaw) &&
    Math.abs(fahrenheitToCelsius(envelopeTempFRaw) - envelopeTempCRaw) > 0.6;
  if (dualTempMismatch) {
    warnings.push("Air temperature °F and °C fields do not match; the reading was not shown.");
  }
  const envelopeTempF = envelopeTempCRaw === undefined ? envelopeTempFRaw : undefined;
  const envelopeHasTempF = typeof envelopeTempF === "number" && Number.isFinite(envelopeTempF);
  const tempC = dualTempMismatch
    ? null
    : readMetric(
        envelope
          ? (envelopeTempCRaw ??
              (envelopeHasTempF
                ? fahrenheitToCelsius(envelopeTempF)
                : pickFirst(obj, ["temp", "temperature"])))
          : (obj.temp ?? obj.temp_c ?? obj.tempC),
        "temperature_c",
      );
  // The card warns when a Fahrenheit value is too low to be an indoor room
  // reading (likely Celsius typed in the °F field). Check the stored °F
  // value before conversion so the drawer keeps the same caution and the
  // reading does not count as support for the current context.
  if (envelopeHasTempF && envelopeTempF <= FAHRENHEIT_LOOKS_LIKE_CELSIUS_MAX) {
    warnings.push(
      `Air temp ${envelopeTempF}°F looks like a Celsius reading entered in the Fahrenheit field.`,
    );
  }
  const rhPercent = readMetric(
    envelope
      ? pickFirst(obj, [
          "rh",
          "humidity",
          "humidity_percent",
          "relative_humidity",
          "relativeHumidity",
        ])
      : (obj.rh ?? obj.humidity ?? obj.rh_percent),
    "humidity_pct",
  );
  const vpdKpa = readMetric(obj.vpd ?? obj.vpd_kpa ?? obj.vpdKpa, "vpd_kpa");
  const co2Ppm = readMetric(
    envelope ? pickFirst(obj, ["co2", "co2_ppm", "co2Ppm"]) : (obj.co2 ?? obj.co2_ppm),
    "co2_ppm",
  );
  const soilPercent = readMetric(
    envelope
      ? pickFirst(obj, [
          "soil",
          "soil_moisture",
          "soil_moisture_pct",
          "soilMoisture",
          "soil_water_content",
          "soilWaterContent",
          "swc",
        ])
      : (obj.soil ?? obj.soil_percent),
    "soil_moisture_pct",
  );
  if (isHumidityStuckExtreme(rhPercent)) warnings.push("Humidity stuck — review this reading.");
  // A saved envelope's soil moisture is read only since #3234, so its stuck
  // check is envelope-only: 0% or 100% is a stuck probe, not support for the
  // current context. Flat rows keep their existing read.
  if (envelope && isStuckZeroOrHundredPct(soilPercent)) {
    warnings.push("Soil moisture stuck — review this reading.");
  }
  if ([tempC, rhPercent, vpdKpa, co2Ppm, soilPercent].every((value) => value === null)) {
    warnings.push("No usable sensor readings.");
  }
  const timestamp = classifySnapshotTimestamp(capturedAt, nowMs);
  if (timestamp !== "ok") {
    warnings.push(
      timestamp === "future"
        ? "Future timestamp — freshness cannot be verified."
        : "Invalid timestamp — freshness cannot be verified.",
    );
  }
  const isStale =
    source === "stale" ||
    (timestamp === "ok" && isCurrentStateStale(capturedAt, { now: nowMs, source }));
  if (isStale) warnings.push("Sensor snapshot is older than the current-context freshness limit.");
  if (source === "invalid" && !readingAtSave)
    warnings.push("Snapshot source is invalid or unverified.");
  if (source === "demo") warnings.push("Demo data is not real plant evidence.");
  if (source === "csv")
    warnings.push("CSV readings are historical context, not current telemetry.");

  return {
    source,
    capturedAt,
    isStale,
    tempC,
    rhPercent,
    vpdKpa,
    co2Ppm,
    soilPercent,
    warnings,
    canSupportCurrentContext: source === "manual" && warnings.length === 0,
    readingAtSave,
    readingAtSaveCaption: readingAtSave
      ? formatReadingAtSaveCaption(
          describeReadingAtSave({
            sensor: raw as Record<string, unknown>,
            noteAt,
          }),
        )
      : null,
  };
}

function readMaturityEvidence(
  details: Record<string, unknown> | null | undefined,
): TimelineMaturityEvidenceSummary | null {
  const raw = readSafeDetail(details, "maturity_evidence");
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (safeString(obj.evidence_type) !== "quick_log_maturity_evidence") return null;

  const notes: TimelineMaturityEvidenceNote[] = [];
  const noteFields: Array<[string, string]> = [
    ["color_note", "Color"],
    ["recession_note", "Recession"],
    ["swell_note", "Swell"],
    ["aroma_note", "Aroma"],
    ["fade_note", "Fade"],
    ["grower_note", "Grower note"],
  ];
  for (const [key, label] of noteFields) {
    const value = safeString(obj[key]);
    if (value) notes.push({ label, value });
  }

  const summary: TimelineMaturityEvidenceSummary = {
    observedAt: safeString(obj.observed_at),
    advisoryOnly: obj.advisory_only === true,
    clearPct: safeNumber(obj.clear_pct),
    cloudyPct: safeNumber(obj.cloudy_pct),
    amberPct: safeNumber(obj.amber_pct),
    notes,
  };

  const hasAnyEvidence =
    summary.clearPct !== null ||
    summary.cloudyPct !== null ||
    summary.amberPct !== null ||
    summary.notes.length > 0 ||
    summary.observedAt !== null;

  return hasAnyEvidence ? summary : null;
}

function buildAltText(plantName: string | null, entryAt: string | null): string {
  const parts = ["Timeline photo"];
  if (plantName) parts.push(`of ${plantName}`);
  if (entryAt) parts.push(`taken ${entryAt}`);
  return parts.join(" ");
}

function decideContext(
  hasPhoto: boolean,
  sensor: TimelineEvidenceSensorSummary | null,
): TimelineEvidenceContextHint {
  if (sensor && !sensor.canSupportCurrentContext) {
    return {
      level: "limited",
      label: "Sensor context needs review",
      description: `${hasPhoto ? "Photo and sensor record are present." : "Sensor record is present; no photo is attached."} ${sensor.warnings.join(" ")}`,
    };
  }
  if (hasPhoto && sensor) {
    return {
      level: "strong",
      label: "Useful for AI Doctor context",
      description: "Photo and recent manual sensor snapshot — useful context for AI Doctor.",
    };
  }
  if (hasPhoto && !sensor) {
    return {
      level: "partial_missing_sensor",
      label: "Missing sensor context",
      description: "Has a photo but no sensor snapshot — AI Doctor context is partial.",
    };
  }
  if (!hasPhoto && sensor) {
    return {
      level: "partial_missing_photo",
      label: "Missing photo context",
      description: "Has a sensor snapshot but no photo — AI Doctor context is partial.",
    };
  }
  return {
    level: "limited",
    label: "Missing photo/sensor context",
    description: "No photo and no sensor snapshot — limited evidence for AI Doctor.",
  };
}

export function buildTimelineEvidenceDetailViewModel(
  input: TimelineEvidenceDetailInput | null | undefined,
  options: { nowMs?: number } = {},
): TimelineEvidenceDetailViewModel | null {
  if (!input || typeof input.id !== "string" || !input.id) return null;
  const nowMs = typeof options.nowMs === "number" ? options.nowMs : Date.now();

  const details = input.details && typeof input.details === "object" ? input.details : null;

  const eventTypeRaw = safeString(readSafeDetail(details, "event_type")) ?? "note";
  const eventTypeLabel = EVENT_TYPE_LABELS[eventTypeRaw] ?? "Entry";

  const plantLabel = safeString(readSafeDetail(details, "plant_name"));
  const tentLabel = safeString(readSafeDetail(details, "tent_name"));
  const stageLabel = safeString(input.stage);

  const note = typeof input.note === "string" ? input.note : "";
  const entryAt = safeString(input.entry_at);

  const hasPhoto = !!safeString(input.photo_url);
  const photo: TimelineEvidencePhotoSummary | null = hasPhoto
    ? { hasPhoto: true, altText: buildAltText(plantLabel, entryAt) }
    : null;

  const sensor = readSensor(details, nowMs, entryAt);
  const maturityEvidence = readMaturityEvidence(details);

  let declaredSource = normalizeSource(readSafeDetail(details, "source"));
  if (declaredSource !== "unknown") {
    declaredSource = classifyTimelineSensorSource({
      rawSource: declaredSource,
      context: "persisted_snapshot",
    }).kind;
  }
  const sources: TimelineEvidenceSource[] = [];
  if (declaredSource !== "unknown") sources.push(declaredSource);
  if (sensor) {
    if (!sources.includes(sensor.source)) sources.push(sensor.source);
    if (sensor.isStale && !sources.includes("stale")) sources.push("stale");
  }
  const sourceLabels = sources.map((s) =>
    s === sensor?.source && sensor.readingAtSave ? READING_AT_SAVE_LABEL : SOURCE_LABELS[s],
  );

  const wateringMl = safeNumber(readSafeDetail(details, "watering_ml"));
  const feedingEc = safeNumber(readSafeDetail(details, "feeding_ec"));
  const feedingPh = safeNumber(readSafeDetail(details, "feeding_ph"));

  const watering =
    eventTypeRaw === "watering" || wateringMl !== null ? { volumeMl: wateringMl } : null;
  const feeding =
    eventTypeRaw === "feeding" || feedingEc !== null || feedingPh !== null
      ? { ec: feedingEc, ph: feedingPh }
      : null;

  const badges: TimelineEvidenceBadge[] = [];
  if (hasPhoto) badges.push("photo");
  if (sensor) badges.push("sensor");
  if (note.trim()) badges.push("note");
  if (watering) badges.push("watering");
  if (feeding) badges.push("feeding");
  if (maturityEvidence) badges.push("maturity_evidence");
  if (sensor && sensor.isStale) badges.push("stale_sensor");

  const contextHint = decideContext(hasPhoto, sensor);

  const title = plantLabel ?? eventTypeLabel;
  const subtitleParts = [eventTypeLabel];
  if (stageLabel) subtitleParts.push(stageLabel);
  if (tentLabel) subtitleParts.push(tentLabel);
  const subtitle = subtitleParts.join(" · ");

  return {
    id: input.id,
    title,
    subtitle,
    eventType: eventTypeRaw,
    eventTypeLabel,
    occurredAt: entryAt,
    stageLabel,
    plantLabel,
    tentLabel,
    note,
    photo,
    sensor,
    sourceLabels,
    watering,
    feeding,
    maturityEvidence,
    remindAt: safeString(readSafeDetail(details, "remind_at")),
    badges,
    contextHint,
  };
}

export const TIMELINE_EVIDENCE_SAFE_DETAIL_KEYS = SAFE_DETAIL_KEYS;
export const TIMELINE_EVIDENCE_SOURCE_LABELS = SOURCE_LABELS;
