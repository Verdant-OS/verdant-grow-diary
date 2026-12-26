import { describe, expect, it } from "vitest";

import { calculateAirVpdKpa, fahrenheitToCelsius } from "@/lib/vpdRules";
import {
  SENSORPUSH_DEFAULT_POLL_INTERVAL_MS,
  SENSORPUSH_MIN_REQUEST_INTERVAL_MS,
} from "@/lib/sensorPushSampleRules";
import {
  SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
  SensorPushMockOAuthHarnessFactory,
  type SensorPushDeterministicClock,
  type SensorPushFakeProvider,
  type SensorPushMockOAuthHarness,
} from "./helpers/sensorPushMockOAuthHarness";

class PollingFixtures {
  static iso(clock: SensorPushDeterministicClock, offsetMs = -60_000): string {
    return new Date(clock.nowMs() + offsetMs).toISOString();
  }

  static async connectBound(input: {
    harness: SensorPushMockOAuthHarness;
    provider: SensorPushFakeProvider;
    clock: SensorPushDeterministicClock;
    userId: string;
    sessionId: string;
    accountId: string;
    sensorId: string;
    tentId: string;
  }): Promise<string> {
    input.provider.seedAccount(input.accountId, [input.sensorId]);
    input.harness.seedUser(input.userId, input.sessionId, [input.tentId]);
    const started = input.harness.connect(
      input.sessionId,
      SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
    );
    if (!started.ok) throw new Error(started.error);
    const authorized = input.harness.simulateProviderAuthorize({
      accountId: input.accountId,
      redirectUri: SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    const callback = input.harness.handleCallback(
      input.sessionId,
      SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      authorized.callbackQuery,
    );
    if (!callback.ok) throw new Error(callback.error);
    const listed = await input.harness.listSensors(input.sessionId, callback.connection.id);
    if (!listed.ok) throw new Error(listed.error);
    const bound = input.harness.bind({
      sessionId: input.sessionId,
      connectionId: callback.connection.id,
      sensorId: input.sensorId,
      tentId: input.tentId,
    });
    if (!bound.ok) throw new Error(bound.error);
    input.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    return callback.connection.id;
  }
}

const connectBound = PollingFixtures.connectBound;
const iso = PollingFixtures.iso;

async function bound(accountId = "acct-a", sensorId = "sensor-a") {
  const env = SensorPushMockOAuthHarnessFactory.createShared();
  const connectionId = await connectBound({
    harness: env.harness,
    provider: env.provider,
    clock: env.clock,
    userId: "user-a",
    sessionId: "session-a",
    accountId,
    sensorId,
    tentId: "tent-a",
  });
  return { ...env, connectionId };
}

describe("SensorPush OAuth simulated polling, rate limits, and sample truth", () => {
  it("enforces a 5-minute default poll cadence", async () => {
    const env = await bound();
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    expect((await env.harness.poll("session-a", env.connectionId)).ok).toBe(true);
    env.clock.advanceMs(SENSORPUSH_DEFAULT_POLL_INTERVAL_MS - 1);
    const early = await env.harness.poll("session-a", env.connectionId);
    expect(early.ok).toBe(false);
    if (!early.ok) expect(early.error).toMatch(/cadence/);
    env.clock.advanceMs(1);
    expect((await env.harness.poll("session-a", env.connectionId)).ok).toBe(true);
  });

  it("shares a 61-second minimum per provider account across workers", async () => {
    const env = await bound();
    const started = env.harness.connect(
      "session-a",
      "https://verdantgrowdiary.com/sensors/sensorpush/callback",
    );
    if (!started.ok) throw new Error("second connect failed");
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: "https://verdantgrowdiary.com/sensors/sensorpush/callback",
      state: started.state,
    });
    if (!authorized.ok) throw new Error("authorize failed");
    const callback = env.harness.handleCallback(
      "session-a",
      "https://verdantgrowdiary.com/sensors/sensorpush/callback",
      authorized.callbackQuery,
    );
    if (!callback.ok) throw new Error("callback failed");
    const boundB = env.harness.bind({
      sessionId: "session-a",
      connectionId: callback.connection.id,
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    expect(boundB.ok).toBe(true);
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    expect((await env.harness.poll("session-a", env.connectionId, "worker-1")).ok).toBe(true);
    const blocked = await env.workerB.poll("session-a", callback.connection.id, "worker-2");
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error).toMatch(/rate limit/);
    env.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    expect((await env.workerB.poll("session-a", callback.connection.id, "worker-2")).ok).toBe(true);
  });

  it("honors HTTP 429 Retry-After while never going below the 61-second account minimum", async () => {
    const env = await bound();
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    env.provider.nextHttpStatus = 429;
    env.provider.nextRetryAfterSeconds = 10;
    const limited = await env.harness.poll("session-a", env.connectionId);
    expect(limited.ok).toBe(false);
    env.clock.advanceMs(30_000);
    const still = await env.harness.poll("session-a", env.connectionId);
    expect(still.ok).toBe(false);
    env.clock.advanceMs(31_000);
    expect((await env.harness.poll("session-a", env.connectionId)).ok).toBe(true);

    env.clock.advanceMs(SENSORPUSH_DEFAULT_POLL_INTERVAL_MS);
    env.provider.nextHttpStatus = 429;
    env.provider.nextRetryAfterSeconds = 120;
    expect((await env.harness.poll("session-a", env.connectionId)).ok).toBe(false);
    env.clock.advanceMs(61_000);
    const tooSoon = await env.harness.poll("session-a", env.connectionId);
    expect(tooSoon.ok).toBe(false);
    env.clock.advanceMs(59_000);
    expect((await env.harness.poll("session-a", env.connectionId)).ok).toBe(true);
  });

  it("recovers from a transient error and a truncated page using the last committed cursor", async () => {
    const env = await bound();
    const t1 = new Date(env.clock.nowMs() - 120_000).toISOString();
    const t2 = new Date(env.clock.nowMs() - 60_000).toISOString();
    env.provider.addSample("acct-a", "sensor-a", { observed: t1, temperature: 70, humidity: 50 });
    env.provider.addSample("acct-a", "sensor-a", { observed: t2, temperature: 71, humidity: 51 });
    env.provider.failSamplesOnce = true;
    expect((await env.harness.poll("session-a", env.connectionId)).ok).toBe(false);
    env.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    env.provider.truncatedOnce = true;
    const first = await env.harness.poll("session-a", env.connectionId);
    expect(first.ok).toBe(true);
    const afterFirst = env.harness.readingsFor("session-a", env.connectionId);
    expect(afterFirst.ok && afterFirst.readings.some((r) => r.capturedAt === t1)).toBe(true);
    expect(afterFirst.ok && afterFirst.readings.some((r) => r.capturedAt === t2)).toBe(false);
    env.clock.advanceMs(SENSORPUSH_DEFAULT_POLL_INTERVAL_MS);
    const second = await env.harness.poll("session-a", env.connectionId);
    expect(second.ok).toBe(true);
    const afterSecond = env.harness.readingsFor("session-a", env.connectionId);
    expect(afterSecond.ok && afterSecond.readings.some((r) => r.capturedAt === t2)).toBe(true);
  });

  it("does not advance a truncated cursor past a rejected future sample", async () => {
    const env = await bound();
    const future = new Date(env.clock.nowMs() + 10 * 60_000).toISOString();
    const laterValid = new Date(env.clock.nowMs() + 60_000).toISOString();
    env.provider.addSample("acct-a", "sensor-a", {
      observed: future,
      temperature: 70,
      humidity: 50,
    });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: new Date(env.clock.nowMs() - 30_000).toISOString(),
      temperature: 71,
      humidity: 51,
    });
    env.provider.truncatedOnce = true;
    expect((await env.harness.poll("session-a", env.connectionId)).ok).toBe(true);
    const status = env.harness.syncStatus("session-a", env.connectionId);
    expect(status.ok && status.status.cursor).not.toBe(future);
    env.provider.addSample("acct-a", "sensor-a", {
      observed: laterValid,
      temperature: 72,
      humidity: 52,
    });
    env.clock.advanceMs(SENSORPUSH_DEFAULT_POLL_INTERVAL_MS);
    expect((await env.harness.poll("session-a", env.connectionId)).ok).toBe(true);
    const readings = env.harness.readingsFor("session-a", env.connectionId);
    expect(readings.ok && readings.readings.some((r) => r.capturedAt === laterValid)).toBe(true);
  });

  it("keeps an in-flight poll owning the connection until it finishes", async () => {
    const env = await bound();
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    let release: () => void = () => undefined;
    env.provider.samplesGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const pending = env.harness.poll("session-a", env.connectionId);
    await Promise.resolve();
    const overlapping = await env.harness.poll("session-a", env.connectionId);
    expect(overlapping.ok).toBe(false);
    if (!overlapping.ok) expect(overlapping.error).toMatch(/in flight/);
    const during = env.harness.syncStatus("session-a", env.connectionId);
    expect(during.ok && during.status.status).toBe("polling");
    env.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    const afterWindow = await env.harness.poll("session-a", env.connectionId);
    expect(afterWindow.ok).toBe(false);
    if (!afterWindow.ok) expect(afterWindow.error).toMatch(/in flight/);
    release();
    expect((await pending).ok).toBe(true);
  });

  it("rejects rebinding while a poll is in flight and keeps the original binding", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a", "sensor-b"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a", "tent-b"]);
    const started = env.harness.connect("session-a", SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI);
    if (!started.ok) throw new Error(started.error);
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    const callback = env.harness.handleCallback(
      "session-a",
      SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      authorized.callbackQuery,
    );
    if (!callback.ok) throw new Error(callback.error);
    expect((await env.harness.listSensors("session-a", callback.connection.id)).ok).toBe(true);
    expect(
      env.harness.bind({
        sessionId: "session-a",
        connectionId: callback.connection.id,
        sensorId: "sensor-a",
        tentId: "tent-a",
      }).ok,
    ).toBe(true);
    env.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    let release: () => void = () => undefined;
    env.provider.samplesGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const pending = env.harness.poll("session-a", callback.connection.id);
    await Promise.resolve();
    const rebound = env.harness.bind({
      sessionId: "session-a",
      connectionId: callback.connection.id,
      sensorId: "sensor-b",
      tentId: "tent-b",
    });
    expect(rebound.ok).toBe(false);
    if (!rebound.ok) expect(rebound.error).toMatch(/in flight/);
    release();
    expect((await pending).ok).toBe(true);
    const readings = env.harness.readingsFor("session-a", callback.connection.id);
    expect(readings.ok).toBe(true);
    if (!readings.ok) return;
    expect(readings.readings.length).toBeGreaterThan(0);
    expect(readings.readings.every((r) => r.sensorId === "sensor-a" && r.tentId === "tent-a")).toBe(
      true,
    );
  });

  it("is idempotent when the same sample is replayed", async () => {
    const env = await bound();
    const observed = iso(env.clock);
    env.provider.addSample("acct-a", "sensor-a", { observed, temperature: 77, humidity: 55 });
    env.provider.replayPage = true;
    const first = await env.harness.poll("session-a", env.connectionId);
    expect(first.ok).toBe(true);
    const count = env.store.readings.length;
    env.clock.advanceMs(SENSORPUSH_DEFAULT_POLL_INTERVAL_MS);
    const second = await env.harness.poll("session-a", env.connectionId);
    expect(second.ok).toBe(true);
    expect(env.store.readings.length).toBe(count);
  });

  it("stores captured_at from the sensor observed time and drops invalid or far-future samples", async () => {
    const env = await bound();
    const observed = iso(env.clock, -90_000);
    env.provider.addSample("acct-a", "sensor-a", { observed, temperature: 77, humidity: 55 });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: "not-a-timestamp",
      temperature: 77,
      humidity: 55,
    });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: new Date(env.clock.nowMs() + 10 * 60 * 1000).toISOString(),
      temperature: 77,
      humidity: 55,
    });
    const polled = await env.harness.poll("session-a", env.connectionId);
    expect(polled.ok).toBe(true);
    const readings = env.harness.readingsFor("session-a", env.connectionId);
    expect(readings.ok).toBe(true);
    if (!readings.ok) return;
    expect(readings.readings.length).toBeGreaterThan(0);
    expect(readings.readings.every((r) => r.capturedAt === observed)).toBe(true);
    expect(readings.readings.every((r) => r.capturedAt !== env.clock.now().toISOString())).toBe(
      true,
    );
  });

  it("converts Fahrenheit, drops implausible air temps, and never coerces missing values to 0", async () => {
    const env = await bound();
    const observed = iso(env.clock);
    env.provider.addSample("acct-a", "sensor-a", { observed, temperature: 77, humidity: 55 });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock, -30_000),
      temperature: 200,
      humidity: 40,
    });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock, -10_000),
      temperature: Number.NaN,
      humidity: null,
    });
    await env.harness.poll("session-a", env.connectionId);
    const readings = env.harness.readingsFor("session-a", env.connectionId);
    expect(readings.ok).toBe(true);
    if (!readings.ok) return;
    const temp = readings.readings.find(
      (r) => r.metric === "temperature_c" && r.capturedAt === observed,
    );
    expect(temp?.value).toBeCloseTo(fahrenheitToCelsius(77), 5);
    expect(
      readings.readings.some((r) => r.metric === "temperature_c" && r.vendorTemperatureF === 200),
    ).toBe(false);
    expect(readings.readings.some((r) => r.value === 0 && r.metric === "temperature_c")).toBe(
      false,
    );
  });

  it("drops humidity outside 0..100 and keeps exact 0% or 100% as degraded", async () => {
    const env = await bound();
    const rail0 = iso(env.clock, -90_000);
    const rail100 = iso(env.clock, -60_000);
    const bad = iso(env.clock, -30_000);
    env.provider.addSample("acct-a", "sensor-a", { observed: rail0, temperature: 77, humidity: 0 });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: rail100,
      temperature: 77,
      humidity: 100,
    });
    env.provider.addSample("acct-a", "sensor-a", { observed: bad, temperature: 77, humidity: 140 });
    await env.harness.poll("session-a", env.connectionId);
    const readings = env.harness.readingsFor("session-a", env.connectionId);
    expect(readings.ok).toBe(true);
    if (!readings.ok) return;
    const h0 = readings.readings.find((r) => r.metric === "humidity_pct" && r.capturedAt === rail0);
    const h100 = readings.readings.find(
      (r) => r.metric === "humidity_pct" && r.capturedAt === rail100,
    );
    expect(h0?.quality).toBe("degraded");
    expect(h100?.quality).toBe("degraded");
    expect(readings.readings.some((r) => r.capturedAt === bad && r.metric === "humidity_pct")).toBe(
      false,
    );
    expect(readings.readings.some((r) => r.capturedAt === rail0 && r.metric === "vpd_kpa")).toBe(
      false,
    );
  });

  it("derives VPD from the canonical formula and ignores vendor VPD", async () => {
    const env = await bound();
    const observed = iso(env.clock);
    env.provider.addSample("acct-a", "sensor-a", {
      observed,
      temperature: 77,
      humidity: 60,
      vpd: 9.99,
    });
    const missing = iso(env.clock, -20_000);
    env.provider.addSample("acct-a", "sensor-a", {
      observed: missing,
      temperature: 77,
      humidity: null,
    });
    await env.harness.poll("session-a", env.connectionId);
    const readings = env.harness.readingsFor("session-a", env.connectionId);
    expect(readings.ok).toBe(true);
    if (!readings.ok) return;
    const vpd = readings.readings.find((r) => r.metric === "vpd_kpa" && r.capturedAt === observed);
    const expected = calculateAirVpdKpa({
      tempC: fahrenheitToCelsius(77),
      rhPercent: 60,
    });
    expect(vpd?.value).toBe(expected);
    expect(vpd?.value).not.toBe(9.99);
    expect(readings.readings.some((r) => r.capturedAt === missing && r.metric === "vpd_kpa")).toBe(
      false,
    );
  });

  it("rate-limits discovery followed immediately by another discovery or a poll", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const started = env.harness.connect("session-a", SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI);
    if (!started.ok) throw new Error(started.error);
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    const callback = env.harness.handleCallback(
      "session-a",
      SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      authorized.callbackQuery,
    );
    if (!callback.ok) throw new Error(callback.error);
    expect((await env.harness.listSensors("session-a", callback.connection.id)).ok).toBe(true);
    const secondDiscovery = await env.harness.listSensors("session-a", callback.connection.id);
    expect(secondDiscovery.ok).toBe(false);
    if (!secondDiscovery.ok) expect(secondDiscovery.error).toMatch(/rate limit/);
    const bound = env.harness.bind({
      sessionId: "session-a",
      connectionId: callback.connection.id,
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    expect(bound.ok).toBe(true);
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    const earlyPoll = await env.harness.poll("session-a", callback.connection.id);
    expect(earlyPoll.ok).toBe(false);
    if (!earlyPoll.ok) expect(earlyPoll.error).toMatch(/rate limit/);
  });

  it("covers discovery -> binding -> polling with 60,999 ms rejection and 61,000 ms acceptance", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const started = env.harness.connect("session-a", SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI);
    if (!started.ok) throw new Error(started.error);
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    const callback = env.harness.handleCallback(
      "session-a",
      SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      authorized.callbackQuery,
    );
    if (!callback.ok) throw new Error(callback.error);
    expect((await env.harness.listSensors("session-a", callback.connection.id)).ok).toBe(true);
    const bound = env.harness.bind({
      sessionId: "session-a",
      connectionId: callback.connection.id,
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    expect(bound.ok).toBe(true);
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    expect(SENSORPUSH_MIN_REQUEST_INTERVAL_MS).toBe(61_000);
    env.clock.advanceMs(60_999);
    const tooSoon = await env.harness.poll("session-a", callback.connection.id);
    expect(tooSoon.ok).toBe(false);
    if (!tooSoon.ok) expect(tooSoon.error).toMatch(/rate limit/);
    env.clock.advanceMs(1);
    expect((await env.harness.poll("session-a", callback.connection.id)).ok).toBe(true);
  });

  it("does not let bind issue an unmetered provider discovery call", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const started = env.harness.connect("session-a", SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI);
    if (!started.ok) throw new Error(started.error);
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    const callback = env.harness.handleCallback(
      "session-a",
      SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      authorized.callbackQuery,
    );
    if (!callback.ok) throw new Error(callback.error);
    expect((await env.harness.listSensors("session-a", callback.connection.id)).ok).toBe(true);
    const callsAfterDiscovery = env.provider.listCalls;
    expect(callsAfterDiscovery).toBe(1);
    const bound = env.harness.bind({
      sessionId: "session-a",
      connectionId: callback.connection.id,
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    expect(bound.ok).toBe(true);
    expect(env.provider.listCalls).toBe(callsAfterDiscovery);
    expect(
      env.harness.bind({
        sessionId: "session-a",
        connectionId: callback.connection.id,
        sensorId: "sensor-foreign",
        tentId: "tent-a",
      }).ok,
    ).toBe(false);
    expect(env.provider.listCalls).toBe(callsAfterDiscovery);
  });

  it("enforces the shared 61-second limiter when the deterministic clock starts at epoch 0", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create(0);
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const started = env.harness.connect("session-a", SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI);
    if (!started.ok) throw new Error(started.error);
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    const callback = env.harness.handleCallback(
      "session-a",
      SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      authorized.callbackQuery,
    );
    if (!callback.ok) throw new Error(callback.error);
    expect((await env.harness.listSensors("session-a", callback.connection.id)).ok).toBe(true);
    const secondDiscovery = await env.harness.listSensors("session-a", callback.connection.id);
    expect(secondDiscovery.ok).toBe(false);
    if (!secondDiscovery.ok) expect(secondDiscovery.error).toMatch(/rate limit/);
    expect(env.provider.listCalls).toBe(1);
  });

  it("exposes no device-command, write-control, or Action Queue surface", async () => {
    const env = await bound();
    const proto = Object.getOwnPropertyNames(Object.getPrototypeOf(env.harness));
    expect(proto.some((name) => /command|actuat|actionQueue|setDevice/i.test(name))).toBe(false);
    expect(env.harness).not.toHaveProperty("sendCommand");
    expect(env.harness).not.toHaveProperty("enqueueAction");
  });
});
