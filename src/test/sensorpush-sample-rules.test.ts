import { describe, expect, it } from "vitest";

import { verifyBridgeRequest } from "@/lib/piIngestAuthRules";
import {
  toExternalSensorIngestPayload,
  validatePiIngestRequestEnvelope,
} from "@/lib/piIngestRequestRules";
import { normalizeIngestPayload } from "@/lib/sensorIngestNormalizationRules";
import {
  buildSensorPushEnvelopes,
  buildSensorPushSamplesRequestBody,
  nextSensorPushCursor,
  parseSensorPushBridgeConfig,
  parseSensorPushSamplesResponse,
  sensorPushDeviceId,
  piIngestSigningPath,
  signSensorPushEnvelope,
  type SensorPushSample,
} from "@/lib/sensorPushSampleRules";

const NOW = new Date("2026-12-04T21:00:00.000Z");
const BRAVO = "604edf84-1040-40e2-a31e-cf67640a981e";
const SENSOR = "16824091.12345678901234567";
// Fixture values are built at runtime so no literal looks like a credential.
const FIXTURE_HMAC_KEY = ["fixture", "hmac", "key"].join("-");
const FIXTURE_LOGIN = ["fixture", "login", "value"].join("-");

function response(samples: unknown[], extra: Record<string, unknown> = {}) {
  return { sensors: { [SENSOR]: samples }, truncated: false, status: "OK", ...extra };
}

function sample(overrides: Partial<SensorPushSample> = {}): SensorPushSample {
  return {
    sensorId: SENSOR,
    observed: "2026-12-04T20:55:00.000Z",
    temperatureF: 77,
    humidityPct: 60,
    vpdKpa: 1.27,
    dewpointF: 62.3,
    barometricPressureInHg: 29.1,
    ...overrides,
  };
}

describe("parseSensorPushSamplesResponse", () => {
  it("reads vendor fields, canonicalizes observed and sorts oldest first", () => {
    const parsed = parseSensorPushSamplesResponse(
      response([
        { observed: "2026-12-04T20:56:00Z", temperature: 78, humidity: 61 },
        {
          observed: "2026-12-04T20:55:00.000Z",
          temperature: 77,
          humidity: 60,
          vpd: 1.27,
          dewpoint: 62.3,
          barometric_pressure: 29.1,
        },
      ]),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.samples.map((s) => s.observed)).toEqual([
      "2026-12-04T20:55:00.000Z",
      "2026-12-04T20:56:00.000Z",
    ]);
    expect(parsed.value.samples[0]).toEqual(sample());
    expect(parsed.value.samples[1].vpdKpa).toBeNull();
  });

  it("keeps a missing or non-numeric value as null, never 0", () => {
    const parsed = parseSensorPushSamplesResponse(
      response([{ observed: "2026-12-04T20:55:00Z", temperature: "77", humidity: null }]),
    );
    expect(parsed.ok && parsed.value.samples[0].temperatureF).toBeNull();
    expect(parsed.ok && parsed.value.samples[0].humidityPct).toBeNull();
  });

  it("fails closed on shapes it does not know", () => {
    expect(parseSensorPushSamplesResponse(null).ok).toBe(false);
    expect(parseSensorPushSamplesResponse({ sensors: [] }).ok).toBe(false);
    expect(parseSensorPushSamplesResponse({ sensors: { a: "x" } }).ok).toBe(false);
  });

  it("treats an empty account response as no samples", () => {
    const parsed = parseSensorPushSamplesResponse({ status: "OK", total_samples: 0 });
    expect(parsed).toEqual({ ok: true, value: { samples: [], truncated: false, lastTime: null } });
  });

  it("rejects a response with no sensors unless its status is OK", () => {
    expect(parseSensorPushSamplesResponse({}).ok).toBe(false);
    expect(parseSensorPushSamplesResponse({ status: "ERROR" }).ok).toBe(false);
  });
});

describe("buildSensorPushEnvelopes", () => {
  it("builds a pi_bridge envelope the edge validator accepts, at the observed time", () => {
    const plan = buildSensorPushEnvelopes({ samples: [sample()], tentId: BRAVO, now: NOW });
    expect(plan.skipped).toEqual([]);
    expect(plan.envelopes).toHaveLength(1);
    const env = plan.envelopes[0];
    expect(env).toMatchObject({
      tent_id: BRAVO,
      device_id: sensorPushDeviceId(SENSOR),
      captured_at: "2026-12-04T20:55:00.000Z",
      source: "pi_bridge",
    });
    expect("user_id" in env).toBe(false);
    expect(validatePiIngestRequestEnvelope(env, { now: NOW }).ok).toBe(true);
  });

  it("sends °F and % as reported, leaves VPD to the server, and keeps vendor extras in raw", () => {
    const env = buildSensorPushEnvelopes({ samples: [sample()], tentId: BRAVO, now: NOW })
      .envelopes[0];
    expect(env.readings).toEqual([
      { metric: "temperature_c", value: 77, unit: "f" },
      { metric: "humidity_pct", value: 60, unit: "%" },
    ]);
    expect(env.raw).toMatchObject({
      vendor: "sensorpush",
      sensor_id: SENSOR,
      vendor_vpd_kpa: 1.27,
      dewpoint_f: 62.3,
      barometric_pressure_inhg: 29.1,
    });
  });

  it("normalizes to 25 °C and derives VPD once on the server path", () => {
    const env = buildSensorPushEnvelopes({ samples: [sample()], tentId: BRAVO, now: NOW })
      .envelopes[0];
    const validated = validatePiIngestRequestEnvelope(env, { now: NOW });
    if (!validated.ok) throw new Error("expected valid envelope");
    const normalized = normalizeIngestPayload(toExternalSensorIngestPayload(validated.envelope), {
      now: NOW,
    });
    expect(normalized.ok).toBe(true);
    const byMetric = Object.fromEntries(normalized.rows.map((r) => [r.metric, r.value]));
    expect(byMetric.temperature_c).toBeCloseTo(25, 5);
    expect(byMetric.humidity_pct).toBe(60);
    expect(normalized.rows.filter((r) => r.metric === "vpd_kpa")).toHaveLength(1);
    expect(normalized.rows.every((r) => r.captured_at === "2026-12-04T20:55:00.000Z")).toBe(true);
  });

  it("drops out-of-range or missing values instead of sending them", () => {
    const plan = buildSensorPushEnvelopes({
      samples: [
        sample({ observed: "2026-12-04T20:50:00.000Z", temperatureF: 140, humidityPct: 101 }),
        sample({ observed: "2026-12-04T20:51:00.000Z", temperatureF: null, humidityPct: -1 }),
        sample({ observed: "2026-12-04T20:52:00.000Z", temperatureF: 13, humidityPct: 50 }),
      ],
      tentId: BRAVO,
      now: NOW,
    });
    expect(plan.skipped).toEqual([
      { observed: "2026-12-04T20:50:00.000Z", reason: "no_usable_readings" },
      { observed: "2026-12-04T20:51:00.000Z", reason: "no_usable_readings" },
    ]);
    expect(plan.envelopes).toHaveLength(1);
    expect(plan.envelopes[0].readings).toEqual([{ metric: "humidity_pct", value: 50, unit: "%" }]);
  });

  it("keeps humidity on the 0 or 100 rail, marked degraded, in its own envelope", () => {
    const plan = buildSensorPushEnvelopes({
      samples: [
        sample({ observed: "2026-12-04T20:50:00.000Z", humidityPct: 100 }),
        sample({ observed: "2026-12-04T20:51:00.000Z", humidityPct: 0 }),
      ],
      tentId: BRAVO,
      now: NOW,
    });
    // Each railed sample yields a temperature envelope and a humidity-only one.
    expect(
      plan.envelopes.map((e) => (e.readings as Array<{ metric: string }>).map((r) => r.metric)),
    ).toEqual([["temperature_c"], ["humidity_pct"], ["temperature_c"], ["humidity_pct"]]);
    for (const env of plan.envelopes) {
      const rh = (env.readings as Array<{ metric: string; quality?: string }>).find(
        (r) => r.metric === "humidity_pct",
      );
      if (rh) expect(rh.quality).toBe("degraded");
      expect(validatePiIngestRequestEnvelope(env, { now: NOW }).ok).toBe(true);
    }
  });

  it("never lets the server derive VPD from a railed humidity", () => {
    const plan = buildSensorPushEnvelopes({
      samples: [sample({ humidityPct: 100 })],
      tentId: BRAVO,
      now: NOW,
    });
    for (const env of plan.envelopes) {
      const validated = validatePiIngestRequestEnvelope(env, { now: NOW });
      if (!validated.ok) throw new Error("expected valid envelope");
      const normalized = normalizeIngestPayload(toExternalSensorIngestPayload(validated.envelope), {
        now: NOW,
      });
      expect(normalized.ok).toBe(true);
      expect(normalized.rows.filter((r) => r.metric === "vpd_kpa")).toEqual([]);
    }
  });

  it("skips samples with a bad or future observed time", () => {
    const plan = buildSensorPushEnvelopes({
      samples: [
        sample({ observed: "not-a-date" }),
        sample({ observed: "2026-12-04T21:06:00.000Z" }),
        sample({ observed: "2026-12-04T21:04:00.000Z" }),
      ],
      tentId: BRAVO,
      now: NOW,
    });
    expect(plan.skipped.map((s) => s.reason)).toEqual(["invalid_observed", "observed_in_future"]);
    expect(plan.envelopes.map((e) => e.captured_at)).toEqual(["2026-12-04T21:04:00.000Z"]);
  });

  it("is deterministic, so a replayed sample produces the identical envelope", () => {
    const a = buildSensorPushEnvelopes({ samples: [sample()], tentId: BRAVO, now: NOW });
    const b = buildSensorPushEnvelopes({ samples: [sample()], tentId: BRAVO, now: NOW });
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});

describe("signSensorPushEnvelope", () => {
  const url = "https://example.supabase.co/functions/v1/pi-ingest-readings";
  const credential = {
    bridgeId: "bridge-bravo",
    secret: FIXTURE_HMAC_KEY,
    ownerUserId: "owner-1",
    allowedTentIds: [BRAVO],
    isActive: true,
  };

  async function verify(
    body: string,
    headers: Readonly<Record<string, string>>,
    path = "/pi-ingest-readings",
  ) {
    return verifyBridgeRequest(
      {
        bridgeId: headers["x-bridge-id"],
        signature: headers["x-bridge-signature"],
        timestamp: headers["x-bridge-timestamp"],
        method: "POST",
        // The path the deployed function sees: the gateway strips /functions/v1.
        path,
        rawBody: body,
        tentId: BRAVO,
        now: NOW.getTime(),
      },
      [credential],
    );
  }

  it("produces headers the server's bridge verifier accepts, and a tampered body fails", async () => {
    const env = buildSensorPushEnvelopes({ samples: [sample()], tentId: BRAVO, now: NOW })
      .envelopes[0];
    const signed = await signSensorPushEnvelope({
      envelope: env,
      ingestUrl: url,
      bridgeId: credential.bridgeId,
      bridgeSecret: FIXTURE_HMAC_KEY,
      now: NOW,
    });
    expect(signed.headers["x-bridge-timestamp"]).toBe(NOW.toISOString());
    expect((await verify(signed.body, signed.headers)).ok).toBe(true);
    expect((await verify(signed.body.replace(":77", ":78"), signed.headers)).ok).toBe(false);
  });

  it("signs the path the deployed function verifies, for both Supabase URL forms", async () => {
    expect(piIngestSigningPath(url)).toBe("/pi-ingest-readings");
    expect(piIngestSigningPath("https://example.functions.supabase.co/pi-ingest-readings")).toBe(
      "/pi-ingest-readings",
    );
    const env = buildSensorPushEnvelopes({ samples: [sample()], tentId: BRAVO, now: NOW })
      .envelopes[0];
    for (const ingestUrl of [url, "https://example.functions.supabase.co/pi-ingest-readings"]) {
      const signed = await signSensorPushEnvelope({
        envelope: env,
        ingestUrl,
        bridgeId: credential.bridgeId,
        bridgeSecret: FIXTURE_HMAC_KEY,
        now: NOW,
      });
      expect((await verify(signed.body, signed.headers, "/pi-ingest-readings")).ok).toBe(true);
    }
  });
});

describe("cursor and request body", () => {
  it("advances to the newest observed sample and never moves backwards", () => {
    const parsed = parseSensorPushSamplesResponse(
      response([
        { observed: "2026-12-04T20:55:00Z", temperature: 77 },
        { observed: "2026-12-04T20:57:00Z", temperature: 77 },
      ]),
    );
    if (!parsed.ok) throw new Error("parse failed");
    expect(
      nextSensorPushCursor({
        previous: "2026-12-04T20:30:00.000Z",
        parsed: parsed.value,
        now: NOW,
      }),
    ).toBe("2026-12-04T20:57:00.000Z");
    expect(
      nextSensorPushCursor({
        previous: "2026-12-04T21:00:00.000Z",
        parsed: parsed.value,
        now: NOW,
      }),
    ).toBe("2026-12-04T21:00:00.000Z");
  });

  it("continues from last_time when the response is truncated", () => {
    const parsed = parseSensorPushSamplesResponse(
      response([{ observed: "2026-12-04T20:55:00Z", temperature: 77 }], {
        truncated: true,
        last_time: "2026-12-04T20:58:00Z",
      }),
    );
    if (!parsed.ok) throw new Error("parse failed");
    expect(
      nextSensorPushCursor({
        previous: "2026-12-04T20:30:00.000Z",
        parsed: parsed.value,
        now: NOW,
      }),
    ).toBe("2026-12-04T20:58:00.000Z");
  });

  it("ignores a future time so it cannot skip later readings", () => {
    const parsed = parseSensorPushSamplesResponse(
      response(
        [
          { observed: "2026-12-04T20:55:00Z", temperature: 77 },
          { observed: "2027-06-01T00:00:00Z", temperature: 77 },
        ],
        { truncated: true, last_time: "2027-06-01T00:00:00Z" },
      ),
    );
    if (!parsed.ok) throw new Error("parse failed");
    const cursor = nextSensorPushCursor({
      previous: "2026-12-04T20:30:00.000Z",
      parsed: parsed.value,
      now: NOW,
    });
    expect(cursor).toBe("2026-12-04T20:55:00.000Z");
    // The next poll still asks from before the next normal reading.
    expect(Date.parse(cursor)).toBeLessThan(Date.parse("2026-12-04T21:05:00.000Z"));
  });

  it("does not advance past now for a sample only minutes ahead", () => {
    // NOW is 21:00. A 21:04 sample is inside the send tolerance, but the next
    // poll must still start by 21:00 so 21:01 to 21:03 are fetched.
    const parsed = parseSensorPushSamplesResponse(
      response([
        { observed: "2026-12-04T20:58:00Z", temperature: 77 },
        { observed: "2026-12-04T21:04:00Z", temperature: 77 },
      ]),
    );
    if (!parsed.ok) throw new Error("parse failed");
    expect(
      nextSensorPushCursor({
        previous: "2026-12-04T20:30:00.000Z",
        parsed: parsed.value,
        now: NOW,
      }),
    ).toBe("2026-12-04T20:58:00.000Z");
  });

  it("asks for one sensor from a start time with the documented measures list", () => {
    // SensorPush's SamplesRequest documents `measures` as an array of names.
    expect(
      buildSensorPushSamplesRequestBody({
        sensorId: SENSOR,
        startTime: "2026-12-04T20:30:00.000Z",
        limit: 20,
      }),
    ).toEqual({
      sensors: [SENSOR],
      startTime: "2026-12-04T20:30:00.000Z",
      limit: 20,
      measures: ["temperature", "humidity", "vpd", "dewpoint", "barometric_pressure"],
    });
  });
});

describe("parseSensorPushBridgeConfig", () => {
  const live: Record<string, string> = {
    SENSORPUSH_EMAIL: "grower@example.com",
    SENSORPUSH_PASSWORD: FIXTURE_LOGIN,
    SENSORPUSH_SENSOR_ID: SENSOR,
    VERDANT_TENT_ID: BRAVO,
    VERDANT_PI_INGEST_URL: "https://example.supabase.co/functions/v1/pi-ingest-readings",
    VERDANT_BRIDGE_ID: "bridge-bravo",
    VERDANT_BRIDGE_SECRET: FIXTURE_HMAC_KEY,
  };

  it("accepts a complete live config with defaults", () => {
    const r = parseSensorPushBridgeConfig(live, "live");
    expect(r.ok && r.config.pollIntervalMs).toBe(300000);
    expect(r.ok && r.config.backfillMinutes).toBe(30);
  });

  it("needs only the sign-in for --list-sensors", () => {
    const r = parseSensorPushBridgeConfig(
      { SENSORPUSH_EMAIL: live.SENSORPUSH_EMAIL, SENSORPUSH_PASSWORD: FIXTURE_LOGIN },
      "list-sensors",
    );
    expect(r.ok).toBe(true);
  });

  it("names missing variables without echoing any secret value", () => {
    const r = parseSensorPushBridgeConfig(
      { ...live, VERDANT_BRIDGE_SECRET: "", VERDANT_PI_INGEST_URL: "http://x/other" },
      "live",
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toContain("VERDANT_BRIDGE_SECRET is required");
    expect(r.errors.join(" ")).toMatch(/must be an https URL/);
    expect(r.errors.join(" ")).not.toContain(FIXTURE_LOGIN);
  });

  it("refuses a poll interval faster than two minutes", () => {
    const r = parseSensorPushBridgeConfig(
      { ...live, SENSORPUSH_POLL_INTERVAL_MS: "60000" },
      "live",
    );
    expect(r.ok).toBe(false);
  });
});
