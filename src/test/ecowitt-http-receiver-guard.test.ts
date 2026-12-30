/**
 * Always-on EcoWitt receiver: limits, field checks, replay, path and log leaks.
 *
 * Every value here is made up, the path value included. The server tests use a
 * loopback socket and a fake MQTT publisher. Nothing reaches a gateway, a
 * broker, a database or the internet, so none of this is live proof.
 */
import { connect } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  handleGuardedRequest,
  mqttClientOptions,
  parseFlags,
  startServer,
  type BridgeFlags,
  type MqttPublisher,
} from "../../scripts/dev/ecowitt-http-local-bridge";
import {
  checkUpload,
  GuardConfigError,
  guardedPathMatches,
  MAX_BODY_BYTES,
  MAX_FIELDS,
  MAX_UPLOAD_AGE_MS,
  RATE_LIMIT,
  readGuardConfig,
  ReplayGuard,
  RollingRateLimiter,
  type GuardConfig,
} from "../../scripts/dev/ecowitt-http-receiver-guard";
import { prepareForwardPayload } from "../../scripts/dev/ecowitt-ingest-forwarder";
import { routeEcoWittPayloadToTents } from "@/lib/ecowittChannelTentRouter";

/** Obviously fake, and only the right shape. Never use it on a real receiver. */
const FAKE_PATH = "FAKEpathVALUEforTESTSonly0123456789abc";
const FAKE_PASSKEY = "0123456789ABCDEF0123456789ABCDEF";
const NOW = new Date("2026-12-27T12:00:00.000Z");
const START_MS = NOW.getTime() - 5 * 60_000;
const guard: GuardConfig = { pathToken: FAKE_PATH, soilChannels: [6] };

const stamp = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");

/** Shaped like a busy gateway upload: air on CH1/CH2 and other soil probes. */
function upload(over: Record<string, string | null> = {}, at: Date = NOW): string {
  const fields: Record<string, string | null> = {
    PASSKEY: FAKE_PASSKEY,
    stationtype: "GW3000B_FAKE",
    dateutc: stamp(at),
    tempinf: "71.2",
    temp1f: "70.1",
    humidity1: "44",
    temp2f: "80.6",
    humidity2: "55",
    soilmoisture1: "11",
    soilmoisture4: "99",
    soilmoisture6: "42",
    soil_ec6: "900",
    ...over,
  };
  return Object.entries(fields)
    .filter((entry): entry is [string, string] => entry[1] !== null)
    .map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%20/g, "+")}`)
    .join("&");
}

function fakePublisher(publish?: () => Promise<void>) {
  const sent: string[] = [];
  const pub: MqttPublisher = {
    publish: async (_topic, payload) => {
      if (publish) await publish();
      sent.push(payload);
    },
    end: async () => {},
  };
  return { pub, sent };
}

const flags = (over: Partial<BridgeFlags> = {}) => ({
  port: 0,
  endpoint: "/data/report",
  mqttUrl: "mqtt://127.0.0.1:1883",
  topic: "ecowitt/grow",
  dryRun: false,
  once: false,
  showRaw: false,
  mqttUsername: null,
  mqttPassword: null,
  guard,
  ...over,
});

let logs: string[] = [];
beforeEach(() => {
  logs = [];
  const record = (...args: unknown[]) => void logs.push(JSON.stringify(args));
  for (const level of ["log", "warn", "error", "info"] as const) {
    vi.spyOn(console, level).mockImplementation(record);
  }
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("always-on start-up refuses to run open", () => {
  const env = { ECOWITT_HTTP_PATH_TOKEN: FAKE_PATH, ECOWITT_HTTP_SOIL_CHANNELS: "6" };
  const problem = (argv: string[], e: Record<string, string>) => {
    try {
      readGuardConfig(argv, e);
      return null;
    } catch (error) {
      expect(error).toBeInstanceOf(GuardConfigError);
      expect(String(error)).not.toContain(FAKE_PATH);
      return (error as GuardConfigError).problem;
    }
  };

  it("accepts a full configuration and leaves the ordinary modes alone", () => {
    expect(readGuardConfig(["--always-on"], env)).toEqual(guard);
    expect(readGuardConfig([], {})).toBeNull();
    expect(parseFlags([], {}).guard).toBeNull();
    expect(parseFlags(["--always-on"], env as unknown as NodeJS.ProcessEnv).guard).toEqual(guard);
  });

  it.each([
    ["missing_path_token", ["--always-on"], { ...env, ECOWITT_HTTP_PATH_TOKEN: "" }],
    ["weak_path_token", ["--always-on"], { ...env, ECOWITT_HTTP_PATH_TOKEN: "short" }],
    ["weak_path_token", ["--always-on"], { ...env, ECOWITT_HTTP_PATH_TOKEN: "a".repeat(40) }],
    ["weak_path_token", ["--always-on"], { ...env, ECOWITT_HTTP_PATH_TOKEN: `${FAKE_PATH}/x` }],
    ["missing_soil_channels", ["--always-on"], { ...env, ECOWITT_HTTP_SOIL_CHANNELS: "" }],
    ["invalid_soil_channels", ["--always-on"], { ...env, ECOWITT_HTTP_SOIL_CHANNELS: "6,9" }],
    ["invalid_soil_channels", ["--always-on"], { ...env, ECOWITT_HTTP_SOIL_CHANNELS: "6,6" }],
    ["endpoint_not_allowed", ["--always-on", "--endpoint", "/x"], env],
    ["endpoint_not_allowed", ["--always-on"], { ...env, ECOWITT_HTTP_ENDPOINT: "/x" }],
    ["show_raw_not_allowed", ["--always-on", "--show-raw"], env],
    ["path_token_without_always_on", [], env],
    ["soil_channels_without_always_on", ["--always-on=true"], { ECOWITT_HTTP_SOIL_CHANNELS: "6" }],
  ])("refuses with %s", (expected, argv, e) => {
    expect(problem(argv, e as Record<string, string>)).toBe(expected);
  });
});

describe("path value", () => {
  it("matches only the exact path", () => {
    expect(guardedPathMatches(`/ew/${FAKE_PATH}`, FAKE_PATH)).toBe(true);
    expect(guardedPathMatches(`/ew/${FAKE_PATH}/`, FAKE_PATH)).toBe(true);
    expect(guardedPathMatches(`//ew/${FAKE_PATH}`, FAKE_PATH)).toBe(true);
    for (const wrong of [
      "/",
      "/data/report",
      "/ew/",
      `/ew/${FAKE_PATH.toLowerCase()}`,
      `/ew/${FAKE_PATH}x`,
      `/ew/${FAKE_PATH.slice(0, -1)}`,
      `/ew/${FAKE_PATH}?a=1`,
      `/ew/${FAKE_PATH}//`,
      `/EW/${FAKE_PATH}`,
    ]) {
      expect(guardedPathMatches(wrong, FAKE_PATH)).toBe(false);
    }
  });
});

describe("field checks", () => {
  const check = (body: string) => checkUpload(body, guard, NOW.getTime());
  const reason = (body: string) => {
    const result = check(body);
    return result.ok ? "ok" : result.reason;
  };

  it("keeps CH6 soil and drops EcoWitt air and every other probe", () => {
    const result = check(upload());
    expect(result.ok && result.payload).toEqual({
      PASSKEY: FAKE_PASSKEY,
      dateutc: "2026-12-27 12:00:00",
      stationtype: "GW3000B_FAKE",
      soilmoisture6: 42,
    });
  });

  it("reads CH6 under the WH52 name", () => {
    const result = check(upload({ soilmoisture6: null, soil_ec_hum6: "37.5" }));
    expect(result.ok && result.payload.soil_ec_hum6).toBe(37.5);
  });

  it("keeps a real zero as zero", () => {
    const result = check(upload({ soilmoisture6: "0" }));
    expect(result.ok && result.payload.soilmoisture6).toBe(0);
  });

  it.each([
    ["missing", { soilmoisture6: null }],
    ["missing", { soilmoisture6: "" }],
    ["invalid", { soilmoisture6: "101" }],
    ["invalid", { soilmoisture6: "-1" }],
    ["invalid", { soilmoisture6: "--" }],
    ["invalid", { soilmoisture6: "0x1F" }],
    ["invalid", { soilmoisture6: "1e1" }],
    ["conflicting_keys", { soilmoisture6: "0", soil_ec_hum6: "42" }],
  ])("reports a %s CH6 reading as a gap, never as a number: %j", (gap, over) => {
    const result = check(upload(over));
    expect(result.ok && result.soilGaps).toEqual({ 6: gap });
    expect(result.ok && result.soilKeys).toEqual([]);
  });

  it("is not put off by a stray & at the end", () => {
    const result = check(`${upload()}&`);
    expect(result.ok && result.payload.soilmoisture6).toBe(42);
  });

  it("accepts both CH6 names when they agree", () => {
    const result = check(upload({ soil_ec_hum6: "42" }));
    expect(result.ok && result.soilKeys).toEqual(["soilmoisture6"]);
  });

  it.each([
    ["malformed_form", ""],
    ["malformed_form", "no-equals-sign"],
    ["malformed_form", `${upload()}&x=%zz`],
    ["malformed_form", '{"PASSKEY":"x"}'],
    ["duplicate_field", `${upload()}&soilmoisture6=90`],
    ["duplicate_field", `${upload()}&SoilMoisture6=90`],
    ["duplicate_field", `${upload()}&passkey=${FAKE_PASSKEY}`],
    ["invalid_field", `${upload()}&__proto__=1`],
    ["invalid_field", `${upload()}&bad%0Aname=1`],
    ["invalid_field", `${upload()}&note=line%0Abreak`],
    ["invalid_field", `${upload()}&note=${"x".repeat(129)}`],
    ["too_many_fields", Array.from({ length: MAX_FIELDS + 1 }, (_, i) => `f${i}=1`).join("&")],
    ["invalid_passkey", upload({ PASSKEY: null })],
    ["invalid_passkey", upload({ PASSKEY: "short" })],
    ["invalid_dateutc", upload({ dateutc: null })],
    ["invalid_dateutc", upload({ dateutc: "now" })],
    ["invalid_dateutc", upload({ dateutc: "2026-02-30 12:00:00" })],
    ["stale_dateutc", upload({}, new Date(NOW.getTime() - MAX_UPLOAD_AGE_MS - 1000))],
    ["future_dateutc", upload({}, new Date(NOW.getTime() + 121_000))],
  ])("refuses the whole upload with %s", (expected, body) => {
    expect(reason(body)).toBe(expected);
  });

  it("stores only CH6 soil end to end, even if the tent still listed an air channel", () => {
    const result = check(upload());
    if (!result.ok) throw new Error("expected a valid upload");
    const forwarded = prepareForwardPayload(JSON.stringify(result.payload), NOW);
    if (!forwarded.ok) throw new Error(`forwarder refused: ${forwarded.reason}`);
    for (const air of [[], [2]]) {
      const routed = routeEcoWittPayloadToTents({
        payload: forwarded.payload,
        payloadPasskeyFingerprint: "ewfp_fake",
        eligibleTents: [
          {
            tent_id: "11111111-1111-4111-8111-111111111111",
            passkey_fingerprint: "ewfp_fake",
            air_channels: air,
            soil_channels: [6],
          },
        ],
      });
      expect(
        routed.groups.flatMap((g) =>
          g.readings.map((r) => [r.source_channel_key, r.metric, r.value]),
        ),
      ).toEqual([["soilmoisture6", "soil_moisture_pct", 42]]);
    }
  });
});

describe("replay", () => {
  const send = (
    replay: ReplayGuard,
    pub: MqttPublisher,
    body: string,
    now = NOW,
    over: Partial<BridgeFlags> = {},
  ) =>
    handleGuardedRequest(
      { method: "POST", url: `/ew/${FAKE_PATH}`, body, sourceIp: "192.0.2.10" },
      { ...flags(over), guard },
      pub,
      replay,
      now,
      50,
    );

  it("passes an upload on once and ignores an exact copy", async () => {
    const { pub, sent } = fakePublisher();
    const replay = new ReplayGuard(START_MS);
    expect(await send(replay, pub, upload())).toMatchObject({ status: 200, published: true });
    const copy = await send(replay, pub, upload(), new Date(NOW.getTime() + 30_000));
    expect(copy).toMatchObject({ status: 200, published: false, ignored: true });
    expect(sent).toHaveLength(1);
  });

  it("ignores a copy with the same time and a changed value", async () => {
    const { pub, sent } = fakePublisher();
    const replay = new ReplayGuard(START_MS);
    await send(replay, pub, upload());
    await send(replay, pub, upload({ soilmoisture6: "5" }));
    expect(sent.map((s) => JSON.parse(s).soilmoisture6)).toEqual([42]);
  });

  it("passes only one of two copies that arrive together", async () => {
    const { pub, sent } = fakePublisher(() => new Promise((r) => setTimeout(r, 5)));
    const replay = new ReplayGuard(START_MS);
    await Promise.all([send(replay, pub, upload()), send(replay, pub, upload())]);
    expect(sent).toHaveLength(1);
  });

  it.each([0, 90, 120])(
    "ignores a copy from before a restart, with a gateway clock %i s ahead",
    async (aheadS) => {
      const { pub, sent } = fakePublisher();
      const body = upload({}, new Date(NOW.getTime() + aheadS * 1_000));
      await send(new ReplayGuard(START_MS), pub, body);
      expect(sent).toHaveLength(1);
      const restarted = new ReplayGuard(NOW.getTime() + 2_000);
      const copy = await send(restarted, pub, body, new Date(NOW.getTime() + 35_000));
      expect(copy).toMatchObject({ published: false, ignored: true });
      expect(sent).toHaveLength(1);
    },
  );

  it("accepts new uploads again about two minutes after a start", () => {
    const replay = new ReplayGuard(START_MS);
    const at = (s: number) =>
      replay.claim(FAKE_PASSKEY, START_MS + s * 1_000, START_MS + s * 1_000);
    expect([at(60), at(120), at(121), at(181)]).toEqual([
      "before_start",
      "before_start",
      "ok",
      "ok",
    ]);
  });

  it("recovers when the PC clock started an hour fast and was then corrected", () => {
    const hour = 60 * 60_000;
    const replay = new ReplayGuard(START_MS + hour);
    const at = (s: number) =>
      replay.claim(FAKE_PASSKEY, START_MS + s * 1_000, START_MS + s * 1_000);
    expect(at(10)).toBe("before_start");
    expect(at(131)).toBe("ok");
    expect(at(131)).toBe("replayed");
  });

  describe("a small clock correction while running", () => {
    /** Claims a gateway time of `captured` s when the PC clock reads `now` s after the start. */
    const claimer = (replay: ReplayGuard) => (captured: number, now: number) =>
      replay.claim(FAKE_PASSKEY, START_MS + captured * 1_000, START_MS + now * 1_000);

    it.each([2, 30, 119])("keeps new readings when the clock goes back %i s", (back) => {
      const claim = claimer(new ReplayGuard(START_MS));
      expect(claim(600, 600)).toBe("ok");
      expect(claim(601, 600 - back)).toBe("ok");
      expect(claim(661, 660 - back)).toBe("ok");
    });

    it("still refuses copies after it", () => {
      const claim = claimer(new ReplayGuard(START_MS));
      expect(claim(600, 600)).toBe("ok");
      expect(claim(600, 598)).toBe("replayed");
    });

    it("does not reopen a time it had already forgotten", () => {
      const replay = new ReplayGuard(START_MS);
      const claim = claimer(replay);
      expect(claim(200, 200)).toBe("ok");
      expect(claim(801, 801)).toBe("ok");
      expect(replay.size).toBe(1);
      // At 790 s the copy is young enough for the age check again.
      expect(claim(200, 790)).toBe("before_start");
      expect(claim(802, 791)).toBe("ok");
    });

    it("does not reopen times from before a restart", () => {
      const claim = claimer(new ReplayGuard(START_MS));
      expect(claim(10, 10)).toBe("before_start");
      expect(claim(90, -20)).toBe("before_start");
      // An earlier process could have accepted 110 s, from a gateway clock that runs ahead.
      expect(claim(110, 30)).toBe("before_start");
      expect(claim(121, 60)).toBe("ok");
    });
  });

  it("does not take two gateways' uploads in the same second for copies", async () => {
    const { pub, sent } = fakePublisher();
    const replay = new ReplayGuard(START_MS);
    await send(replay, pub, upload());
    await send(replay, pub, upload({ PASSKEY: "F".repeat(32) }));
    expect(sent).toHaveLength(2);
  });

  it("accepts late and out-of-order uploads with their own times", async () => {
    const { pub, sent } = fakePublisher();
    const replay = new ReplayGuard(START_MS);
    await send(replay, pub, upload({}, NOW));
    await send(replay, pub, upload({}, new Date(NOW.getTime() - 60_000)));
    expect(sent).toHaveLength(2);
  });

  it("does not deliver twice when a slow publish timed out and the gateway retries", async () => {
    const replay = new ReplayGuard(START_MS);
    const slow = fakePublisher(() => new Promise((r) => setTimeout(r, 80)));
    expect(await send(replay, slow.pub, upload())).toMatchObject({ status: 502 });
    expect(await send(replay, slow.pub, upload())).toMatchObject({ status: 200, ignored: true });
    await new Promise((r) => setTimeout(r, 120));
    expect(slow.sent).toHaveLength(1);
    expect(logs.join("\n")).toContain("timeout_delivery_unknown");
  });

  it("never queues unattended uploads while the broker is away", () => {
    expect(mqttClientOptions(flags())).toMatchObject({ queueQoSZero: false });
    expect(mqttClientOptions(flags({ guard: null }))).not.toHaveProperty("queueQoSZero");
  });

  it("lets a real retry through after a failed publish", async () => {
    const replay = new ReplayGuard(START_MS);
    const down = fakePublisher(() => Promise.reject(new Error("fake broker down"))).pub;
    expect(await send(replay, down, upload())).toMatchObject({ status: 502, published: false });
    const { pub, sent } = fakePublisher();
    expect(await send(replay, pub, upload())).toMatchObject({ status: 200, published: true });
    expect(sent).toHaveLength(1);
  });

  it("forgets old times, so memory stays bounded", () => {
    const replay = new ReplayGuard(START_MS);
    for (let i = 0; i < 500; i += 1) {
      const t = NOW.getTime() + i * 5_000;
      replay.claim(FAKE_PASSKEY, t, t);
    }
    expect(replay.size).toBeLessThanOrEqual(MAX_UPLOAD_AGE_MS / 5_000 + 1);
  });

  it("KNOWN LIMIT: someone who copied the path can still invent a fresh upload", async () => {
    const { pub, sent } = fakePublisher();
    const replay = new ReplayGuard(START_MS);
    await send(replay, pub, upload());
    const forged = upload({ soilmoisture6: "5" }, new Date(NOW.getTime() + 1_000));
    expect(await send(replay, pub, forged)).toMatchObject({ published: true });
    expect(sent).toHaveLength(2);
  });
});

describe("rate limit", () => {
  it("allows the limit in any rolling minute, then recovers", () => {
    const limiter = new RollingRateLimiter();
    for (let i = 0; i < RATE_LIMIT.max; i += 1) expect(limiter.allow(1_000)).toBe(true);
    expect(limiter.allow(30_000)).toBe(false);
    expect(limiter.allow(1_000 + RATE_LIMIT.windowMs)).toBe(true);
  });

  it("leaves room for the 8-second interval in EcoWitt's own example", () => {
    const limiter = new RollingRateLimiter();
    const all = Array.from({ length: 100 }, (_, i) => limiter.allow(i * 8_000));
    expect(all.every(Boolean)).toBe(true);
  });
});

describe("rate limit when the clock changes", () => {
  it("does not hold old hits against the gateway after the clock is set back", () => {
    const limiter = new RollingRateLimiter();
    const hour = 60 * 60_000;
    for (let i = 0; i < RATE_LIMIT.max; i += 1) limiter.allow(hour + i * 8_000);
    const after = Array.from({ length: 60 }, (_, i) => limiter.allow(i * 8_000));
    expect(after.every(Boolean)).toBe(true);
  });
});

describe("the running receiver, over a loopback socket", () => {
  let server: Awaited<ReturnType<typeof startServer>> | null = null;
  const start = async (
    pub: MqttPublisher,
    over: Partial<BridgeFlags> = {},
    timeouts = { requestMs: 2_000, publishMs: 200 },
  ) => {
    // Started five minutes ago, so the pause after a start is over.
    const startedAtMs = Date.now() - 5 * 60_000;
    server = await startServer(flags(over), async () => pub, { ...timeouts, startedAtMs });
    return server.port;
  };
  afterEach(async () => {
    await server?.close();
    server = null;
  });
  const post = async (port: number, path: string, body: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method: "POST",
      body,
      headers: { "content-type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(4_000),
    });
    return { status: res.status, text: await res.text() };
  };
  /** Sends bytes as written, for requests fetch() would not make. */
  const raw = (port: number, text: string, waitMs = 4_000) =>
    new Promise<string>((resolve) => {
      let out = "";
      const socket = connect(port, "127.0.0.1", () => socket.write(text));
      const done = () => {
        clearTimeout(timer);
        socket.destroy();
        resolve(out);
      };
      const timer = setTimeout(() => {
        out += "[STILL OPEN]";
        done();
      }, waitMs);
      socket.on("data", (d) => void (out += d.toString()));
      socket.on("close", done);
      socket.on("error", done);
    });
  const soon = () => new Date(Date.now() + 1_000);

  it("publishes a good upload and answers ok", async () => {
    const { pub, sent } = fakePublisher();
    const port = await start(pub);
    expect(await post(port, `/ew/${FAKE_PATH}`, upload({}, soon()))).toEqual({
      status: 200,
      text: "ok",
    });
    expect(JSON.parse(sent[0]).soilmoisture6).toBe(42);
    expect(sent[0]).not.toMatch(/temp[12]f|humidity|soilmoisture[14]/);
  });

  it("refuses the old open path and does not count it against the gateway", async () => {
    const { pub, sent } = fakePublisher();
    const port = await start(pub);
    for (let i = 0; i < RATE_LIMIT.max * 3; i += 1) {
      expect((await post(port, "/data/report", upload({}, soon()))).status).toBe(404);
    }
    expect((await post(port, `/ew/${FAKE_PATH}`, upload({}, soon()))).status).toBe(200);
    expect(sent).toHaveLength(1);
  });

  it("answers 429 once the path has been used too often", async () => {
    const { pub } = fakePublisher();
    const port = await start(pub);
    const statuses: number[] = [];
    for (let i = 0; i <= RATE_LIMIT.max; i += 1) {
      statuses.push((await post(port, `/ew/${FAKE_PATH}`, "bad")).status);
    }
    expect(statuses.slice(0, -1).every((s) => s === 400)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });

  it("refuses a body declared too large without waiting for it", async () => {
    const { pub, sent } = fakePublisher();
    const port = await start(pub);
    const head = `POST /ew/${FAKE_PATH} HTTP/1.1\r\nHost: x\r\nContent-Length: ${MAX_BODY_BYTES + 1}\r\n\r\n`;
    const reply = await raw(port, head);
    expect(reply).toContain(" 413 ");
    expect(reply).not.toContain("STILL OPEN");
    expect(sent).toHaveLength(0);
  });

  it("refuses a body that grows too large without declaring it", async () => {
    const { pub, sent } = fakePublisher();
    const port = await start(pub);
    const size = MAX_BODY_BYTES + 100;
    const reply = await raw(
      port,
      `POST /ew/${FAKE_PATH} HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n` +
        `${size.toString(16)}\r\n${"a".repeat(size)}\r\n`,
    );
    expect(reply).toContain(" 413 ");
    expect(sent).toHaveLength(0);
  });

  it("closes a body that never finishes", async () => {
    const { pub, sent } = fakePublisher();
    const port = await start(pub, {}, { requestMs: 200, publishMs: 200 });
    const reply = await raw(
      port,
      `POST /ew/${FAKE_PATH} HTTP/1.1\r\nHost: x\r\nContent-Length: 500\r\n\r\nPASSKEY=`,
    );
    expect(reply).toContain(" 408 ");
    expect(reply).not.toContain("STILL OPEN");
    expect(sent).toHaveLength(0);
  });

  it("answers a bad escape in the ordinary mode and keeps running", async () => {
    const { pub } = fakePublisher();
    const port = await start(pub, { guard: null });
    expect((await post(port, "/data/report", "a=%zz")).status).toBe(400);
    expect((await post(port, "/data/report", "temp1f=70")).status).toBe(200);
  });

  it("answers 502 when MQTT never replies, instead of hanging", async () => {
    const { pub } = fakePublisher(() => new Promise(() => {}));
    const port = await start(pub);
    expect((await post(port, `/ew/${FAKE_PATH}`, upload({}, soon()))).status).toBe(502);
  });

  it("never puts the path value or PASSKEY in a log, reply or MQTT message", async () => {
    const { pub, sent } = fakePublisher();
    const port = await start(pub);
    const secretPath = `/ew/${FAKE_PATH}`;
    const good = upload({}, soon());
    const replies = [
      await post(port, secretPath, good),
      await post(port, secretPath, good),
      await post(port, secretPath, "broken"),
      await post(port, secretPath, upload({ soilmoisture6: null }, soon())),
      await post(port, secretPath, `${upload({}, soon())}&${FAKE_PATH}=1`),
      await post(port, secretPath, "a".repeat(MAX_BODY_BYTES + 1)),
      await post(port, `${secretPath}x`, good),
      await post(port, `${secretPath}?q=1`, good),
    ];
    expect(replies.map((r) => r.status)).toEqual([200, 200, 400, 200, 200, 413, 404, 404]);
    expect(logs.length).toBeGreaterThan(4);
    const everything = [...logs, ...replies.map((r) => r.text)].join("\n");
    expect(everything).not.toContain(FAKE_PATH);
    expect(everything.toUpperCase()).not.toContain(FAKE_PASSKEY);
    expect(sent.join("\n")).not.toContain(FAKE_PATH);
    // The forwarder needs PASSKEY to find the tent, so it does travel on MQTT.
    expect(sent.join("\n")).toContain(FAKE_PASSKEY);
  });

  it("hides a custom endpoint in the ordinary mode's logs", async () => {
    const { pub } = fakePublisher();
    const port = await start(pub, { guard: null, endpoint: `/${FAKE_PATH}` });
    await post(port, `/${FAKE_PATH}`, "temp1f=70&vbt_FAKE=1");
    expect(logs.join("\n")).toContain("temp1f");
    expect(logs.join("\n")).not.toContain(FAKE_PATH);
    expect(logs.join("\n")).not.toContain("vbt_FAKE");
  });

  it("writes at most one refusal line a minute for each reason", async () => {
    const { pub } = fakePublisher();
    const port = await start(pub);
    for (let i = 0; i < 25; i += 1) await post(port, "/scan", "x");
    await post(port, `/ew/${FAKE_PATH}`, "a".repeat(MAX_BODY_BYTES + 1));
    const refused = logs.filter((l) => l.includes("refused"));
    expect(refused).toHaveLength(2);
    expect(refused[1]).toContain("payload_too_large");
  });
});
