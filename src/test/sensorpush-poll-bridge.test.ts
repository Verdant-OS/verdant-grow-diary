/**
 * Orchestration tests for scripts/sensorpush-poll-bridge.ts. No network:
 * fetch, clock, sleep and log are injected.
 */
import { describe, expect, it } from "vitest";

import {
  ACCESS_TOKEN_TTL_MS,
  MAX_PAGES_PER_CYCLE,
  createSensorPushBridge,
  type SensorPushBridgeDeps,
} from "../../scripts/sensorpush-poll-bridge";
import {
  SENSORPUSH_API_BASE_URL,
  SENSORPUSH_MIN_REQUEST_INTERVAL_MS,
  type SensorPushBridgeConfig,
} from "@/lib/sensorPushSampleRules";

const BRAVO = "604edf84-1040-40e2-a31e-cf67640a981e";
const SENSOR = "16824091.12345678901234567";
const INGEST = "https://example.test/functions/v1/pi-ingest-readings";
// Built at runtime so no literal looks like a credential.
const FIXTURE_SECRET = ["fixture", "hmac", "key"].join("-");
const FIXTURE_LOGIN = ["fixture", "login", "value"].join("-");
const START = "2026-12-04T20:30:00.000Z";

const CONFIG: SensorPushBridgeConfig = {
  email: "grower@example.test",
  password: FIXTURE_LOGIN,
  sensorId: SENSOR,
  ingestUrl: INGEST,
  bridgeId: "bridge-1",
  bridgeSecret: FIXTURE_SECRET,
  tentId: BRAVO,
  pollIntervalMs: 300_000,
  backfillMinutes: 30,
};

interface Harness {
  deps: SensorPushBridgeDeps;
  calls: Array<{ url: string; body: string; auth: string | null; at: number }>;
  sleeps: number[];
  logs: string[];
  advance: (ms: number) => void;
}

function harness(opts: {
  samples?: unknown[];
  /** Page from a request body, for paging tests. */
  samplesFor?: (body: { startTime: string; limit: number }) => unknown[];
  ingestStatus?: number;
  startMs?: number;
}): Harness {
  let clock = opts.startMs ?? Date.parse("2026-12-04T21:00:00.000Z");
  let tokenCount = 0;
  const calls: Harness["calls"] = [];
  const sleeps: number[] = [];
  const logs: string[] = [];
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  const deps: SensorPushBridgeDeps = {
    now: () => new Date(clock),
    sleep: async (ms) => {
      sleeps.push(ms);
      clock += ms;
    },
    log: (msg) => logs.push(msg),
    fetch: async (url, init) => {
      const headers = (init.headers ?? {}) as Record<string, string>;
      calls.push({
        url,
        body: String(init.body ?? ""),
        auth: headers.authorization ?? null,
        at: clock,
      });
      if (url === `${SENSORPUSH_API_BASE_URL}/oauth/authorize`)
        return json({ authorization: "code" });
      if (url === `${SENSORPUSH_API_BASE_URL}/oauth/accesstoken`) {
        tokenCount += 1;
        return json({ accesstoken: `token-${tokenCount}` });
      }
      if (url === `${SENSORPUSH_API_BASE_URL}/devices/sensors`) {
        return json({ [SENSOR]: { name: "Bravo HTP.xw" } });
      }
      if (url === `${SENSORPUSH_API_BASE_URL}/samples`) {
        const page = opts.samplesFor
          ? opts.samplesFor(JSON.parse(String(init.body)))
          : (opts.samples ?? []);
        return json({ sensors: { [SENSOR]: page }, truncated: false, status: "OK" });
      }
      if (url === INGEST) {
        const status = opts.ingestStatus ?? 200;
        return json(
          status === 200 ? { ok: true, inserted: 2, rejected: 0 } : { ok: false },
          status,
        );
      }
      throw new Error(`unexpected fetch ${url}`);
    },
  };
  return { deps, calls, sleeps, logs, advance: (ms) => (clock += ms) };
}

const SAMPLES = [
  { observed: "2026-12-04T20:55:00Z", temperature: 77, humidity: 60 },
  { observed: "2026-12-04T20:57:00Z", temperature: 77.4, humidity: 61 },
];

describe("sensorpush bridge orchestration", () => {
  it("dry-run reads SensorPush but never posts to Verdant", async () => {
    const h = harness({ samples: SAMPLES });
    const bridge = createSensorPushBridge(CONFIG, "dry-run", h.deps);
    const cursor = await bridge.pollOnce(START);
    expect(h.calls.some((c) => c.url === INGEST)).toBe(false);
    expect(h.logs.filter((l) => l.startsWith("dry-run"))).toHaveLength(2);
    expect(cursor).toBe("2026-12-04T20:57:00.000Z");
  });

  it("live mode posts one signed envelope per sample", async () => {
    const h = harness({ samples: SAMPLES });
    const bridge = createSensorPushBridge(CONFIG, "live", h.deps);
    await bridge.pollOnce(START);
    expect(h.calls.filter((c) => c.url === INGEST)).toHaveLength(2);
  });

  it("spaces every SensorPush request at least the minimum interval apart", async () => {
    const h = harness({ samples: SAMPLES });
    const bridge = createSensorPushBridge(CONFIG, "dry-run", h.deps);
    await bridge.pollOnce(START);
    const vendor = h.calls.filter((c) => c.url.startsWith(SENSORPUSH_API_BASE_URL));
    expect(vendor.map((c) => c.url.replace(SENSORPUSH_API_BASE_URL, ""))).toEqual([
      "/oauth/authorize",
      "/oauth/accesstoken",
      "/samples",
    ]);
    for (let i = 1; i < vendor.length; i++) {
      expect(vendor[i].at - vendor[i - 1].at).toBeGreaterThanOrEqual(
        SENSORPUSH_MIN_REQUEST_INTERVAL_MS,
      );
    }
  });

  it("reuses the access token, sends it bare, and signs in again after the TTL or a reset", async () => {
    const h = harness({ samples: [] });
    const bridge = createSensorPushBridge(CONFIG, "dry-run", h.deps);
    await bridge.pollOnce(START);
    await bridge.pollOnce(START);
    const samplesCalls = () => h.calls.filter((c) => c.url.endsWith("/samples"));
    expect(samplesCalls().map((c) => c.auth)).toEqual(["token-1", "token-1"]);
    expect(h.calls.filter((c) => c.url.endsWith("/oauth/accesstoken"))).toHaveLength(1);

    h.advance(ACCESS_TOKEN_TTL_MS);
    await bridge.pollOnce(START);
    expect(samplesCalls().at(-1)?.auth).toBe("token-2");

    bridge.resetToken();
    await bridge.pollOnce(START);
    expect(samplesCalls().at(-1)?.auth).toBe("token-3");
  });

  it("throws and keeps the cursor when Verdant rejects the ingest", async () => {
    const h = harness({ samples: SAMPLES, ingestStatus: 500 });
    const bridge = createSensorPushBridge(CONFIG, "live", h.deps);
    let cursor = START;
    await expect(
      (async () => {
        cursor = await bridge.pollOnce(cursor);
      })(),
    ).rejects.toThrow(/HTTP 500/);
    expect(cursor).toBe(START);
  });

  it("never logs the SensorPush password, access token or bridge secret", async () => {
    const h = harness({ samples: SAMPLES });
    const bridge = createSensorPushBridge(CONFIG, "live", h.deps);
    await bridge.pollOnce(START);
    const all = h.logs.join("\n");
    expect(all).not.toContain(FIXTURE_LOGIN);
    expect(all).not.toContain(FIXTURE_SECRET);
    expect(all).not.toContain("token-1");
  });

  it("does not move the cursor past the read time when posting is slow", async () => {
    // Read at 21:00; one sample is stamped 21:04 (inside the 5-minute send
    // tolerance). Even if posting took 10 minutes, the next poll must start
    // no later than 21:00 so readings from 21:01 to 21:03 are still fetched.
    const h = harness({
      samples: [
        { observed: "2026-12-04T20:58:00Z", temperature: 77, humidity: 60 },
        { observed: "2026-12-04T21:04:00Z", temperature: 77, humidity: 60 },
      ],
    });
    const slowDeps: SensorPushBridgeDeps = {
      ...h.deps,
      fetch: async (url, init) => {
        const res = await h.deps.fetch(url, init);
        if (url === INGEST) h.advance(5 * 60_000);
        return res;
      },
    };
    const bridge = createSensorPushBridge(CONFIG, "live", slowDeps);
    const cursor = await bridge.pollOnce(START);
    const readAt = h.calls.find((c) => c.url.endsWith("/samples"))?.at as number;
    expect(Date.parse(cursor)).toBeLessThanOrEqual(readAt);
    expect(cursor).toBe("2026-12-04T20:58:00.000Z");
    // The 21:04 sample was still sent.
    expect(h.calls.filter((c) => c.url === INGEST)).toHaveLength(2);
  });

  it("lists sensors by id and name", async () => {
    const h = harness({});
    const bridge = createSensorPushBridge(CONFIG, "list-sensors", h.deps);
    expect(await bridge.listSensors()).toEqual([{ id: SENSOR, name: "Bravo HTP.xw" }]);
  });

  describe("pollCycle", () => {
    // One sample a minute from 20:00 to 20:49 (50 samples). SensorPush pages
    // from the oldest sample at or after startTime, up to `limit`.
    const series = Array.from({ length: 50 }, (_, i) => ({
      observed: new Date(Date.parse("2026-12-04T20:00:00Z") + i * 60_000).toISOString(),
      temperature: 77,
      humidity: 60,
    }));
    const pageFrom = (body: { startTime: string; limit: number }) =>
      series
        .filter((x) => Date.parse(x.observed) >= Date.parse(body.startTime))
        .slice(0, body.limit);

    it("drains full pages until caught up instead of waiting a whole interval", async () => {
      const h = harness({ samplesFor: pageFrom });
      const bridge = createSensorPushBridge(CONFIG, "dry-run", h.deps);
      const result = await bridge.pollCycle("2026-12-04T19:59:00.000Z");
      expect(result.error).toBeNull();
      expect(result.cursor).toBe("2026-12-04T20:49:00.000Z");
      // 20 + 20 (one overlap) + the rest, then a short page ends the cycle.
      expect(result.pages).toBe(3);
      const vendor = h.calls.filter((c) => c.url.startsWith(SENSORPUSH_API_BASE_URL));
      for (let i = 1; i < vendor.length; i++) {
        expect(vendor[i].at - vendor[i - 1].at).toBeGreaterThanOrEqual(
          SENSORPUSH_MIN_REQUEST_INTERVAL_MS,
        );
      }
    });

    it("stops after one page when SensorPush has nothing more", async () => {
      const h = harness({ samples: SAMPLES });
      const bridge = createSensorPushBridge(CONFIG, "dry-run", h.deps);
      const result = await bridge.pollCycle(START);
      expect(result).toEqual({ cursor: "2026-12-04T20:57:00.000Z", pages: 1, error: null });
    });

    it("stops when a full page does not move the cursor", async () => {
      const same = Array.from({ length: 20 }, () => ({
        observed: "2026-12-04T20:55:00Z",
        temperature: 77,
        humidity: 60,
      }));
      const h = harness({ samples: same });
      const bridge = createSensorPushBridge(CONFIG, "dry-run", h.deps);
      const result = await bridge.pollCycle(START);
      expect(result.pages).toBe(2);
      expect(result.cursor).toBe("2026-12-04T20:55:00.000Z");
    });

    it("caps the pages read in one cycle", async () => {
      const long = Array.from({ length: 1000 }, (_, i) => ({
        observed: new Date(Date.parse("2026-12-03T00:00:00Z") + i * 60_000).toISOString(),
        temperature: 77,
        humidity: 60,
      }));
      const h = harness({
        samplesFor: (b) =>
          long.filter((x) => Date.parse(x.observed) >= Date.parse(b.startTime)).slice(0, b.limit),
      });
      const bridge = createSensorPushBridge(CONFIG, "dry-run", h.deps);
      const result = await bridge.pollCycle("2026-12-03T00:00:00.000Z");
      expect(result.pages).toBe(MAX_PAGES_PER_CYCLE);
      expect(result.error).toBeNull();
    });

    it("keeps the cursor from the last good page when a later page fails", async () => {
      let ingestCalls = 0;
      const h = harness({ samplesFor: pageFrom });
      const failingDeps: SensorPushBridgeDeps = {
        ...h.deps,
        fetch: async (url, init) => {
          if (url === INGEST && ++ingestCalls > 20) {
            return new Response("{}", { status: 503 });
          }
          return h.deps.fetch(url, init);
        },
      };
      const bridge = createSensorPushBridge(CONFIG, "live", failingDeps);
      const result = await bridge.pollCycle("2026-12-04T19:59:00.000Z");
      expect(result.pages).toBe(1);
      expect(result.cursor).toBe("2026-12-04T20:19:00.000Z");
      expect(result.error?.message).toMatch(/HTTP 503/);
    });
  });
});
