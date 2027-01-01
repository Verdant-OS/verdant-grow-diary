/**
 * Mock-first tests for the standard Spider Farmer GGS Home Assistant
 * webhook parser and mapper. Fixtures are synthetic. No hardware
 * identifiers, no real credentials, and no live controller data.
 *
 * Hardware in these fixtures is the standard Spider Farmer GGS
 * controller. The future grower-side path is Spider Farmer Bridge in
 * Bluetooth-only mode on the grower's PC, feeding Home Assistant.
 */
import { describe, expect, it } from "vitest";
import {
  SpiderFarmerHaWebhookParser,
  SPIDER_FARMER_HA_MAX_BODY_BYTES,
  SPIDER_FARMER_HA_MAX_ENTITIES,
} from "@/lib/spiderFarmerHaWebhookParser";
import {
  SpiderFarmerHaWebhookMappingRules,
  SPIDER_FARMER_HA_FUTURE_TOLERANCE_MS,
  SPIDER_FARMER_HA_STALE_MS,
  type PerTentWebhookKeyResolver,
  type SpiderFarmerHaEntityMapping,
} from "@/lib/spiderFarmerHaWebhookMappingRules";
import { normalizeWebhookIngestPayload } from "../../supabase/functions/sensor-ingest-webhook/webhookIngest";
import { buildStoredRow } from "../../supabase/functions/sensor-ingest-webhook/storageMapping";

const NOW = new Date("2026-12-31T18:10:00.000Z");
const CAPTURED = "2026-12-31T18:00:00.000Z";
const TENT_A = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1";
const TENT_B = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2";
const KEY_A = "synthetic-per-tent-key-a";
const KEY_B = "synthetic-per-tent-key-b";
const AUTH_USER = "99999999-aaaa-4bbb-8ccc-dddddddddddd";
/** Clearly synthetic PPFD unit for mock tests until a real unit is confirmed. */
const SYNTHETIC_PPFD_UNIT = "mock_ppfd";

const resolver: PerTentWebhookKeyResolver<string> = {
  resolveTent(key: string) {
    if (key === KEY_A) return { tentId: TENT_A };
    if (key === KEY_B) return { tentId: TENT_B };
    return null;
  },
};

function mappingFor(tentId: string): SpiderFarmerHaEntityMapping[] {
  return [
    {
      entityId: "sensor.mock_ggs_temperature",
      metric: "temperature_c",
      tentId,
      controllerLabel: "ggs-air-1",
      controllerModel: "standard-ggs",
    },
    {
      entityId: "sensor.mock_ggs_humidity",
      metric: "humidity_pct",
      tentId,
      controllerLabel: "ggs-air-1",
      controllerModel: "standard-ggs",
    },
    {
      entityId: "sensor.mock_ggs_vpd",
      metric: "vpd_kpa",
      tentId,
      controllerLabel: "ggs-air-1",
      controllerModel: "standard-ggs",
    },
    {
      entityId: "sensor.mock_ggs_co2",
      metric: "co2_ppm",
      tentId,
      controllerLabel: "ggs-air-1",
      controllerModel: "standard-ggs",
    },
    {
      entityId: "sensor.mock_ggs_ppfd",
      metric: "ppfd",
      tentId,
      controllerLabel: "ggs-air-1",
      controllerModel: "standard-ggs",
      ppfdUnit: SYNTHETIC_PPFD_UNIT,
    },
  ];
}

function entity(
  entityId: string,
  state: unknown,
  unit: string | null,
  lastUpdated: string | null = CAPTURED,
) {
  return {
    entity_id: entityId,
    state,
    unit_of_measurement: unit,
    last_updated: lastUpdated,
  };
}

function fullBody(extra: Record<string, unknown> = {}) {
  return {
    entities: [
      entity("sensor.mock_ggs_temperature", "77.0", "°F"),
      entity("sensor.mock_ggs_humidity", "55.0", "%"),
      entity("sensor.mock_ggs_vpd", "1.10", "kPa"),
      entity("sensor.mock_ggs_co2", "800", "ppm"),
      entity("sensor.mock_ggs_ppfd", "600", SYNTHETIC_PPFD_UNIT),
    ],
    ...extra,
  };
}

async function mapBody(
  body: unknown,
  key: string = KEY_A,
  mapping: readonly SpiderFarmerHaEntityMapping[] = mappingFor(TENT_A),
  keyResolver: PerTentWebhookKeyResolver<string> = resolver,
) {
  const parsed = SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(JSON.stringify(body));
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) throw new Error("expected parse success");
  return SpiderFarmerHaWebhookMappingRules.mapParsedPayload({
    parsed: parsed.payload,
    key,
    resolver: keyResolver,
    mapping,
    now: NOW,
    warnings: parsed.warnings,
  });
}

describe("Spider Farmer standard GGS HA webhook parser", () => {
  it("parses a full synthetic standard GGS packet and keeps last_updated", () => {
    const result = SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(
      JSON.stringify(fullBody()),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payload.entities).toHaveLength(5);
    expect(result.payload.entities[0]?.lastUpdated).toBe(CAPTURED);
    expect(result.payload.entities[0]?.state).toEqual({ kind: "number", value: 77 });
  });

  it("rejects malformed JSON, null, arrays, and non-object entities without throwing", () => {
    expect(SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload("{").ok).toBe(false);
    expect(SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload("null").ok).toBe(false);
    expect(SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload("[]").ok).toBe(false);
    expect(
      SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(JSON.stringify({ entities: [null] }))
        .ok,
    ).toBe(false);
    expect(SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(12).ok).toBe(false);
  });

  it("rejects oversize bodies and entity counts", () => {
    const huge = `{"entities":[],"pad":"${"x".repeat(SPIDER_FARMER_HA_MAX_BODY_BYTES)}"}`;
    expect(SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(huge).ok).toBe(false);
    const entities = Array.from({ length: SPIDER_FARMER_HA_MAX_ENTITIES + 1 }, (_, i) =>
      entity(`sensor.mock_ggs_${i}`, "1", "°C"),
    );
    expect(
      SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(JSON.stringify({ entities })).ok,
    ).toBe(false);
  });

  it("treats empty, unknown, and unavailable states as missing", () => {
    for (const state of ["", "unknown", "unavailable", "UNKNOWN"]) {
      const result = SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(
        JSON.stringify({ entities: [entity("sensor.mock_ggs_temperature", state, "°C")] }),
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.payload.entities[0]?.state).toEqual({ kind: "missing" });
    }
  });

  it("rejects a duplicate entity id so a later stale reading cannot erase a fresh one", async () => {
    const stale = new Date(NOW.getTime() - SPIDER_FARMER_HA_STALE_MS - 1000).toISOString();
    const result = SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(
      JSON.stringify({
        entities: [
          entity("sensor.mock_ggs_temperature", "22", "°C", CAPTURED),
          entity("sensor.mock_ggs_temperature", "21", "°C", stale),
        ],
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((error) => error.includes("duplicate entity_id"))).toBe(true);

    const mapped = await SpiderFarmerHaWebhookMappingRules.mapParsedPayload({
      parsed: {
        entities: [
          {
            entityId: "sensor.mock_ggs_temperature",
            state: { kind: "number", value: 22 },
            unit: "°C",
            lastUpdated: CAPTURED,
          },
          {
            entityId: "sensor.mock_ggs_temperature",
            state: { kind: "number", value: 21 },
            unit: "°C",
            lastUpdated: stale,
          },
        ],
        claimedTentId: null,
      },
      key: KEY_A,
      resolver,
      mapping: mappingFor(TENT_A),
      now: NOW,
    });
    expect(mapped.ok).toBe(false);
    if (mapped.ok) return;
    expect(mapped.errors.some((error) => error.includes("duplicate entity_id"))).toBe(true);
    expect(mapped.payloads).toEqual([]);
  });

  it("reports unknown keys and does not copy them into the parsed entities", () => {
    const result = SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(
      JSON.stringify({
        entities: [
          {
            ...entity("sensor.mock_ggs_temperature", "22", "°C"),
            friendly_name: "ignored",
          },
        ],
        user_id: "should-not-be-trusted",
        vendor: "spoofed",
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        "unknown key: user_id",
        "unknown key: vendor",
        "unknown entity key: friendly_name",
      ]),
    );
  });
});

describe("Spider Farmer standard GGS HA webhook mapper", () => {
  it("maps every supported air metric, converts 77.0 °F to 25 °C, and preserves capture time", async () => {
    const result = await mapBody(fullBody());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payloads).toHaveLength(1);
    const payload = result.payloads[0];
    expect(payload.tent_id).toBe(TENT_A);
    expect(payload.source).toBe("home_assistant_bridge");
    expect(payload.vendor).toBe("spider_farmer_ggs");
    expect(payload.captured_at).toBe(CAPTURED);
    expect(payload.captured_at).not.toBe(NOW.toISOString());
    expect(payload.metrics.temperature_c).toBe(25);
    expect(payload.metrics.humidity_pct).toBe(55);
    expect(payload.metrics.vpd_kpa).toBe(1.1);
    expect(payload.metrics.co2_ppm).toBe(800);
    expect(payload.metrics.ppfd).toBe(600);
    expect(payload.metadata.verdant_source).toBe("demo");
    expect(payload.metadata.confidence).toBe("demo");
    expect(payload.metadata.device_id).toBe("ggs-air-1");
    expect(payload.metadata.controller_model).toBe("standard-ggs");
  });

  it("resolves one per-tent key to exactly one tent, and a second key to a different tent", async () => {
    const first = await mapBody(fullBody(), KEY_A, mappingFor(TENT_A));
    const second = await mapBody(fullBody(), KEY_B, mappingFor(TENT_B));
    expect(first.ok && first.payloads[0]?.tent_id).toBe(TENT_A);
    expect(second.ok && second.payloads[0]?.tent_id).toBe(TENT_B);
  });

  it("rejects an unresolved per-tent key without throwing", async () => {
    const parsed = SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(
      JSON.stringify(fullBody()),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    await expect(
      SpiderFarmerHaWebhookMappingRules.mapParsedPayload({
        parsed: parsed.payload,
        key: "synthetic-unresolved-key",
        resolver,
        mapping: mappingFor(TENT_A),
        now: NOW,
      }),
    ).resolves.toMatchObject({ ok: false, payloads: [] });
  });

  it("rejects a resolver that throws, returns an invalid UUID, or returns more than one tent id", async () => {
    const parsed = SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(
      JSON.stringify(fullBody()),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const throwing: PerTentWebhookKeyResolver<string> = {
      resolveTent() {
        throw new Error("resolver failed");
      },
    };
    const invalid: PerTentWebhookKeyResolver<string> = {
      resolveTent() {
        return { tentId: "not-a-uuid" };
      },
    };
    const multi = {
      resolveTent() {
        return { tentId: TENT_A, extraTentId: TENT_B };
      },
    } as PerTentWebhookKeyResolver<string>;

    for (const keyResolver of [throwing, invalid, multi]) {
      const result = await SpiderFarmerHaWebhookMappingRules.mapParsedPayload({
        parsed: parsed.payload,
        key: KEY_A,
        resolver: keyResolver,
        mapping: mappingFor(TENT_A),
        now: NOW,
      });
      expect(result.ok).toBe(false);
      expect(result.payloads).toEqual([]);
    }
  });

  it("rejects a mismatching payload tent or mapping tent", async () => {
    const payloadMismatch = await mapBody(fullBody({ tent_id: TENT_B }));
    expect(payloadMismatch.ok).toBe(false);
    expect(payloadMismatch.payloads).toEqual([]);

    const mappingMismatch = await mapBody(fullBody(), KEY_A, mappingFor(TENT_B));
    expect(mappingMismatch.ok).toBe(false);
  });

  it("ignores spoofed user_id, vendor, and live-source fields, and never echoes the key", async () => {
    const result = await mapBody(
      fullBody({
        user_id: "00000000-0000-0000-0000-000000000000",
        vendor: "spoofed_vendor",
        source: "live",
        metadata: { verdant_source: "live", confidence: "live" },
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(KEY_A);
    expect(result.payloads[0]?.vendor).toBe("spider_farmer_ggs");
    expect(result.payloads[0]?.source).toBe("home_assistant_bridge");
    expect(result.payloads[0]?.metadata.verdant_source).toBe("demo");
    expect(result.payloads[0]?.metadata.confidence).toBe("demo");
    expect(serialized).not.toContain("00000000-0000-0000-0000-000000000000");
  });

  it("maps a partial packet and keeps a valid humidity zero", async () => {
    const result = await mapBody({
      entities: [
        entity("sensor.mock_ggs_temperature", "22.0", "°C"),
        entity("sensor.mock_ggs_humidity", "0", "%"),
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payloads[0]?.metrics).toEqual({ temperature_c: 22, humidity_pct: 0 });
  });

  it("drops missing units, wrong units, trailing-unit strings, booleans, and out-of-range values", async () => {
    const result = await mapBody({
      entities: [
        entity("sensor.mock_ggs_temperature", "22", null),
        entity("sensor.mock_ggs_humidity", "55", "percent"),
        entity("sensor.mock_ggs_vpd", "1.1 kPa", "kPa"),
        entity("sensor.mock_ggs_co2", true, "ppm"),
        entity("sensor.mock_ggs_ppfd", "9000", SYNTHETIC_PPFD_UNIT),
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payloads).toEqual([]);
    expect(result.warnings.join(" ")).toMatch(
      /missing unit|unsupported unit|rejected value|out of range/,
    );
  });

  it("drops unknown entities and control entities with a warning", async () => {
    const result = await mapBody({
      entities: [
        entity("sensor.mock_ggs_temperature", "22", "°C"),
        entity("sensor.mock_unknown_air", "1", "°C"),
        entity("switch.mock_ggs_light", "on", null),
        entity("fan.mock_ggs_fan", "on", null),
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payloads[0]?.metrics).toEqual({ temperature_c: 22 });
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        "unknown entity: sensor.mock_unknown_air",
        "dropped non-sensor entity: switch.mock_ggs_light",
        "dropped non-sensor entity: fan.mock_ggs_fan",
      ]),
    );
  });

  it("rejects duplicate metric mapping", async () => {
    const mapping = mappingFor(TENT_A);
    mapping.push({
      entityId: "sensor.mock_ggs_temperature_b",
      metric: "temperature_c",
      tentId: TENT_A,
      controllerLabel: "ggs-air-1",
    });
    const result = await mapBody(fullBody(), KEY_A, mapping);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain("duplicate metric mapping");
  });

  it("keeps a reading at exactly 15 minutes fresh and treats anything older as stale diagnostics", async () => {
    const freshAt = new Date(NOW.getTime() - SPIDER_FARMER_HA_STALE_MS).toISOString();
    const staleAt = new Date(NOW.getTime() - SPIDER_FARMER_HA_STALE_MS - 1).toISOString();

    const fresh = await mapBody({
      entities: [entity("sensor.mock_ggs_temperature", "22", "°C", freshAt)],
    });
    expect(fresh.ok).toBe(true);
    if (!fresh.ok) return;
    expect(fresh.payloads[0]?.captured_at).toBe(freshAt);
    expect(fresh.stale).toEqual([]);

    const stale = await mapBody({
      entities: [entity("sensor.mock_ggs_temperature", "22", "°C", staleAt)],
    });
    expect(stale.ok).toBe(true);
    if (!stale.ok) return;
    expect(stale.payloads).toEqual([]);
    expect(stale.stale).toHaveLength(1);
    expect(stale.stale[0]?.capturedAt).toBe(staleAt);
  });

  it("accepts a timestamp exactly 5 minutes in the future and rejects anything later", async () => {
    const accepted = new Date(NOW.getTime() + SPIDER_FARMER_HA_FUTURE_TOLERANCE_MS).toISOString();
    const rejected = new Date(
      NOW.getTime() + SPIDER_FARMER_HA_FUTURE_TOLERANCE_MS + 1,
    ).toISOString();

    const ok = await mapBody({
      entities: [entity("sensor.mock_ggs_temperature", "22", "°C", accepted)],
    });
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.payloads[0]?.captured_at).toBe(accepted);

    const bad = await mapBody({
      entities: [entity("sensor.mock_ggs_temperature", "22", "°C", rejected)],
    });
    expect(bad.ok).toBe(true);
    if (!bad.ok) return;
    expect(bad.payloads).toEqual([]);
    expect(
      bad.warnings.some((warning) => warning.includes("timestamp too far in the future")),
    ).toBe(true);
  });

  it("rejects impossible calendar dates and keeps a real leap day unchanged", async () => {
    const rejected = ["2026-02-30T18:00:00Z", "2026-02-29T18:00:00Z", "2026-04-31T18:00:00Z"];
    for (const stamp of rejected) {
      const result = await mapBody({
        entities: [entity("sensor.mock_ggs_temperature", "22", "°C", stamp)],
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.payloads).toEqual([]);
      expect(result.warnings.some((warning) => warning.includes("malformed timestamp"))).toBe(true);
      expect(JSON.stringify(result)).not.toContain(stamp);
    }

    const leap = "2024-02-29T18:00:00Z";
    const parsed = SpiderFarmerHaWebhookParser.parseSpiderFarmerHaPayload(
      JSON.stringify({
        entities: [entity("sensor.mock_ggs_temperature", "22", "°C", leap)],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.payload.entities[0]?.lastUpdated).toBe(leap);
    const accepted = await SpiderFarmerHaWebhookMappingRules.mapParsedPayload({
      parsed: parsed.payload,
      key: KEY_A,
      resolver,
      mapping: mappingFor(TENT_A),
      now: new Date("2024-02-29T18:05:00.000Z"),
    });
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;
    expect(accepted.payloads).toHaveLength(1);
    expect(accepted.payloads[0]?.captured_at).toBe(leap);
  });

  it("rejects missing, naive, and malformed timestamps and never substitutes now", async () => {
    for (const stamp of [null, "2026-12-31T18:00:00", "not-a-time"]) {
      const result = await mapBody({
        entities: [entity("sensor.mock_ggs_temperature", "22", "°C", stamp)],
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.payloads).toEqual([]);
      expect(JSON.stringify(result)).not.toContain(NOW.toISOString());
    }
  });

  it("groups readings that share a timestamp and splits readings with different timestamps", async () => {
    const later = "2026-12-31T18:01:00.000Z";
    const result = await mapBody({
      entities: [
        entity("sensor.mock_ggs_temperature", "22", "°C", CAPTURED),
        entity("sensor.mock_ggs_humidity", "50", "%", later),
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payloads).toHaveLength(2);
    expect(result.payloads[0]?.captured_at).toBe(CAPTURED);
    expect(result.payloads[1]?.captured_at).toBe(later);
  });

  it("regression: a naive mapper that used receive time or treated unavailable as zero would fail this case", async () => {
    const result = await mapBody({
      entities: [
        entity("sensor.mock_ggs_temperature", "77.0", "°F", CAPTURED),
        entity("sensor.mock_ggs_humidity", "unavailable", "%", CAPTURED),
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payloads).toHaveLength(1);
    expect(result.payloads[0]?.captured_at).toBe(CAPTURED);
    expect(result.payloads[0]?.metrics.temperature_c).toBe(25);
    expect(result.payloads[0]?.metrics.humidity_pct).toBeUndefined();
    expect(result.payloads[0]?.metadata.verdant_source).toBe("demo");
  });

  it("passes every mapper output through the existing webhook normalizer and stores demo rows", async () => {
    const result = await mapBody(fullBody());
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    for (const payload of result.payloads) {
      const normalized = normalizeWebhookIngestPayload(payload, { now: NOW });
      expect(normalized.ok).toBe(true);
      expect(normalized.errors).toEqual([]);
      expect(normalized.rows.length).toBeGreaterThan(0);
      for (const row of normalized.rows) {
        const stored = buildStoredRow({
          row,
          userId: AUTH_USER,
          idempotencyKey: null,
          now: NOW,
        });
        expect(stored.source).toBe("demo");
        expect(stored.user_id).toBe(AUTH_USER);
        const raw = stored.raw_payload as Record<string, unknown>;
        expect(raw.vendor).toBe("spider_farmer_ggs");
        const metadata = raw.metadata as Record<string, unknown>;
        expect(metadata.transport_source).toBe("home_assistant_bridge");
        expect(metadata.verdant_source).toBe("demo");
      }
    }
  });
});
