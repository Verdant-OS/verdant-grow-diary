/**
 * Canonical reading identities for lost-reply recovery.
 * Typed strings such as "55.0" and "55" are the same saved number, so the
 * pending key must be keyed by the parsed value, not the raw input.
 */

import { type QuickLogHardwareReadings } from "@/lib/quickLogHardwareReadingsRules";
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
  }): string {
    return JSON.stringify({
      plantId: input.plantId,
      note: String(input.note ?? "").trim(),
      hardware: QuickLogReadingSignatureRules.canonicalHardwareReadings(input.hardware),
      payload: QuickLogReadingSignatureRules.payloadWithoutVolatile(input.payload),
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

  private static payloadWithoutVolatile(payload: unknown): unknown {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return payload ?? null;
    const copy = { ...(payload as Record<string, unknown>) };
    copy.p_idempotency_key = null;
    copy.p_occurred_at = null;
    if (typeof copy.p_note === "string") {
      copy.p_note = null;
    }
    return copy;
  }
}
