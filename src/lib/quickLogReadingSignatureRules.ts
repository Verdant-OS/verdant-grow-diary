/**
 * Canonical reading identities for lost-reply recovery.
 * Typed strings such as "55.0" and "55" are the same saved number, so the
 * pending key must be keyed by the parsed value, not the raw input.
 */

import {
  HARDWARE_READINGS_HEADER,
  type QuickLogHardwareReadings,
} from "@/lib/quickLogHardwareReadingsRules";
import {
  buildManualSensorSnapshot,
  parseOptionalNumber,
  type QuickLogSensorInput,
} from "@/lib/quickLogRules";

const HARDWARE_KEYS: ReadonlyArray<keyof QuickLogHardwareReadings> = [
  "inputPh",
  "inputEc",
  "runoffPh",
  "runoffEc",
  "ppfdCanopy",
  "lightDistance",
];

const LIGHT_DISTANCE_RE =
  /^(-?(?:\d+(?:\.\d+)?|\.\d+))\s*(in|inch|inches|"|cm|mm|ft|')?$/i;

const HARDWARE_NOTE_LABELS: ReadonlyArray<{
  key: keyof QuickLogHardwareReadings;
  label: string;
}> = [
  { key: "inputPh", label: "Feed/Input pH" },
  { key: "inputEc", label: "Feed/Input EC (mS/cm)" },
  { key: "runoffPh", label: "Runoff pH" },
  { key: "runoffEc", label: "Runoff EC (mS/cm)" },
  { key: "ppfdCanopy", label: "PPFD canopy" },
  { key: "lightDistance", label: "Light distance" },
];

export class QuickLogReadingSignatureRules {
  static canonicalPlantDetailSensors(sensors: QuickLogSensorInput): {
    temp_f: number | null;
    humidity_percent: number | null;
    ph: number | null;
    ec: number | null;
  } {
    const snap = buildManualSensorSnapshot(sensors);
    return {
      temp_f: snap?.temp_f ?? parseOptionalNumber(sensors.temp),
      humidity_percent: snap?.humidity_percent ?? parseOptionalNumber(sensors.humidity),
      ph: snap?.ph ?? parseOptionalNumber(sensors.ph),
      ec: snap?.ec ?? parseOptionalNumber(sensors.ec),
    };
  }

  static canonicalHardwareReadings(
    hardware: QuickLogHardwareReadings | null | undefined,
  ): Record<string, number | string | null> {
    const canonical: Record<string, number | string | null> = {};
    for (const key of HARDWARE_KEYS) {
      canonical[key] = QuickLogReadingSignatureRules.canonicalHardwareValue(
        key,
        hardware?.[key],
      );
    }
    return canonical;
  }

  static dailyGrowCheckReadingSignature(input: {
    plantId: string;
    note: string;
    hardware: QuickLogHardwareReadings | null | undefined;
    payload: unknown;
    attachRetryIdentity?: string | null;
  }): string {
    return JSON.stringify({
      plantId: input.plantId,
      note: String(input.note ?? "").trim(),
      hardware: QuickLogReadingSignatureRules.canonicalHardwareReadings(input.hardware),
      payload: QuickLogReadingSignatureRules.payloadWithoutVolatile(
        input.payload,
        input.attachRetryIdentity ?? null,
      ),
    });
  }

  private static canonicalHardwareValue(
    key: keyof QuickLogHardwareReadings,
    raw: string | undefined,
  ): number | string | null {
    const trimmed = String(raw ?? "").trim();
    if (!trimmed) return null;
    if (key === "lightDistance") {
      const match = LIGHT_DISTANCE_RE.exec(trimmed);
      if (!match) return trimmed;
      const value = Number(match[1]);
      if (!Number.isFinite(value)) return trimmed;
      const unit = match[2] ? match[2].toLowerCase() : "";
      return unit ? `${value} ${unit}` : value;
    }
    const value = Number(trimmed);
    return Number.isFinite(value) ? value : trimmed;
  }

  private static canonicalizeHardwareNote(note: string): string {
    const headerIndex = note.indexOf(HARDWARE_READINGS_HEADER);
    if (headerIndex < 0) return note;
    const before = note.slice(0, headerIndex);
    const lines = note.slice(headerIndex).split("\n");
    const rewritten = lines.map((line) => {
      for (const { key, label } of HARDWARE_NOTE_LABELS) {
        const prefix = `- ${label}: `;
        if (!line.startsWith(prefix)) continue;
        const canonical = QuickLogReadingSignatureRules.canonicalHardwareValue(
          key,
          line.slice(prefix.length),
        );
        return `${prefix}${canonical ?? ""}`;
      }
      return line;
    });
    return `${before}${rewritten.join("\n")}`;
  }

  private static sensorSnapshotId(sensor: unknown): string | null {
    if (!sensor || typeof sensor !== "object" || Array.isArray(sensor)) return null;
    const id = (sensor as Record<string, unknown>).sensor_snapshot_id;
    return typeof id === "string" && id.length > 0 ? id : null;
  }

  private static payloadWithoutVolatile(
    payload: unknown,
    attachRetryIdentity: string | null,
  ): unknown {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return payload ?? null;
    const copy = { ...(payload as Record<string, unknown>) };
    copy.p_idempotency_key = null;
    copy.p_occurred_at = null;
    if (typeof copy.p_note === "string") {
      copy.p_note = QuickLogReadingSignatureRules.canonicalizeHardwareNote(copy.p_note);
    }
    const details = copy.p_details;
    if (details && typeof details === "object" && !Array.isArray(details)) {
      const detailsCopy = { ...(details as Record<string, unknown>) };
      if ("sensor" in detailsCopy || "sensor_context" in detailsCopy) {
        const sensorId = QuickLogReadingSignatureRules.sensorSnapshotId(detailsCopy.sensor);
        delete detailsCopy.sensor;
        delete detailsCopy.sensor_context;
        detailsCopy.attach_retry_identity = attachRetryIdentity ?? sensorId;
      }
      copy.p_details = detailsCopy;
    }
    return copy;
  }
}
