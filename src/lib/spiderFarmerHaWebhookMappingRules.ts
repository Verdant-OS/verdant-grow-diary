/**
 * spiderFarmerHaWebhookMappingRules — mock-first mapper from a parsed
 * Home Assistant entity packet for a standard Spider Farmer GGS controller
 * into the existing sensor-ingest-webhook input shape.
 *
 * Slice 1 is synthetic demo data only. Every output is labeled demo.
 * Hardware in scope is the standard Spider Farmer GGS controller, not any
 * other controller model. The future grower-side path is Spider Farmer
 * Bridge in Bluetooth-only mode on the grower's PC, feeding Home Assistant.
 * This module does not store keys, authenticate callers, or write readings.
 *
 * Tent identity comes only from a per-tent webhook key resolved through
 * PerTentWebhookKeyResolver. One key resolves to exactly one tent. Entity
 * names never select a tent.
 */

import type { SpiderFarmerHaParsedPayload } from "@/lib/spiderFarmerHaWebhookParser";

export const SPIDER_FARMER_HA_WEBHOOK_SOURCE = "home_assistant_bridge" as const;
export const SPIDER_FARMER_HA_WEBHOOK_VENDOR = "spider_farmer_ggs" as const;
export const SPIDER_FARMER_HA_STALE_MS = 15 * 60 * 1000;
export const SPIDER_FARMER_HA_FUTURE_TOLERANCE_MS = 5 * 60 * 1000;
export const SPIDER_FARMER_HA_MAX_CONTROLLER_LABEL_LENGTH = 64;
export const SPIDER_FARMER_HA_MAX_CONTROLLER_MODEL_LENGTH = 64;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_WITH_ZONE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/** Air metrics this slice maps for a standard Spider Farmer GGS controller. */
export type SpiderFarmerHaAirMetric =
  "temperature_c" | "humidity_pct" | "vpd_kpa" | "co2_ppm" | "ppfd";

const METRIC_BOUNDS: Record<SpiderFarmerHaAirMetric, { min: number; max: number }> = {
  temperature_c: { min: -10, max: 60 },
  humidity_pct: { min: 0, max: 100 },
  vpd_kpa: { min: 0, max: 5 },
  co2_ppm: { min: 250, max: 5000 },
  ppfd: { min: 0, max: 2500 },
};

/**
 * One opaque per-tent webhook key resolves to exactly one tent.
 * Implementations supply lookup. This slice defines the interface only:
 * no key storage, no token handling, and no authentication.
 */
export interface PerTentWebhookKeyResolver<K> {
  resolveTent(key: K): Promise<{ tentId: string } | null> | { tentId: string } | null;
}

export interface SpiderFarmerHaEntityMapping {
  entityId: string;
  metric: SpiderFarmerHaAirMetric;
  tentId: string;
  /** Non-identifying controller label. Becomes metadata.device_id. */
  controllerLabel: string;
  /** Required when metric is ppfd. Slice 1 tests use a synthetic unit. */
  ppfdUnit?: string;
  /** Copied to metadata.controller_model only when the trusted mapping supplies it. */
  controllerModel?: string;
}

export interface SpiderFarmerHaWebhookPayload {
  tent_id: string;
  source: typeof SPIDER_FARMER_HA_WEBHOOK_SOURCE;
  captured_at: string;
  metrics: Partial<Record<SpiderFarmerHaAirMetric, number>>;
  vendor: typeof SPIDER_FARMER_HA_WEBHOOK_VENDOR;
  metadata: {
    device_id: string;
    verdant_source: "demo";
    confidence: "demo";
    controller_model?: string;
  };
}

export interface SpiderFarmerHaStaleDiagnostic {
  entityId: string;
  metric: SpiderFarmerHaAirMetric;
  capturedAt: string;
  value: number;
}

export interface SpiderFarmerHaMapSuccess {
  ok: true;
  payloads: SpiderFarmerHaWebhookPayload[];
  stale: SpiderFarmerHaStaleDiagnostic[];
  warnings: string[];
}

export interface SpiderFarmerHaMapFailure {
  ok: false;
  errors: string[];
  warnings: string[];
  payloads: [];
  stale: [];
}

export type SpiderFarmerHaMapResult = SpiderFarmerHaMapSuccess | SpiderFarmerHaMapFailure;

export interface SpiderFarmerHaMapInput<K> {
  parsed: SpiderFarmerHaParsedPayload;
  key: K;
  resolver: PerTentWebhookKeyResolver<K>;
  mapping: readonly SpiderFarmerHaEntityMapping[];
  now: Date;
  warnings?: readonly string[];
}

export class SpiderFarmerHaWebhookMappingRules {
  /**
   * Map a parsed standard-GGS Home Assistant packet. Never throws.
   * An unresolved, failing, or invalid per-tent key produces no output.
   */
  static async mapParsedPayload<K>(
    input: SpiderFarmerHaMapInput<K>,
  ): Promise<SpiderFarmerHaMapResult> {
    try {
      return await SpiderFarmerHaWebhookMappingRules.mapUnsafe(input);
    } catch {
      return SpiderFarmerHaWebhookMappingRules.fail(["mapping failed"], input.warnings ?? []);
    }
  }

  private static async mapUnsafe<K>(
    input: SpiderFarmerHaMapInput<K>,
  ): Promise<SpiderFarmerHaMapResult> {
    const warnings = [...(input.warnings ?? [])];

    const resolved = await SpiderFarmerHaWebhookMappingRules.resolveOneTent(
      input.resolver,
      input.key,
    );
    if (!resolved.ok) {
      return SpiderFarmerHaWebhookMappingRules.fail([resolved.error], warnings);
    }
    const tentId = resolved.tentId;

    if (input.parsed.claimedTentId !== null && input.parsed.claimedTentId !== tentId) {
      return SpiderFarmerHaWebhookMappingRules.fail(
        ["payload tent does not match resolved tent"],
        warnings,
      );
    }

    const mappingCheck = SpiderFarmerHaWebhookMappingRules.validateMapping(input.mapping, tentId);
    if (!mappingCheck.ok) {
      return SpiderFarmerHaWebhookMappingRules.fail(mappingCheck.errors, warnings);
    }

    const duplicate = SpiderFarmerHaWebhookMappingRules.duplicateEntityId(input.parsed.entities);
    if (duplicate !== null) {
      return SpiderFarmerHaWebhookMappingRules.fail(
        [`duplicate entity_id: ${duplicate}`],
        warnings,
      );
    }

    const byEntityId = new Map(input.parsed.entities.map((entity) => [entity.entityId, entity]));
    const mappedIds = new Set(input.mapping.map((entry) => entry.entityId));

    for (const entity of input.parsed.entities) {
      if (!entity.entityId.startsWith("sensor.")) {
        warnings.push(`dropped non-sensor entity: ${entity.entityId}`);
        continue;
      }
      if (!mappedIds.has(entity.entityId)) {
        warnings.push(`unknown entity: ${entity.entityId}`);
      }
    }

    type FreshReading = {
      metric: SpiderFarmerHaAirMetric;
      value: number;
      capturedAt: string;
      controllerLabel: string;
      controllerModel: string | undefined;
    };
    const fresh: FreshReading[] = [];
    const stale: SpiderFarmerHaStaleDiagnostic[] = [];

    for (const entry of input.mapping) {
      const entity = byEntityId.get(entry.entityId);
      if (!entity) {
        warnings.push(`mapped entity missing: ${entry.entityId}`);
        continue;
      }
      if (!entity.entityId.startsWith("sensor.")) {
        warnings.push(`dropped non-sensor entity: ${entity.entityId}`);
        continue;
      }

      if (entity.state.kind === "missing") {
        warnings.push(`missing value: ${entity.entityId}`);
        continue;
      }
      if (entity.state.kind === "rejected") {
        warnings.push(`rejected value: ${entity.entityId}`);
        continue;
      }

      const converted = SpiderFarmerHaWebhookMappingRules.convertMetric(
        entry.metric,
        entity.state.value,
        entity.unit,
        entry.ppfdUnit,
      );
      if (!converted.ok) {
        warnings.push(`${converted.reason}: ${entity.entityId}`);
        continue;
      }

      const bounds = METRIC_BOUNDS[entry.metric];
      if (converted.value < bounds.min || converted.value > bounds.max) {
        warnings.push(`out of range: ${entity.entityId}`);
        continue;
      }

      const timestamp = SpiderFarmerHaWebhookMappingRules.classifyTimestamp(
        entity.lastUpdated,
        input.now,
      );
      if (timestamp.kind === "reject") {
        warnings.push(`${timestamp.reason}: ${entity.entityId}`);
        continue;
      }
      if (timestamp.kind === "stale") {
        stale.push({
          entityId: entity.entityId,
          metric: entry.metric,
          capturedAt: entity.lastUpdated as string,
          value: converted.value,
        });
        warnings.push(`stale reading: ${entity.entityId}`);
        continue;
      }

      fresh.push({
        metric: entry.metric,
        value: converted.value,
        capturedAt: entity.lastUpdated as string,
        controllerLabel: entry.controllerLabel,
        controllerModel: entry.controllerModel,
      });
    }

    const groups = new Map<string, FreshReading[]>();
    for (const reading of fresh) {
      const groupKey = `${reading.capturedAt}\u0000${reading.controllerLabel}`;
      const bucket = groups.get(groupKey);
      if (bucket) bucket.push(reading);
      else groups.set(groupKey, [reading]);
    }

    const payloads: SpiderFarmerHaWebhookPayload[] = [];
    for (const bucket of groups.values()) {
      const metrics: Partial<Record<SpiderFarmerHaAirMetric, number>> = {};
      for (const reading of bucket) {
        metrics[reading.metric] = reading.value;
      }
      const metadata: SpiderFarmerHaWebhookPayload["metadata"] = {
        device_id: bucket[0].controllerLabel,
        verdant_source: "demo",
        confidence: "demo",
      };
      if (bucket[0].controllerModel) {
        metadata.controller_model = bucket[0].controllerModel;
      }
      payloads.push({
        tent_id: tentId,
        source: SPIDER_FARMER_HA_WEBHOOK_SOURCE,
        captured_at: bucket[0].capturedAt,
        metrics,
        vendor: SPIDER_FARMER_HA_WEBHOOK_VENDOR,
        metadata,
      });
    }

    payloads.sort((a, b) => {
      const time = a.captured_at.localeCompare(b.captured_at);
      if (time !== 0) return time;
      return a.metadata.device_id.localeCompare(b.metadata.device_id);
    });

    return { ok: true, payloads, stale, warnings };
  }

  private static async resolveOneTent<K>(
    resolver: PerTentWebhookKeyResolver<K>,
    key: K,
  ): Promise<{ ok: true; tentId: string } | { ok: false; error: string }> {
    let result: unknown;
    try {
      result = await resolver.resolveTent(key);
    } catch {
      return { ok: false, error: "tent key could not be resolved" };
    }
    if (result === null || result === undefined) {
      return { ok: false, error: "tent key is unresolved" };
    }
    if (typeof result !== "object" || Array.isArray(result)) {
      return { ok: false, error: "tent key did not resolve to one tent" };
    }
    const record = result as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length !== 1 || keys[0] !== "tentId" || typeof record.tentId !== "string") {
      return { ok: false, error: "tent key did not resolve to one tent" };
    }
    if (!UUID_RE.test(record.tentId)) {
      return { ok: false, error: "resolved tent id is invalid" };
    }
    return { ok: true, tentId: record.tentId };
  }

  private static validateMapping(
    mapping: readonly SpiderFarmerHaEntityMapping[],
    tentId: string,
  ): { ok: true } | { ok: false; errors: string[] } {
    const errors: string[] = [];
    const seenMetrics = new Set<string>();
    const seenEntities = new Set<string>();

    for (const entry of mapping) {
      if (typeof entry.entityId !== "string" || !entry.entityId.startsWith("sensor.")) {
        errors.push("mapping entity must be an exact sensor.* id");
      }
      if (entry.tentId !== tentId) {
        errors.push("mapping tent does not match resolved tent");
      }
      if (
        typeof entry.controllerLabel !== "string" ||
        entry.controllerLabel.trim().length === 0 ||
        entry.controllerLabel.length > SPIDER_FARMER_HA_MAX_CONTROLLER_LABEL_LENGTH
      ) {
        errors.push("mapping controller label is invalid");
      }
      if (
        entry.controllerModel !== undefined &&
        (typeof entry.controllerModel !== "string" ||
          entry.controllerModel.length === 0 ||
          entry.controllerModel.length > SPIDER_FARMER_HA_MAX_CONTROLLER_MODEL_LENGTH)
      ) {
        errors.push("mapping controller model is invalid");
      }
      if (entry.metric === "ppfd") {
        if (typeof entry.ppfdUnit !== "string" || entry.ppfdUnit.length === 0) {
          errors.push("ppfd mapping requires an explicit unit");
        }
      }
      if (seenMetrics.has(entry.metric)) {
        errors.push("duplicate metric mapping");
      }
      seenMetrics.add(entry.metric);
      if (seenEntities.has(entry.entityId)) {
        errors.push("duplicate entity mapping");
      }
      seenEntities.add(entry.entityId);
    }

    return errors.length > 0 ? { ok: false, errors } : { ok: true };
  }

  /**
   * Convert a reported value using only an explicit unit. Unknown or
   * missing units are rejected. Temperature °F becomes °C. No other guess.
   */
  static convertMetric(
    metric: SpiderFarmerHaAirMetric,
    value: number,
    unit: string | null,
    ppfdUnit: string | undefined,
  ): { ok: true; value: number } | { ok: false; reason: string } {
    if (unit === null) {
      return { ok: false, reason: "missing unit" };
    }
    switch (metric) {
      case "temperature_c":
        if (unit === "°C") return { ok: true, value };
        if (unit === "°F") return { ok: true, value: ((value - 32) * 5) / 9 };
        return { ok: false, reason: "unsupported unit" };
      case "humidity_pct":
        if (unit === "%") return { ok: true, value };
        return { ok: false, reason: "unsupported unit" };
      case "vpd_kpa":
        if (unit === "kPa") return { ok: true, value };
        return { ok: false, reason: "unsupported unit" };
      case "co2_ppm":
        if (unit === "ppm") return { ok: true, value };
        return { ok: false, reason: "unsupported unit" };
      case "ppfd":
        if (typeof ppfdUnit === "string" && unit === ppfdUnit) return { ok: true, value };
        return { ok: false, reason: "unsupported unit" };
      default: {
        const exhaustive: never = metric;
        return { ok: false, reason: `unsupported metric ${String(exhaustive)}` };
      }
    }
  }

  private static classifyTimestamp(
    lastUpdated: string | null,
    now: Date,
  ): { kind: "fresh" } | { kind: "stale" } | { kind: "reject"; reason: string } {
    if (lastUpdated === null || lastUpdated.length === 0) {
      return { kind: "reject", reason: "missing timestamp" };
    }
    if (
      !ISO_WITH_ZONE_RE.test(lastUpdated) ||
      !SpiderFarmerHaWebhookMappingRules.isRealCalendarTimestamp(lastUpdated)
    ) {
      return { kind: "reject", reason: "malformed timestamp" };
    }
    const captured = Date.parse(lastUpdated);
    if (!Number.isFinite(captured)) {
      return { kind: "reject", reason: "malformed timestamp" };
    }
    const nowMs = now.getTime();
    if (captured > nowMs + SPIDER_FARMER_HA_FUTURE_TOLERANCE_MS) {
      return { kind: "reject", reason: "timestamp too far in the future" };
    }
    if (nowMs - captured > SPIDER_FARMER_HA_STALE_MS) {
      return { kind: "stale" };
    }
    return { kind: "fresh" };
  }

  private static duplicateEntityId(entities: readonly { entityId: string }[]): string | null {
    const seen = new Set<string>();
    for (const entity of entities) {
      if (seen.has(entity.entityId)) return entity.entityId;
      seen.add(entity.entityId);
    }
    return null;
  }

  /**
   * Date.parse rolls impossible dates such as 2026-02-30 into the next month.
   * Accept a timestamp only when its calendar and clock fields are real.
   */
  private static isRealCalendarTimestamp(value: string): boolean {
    const match =
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    if (month < 1 || month > 12) return false;
    if (hour > 23 || minute > 59 || second > 59) return false;
    if (day < 1 || day > SpiderFarmerHaWebhookMappingRules.daysInMonth(year, month)) return false;
    const zone = match[7] ?? "";
    if (zone !== "Z") {
      const offsetHour = Number(zone.slice(1, 3));
      const offsetMinute = Number(zone.slice(4, 6));
      if (offsetHour > 23 || offsetMinute > 59) return false;
    }
    return true;
  }

  private static daysInMonth(year: number, month: number): number {
    if (month === 2) {
      const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      return leap ? 29 : 28;
    }
    if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
    return 31;
  }

  private static fail(errors: string[], warnings: readonly string[]): SpiderFarmerHaMapFailure {
    return { ok: false, errors, warnings: [...warnings], payloads: [], stale: [] };
  }
}
