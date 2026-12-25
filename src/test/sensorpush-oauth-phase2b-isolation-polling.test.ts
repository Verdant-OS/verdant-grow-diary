import { describe, expect, it } from "vitest";

import {
  SENSORPUSH_DEFAULT_POLL_INTERVAL_MS,
  SENSORPUSH_MIN_REQUEST_INTERVAL_MS,
} from "@/lib/sensorPushSampleRules";
import {
  SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
  SensorPushMockOAuthHarnessFactory,
} from "./helpers/sensorPushMockOAuthHarness";

const URI = SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI;

class Phase2bIsolationFixtures {
  static connectAccount(input: {
    harness: ReturnType<typeof SensorPushMockOAuthHarnessFactory.create>["harness"];
    provider: ReturnType<typeof SensorPushMockOAuthHarnessFactory.create>["provider"];
    userId: string;
    sessionId: string;
    accountId: string;
    tentId: string;
  }) {
    input.provider.seedAccount(input.accountId, [`sensor-${input.accountId}`]);
    input.harness.seedUser(input.userId, input.sessionId, [input.tentId]);
    const started = input.harness.connect(input.sessionId, URI);
    if (!started.ok) throw new Error(started.error);
    const authorized = input.harness.simulateProviderAuthorize({
      accountId: input.accountId,
      redirectUri: URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    return input.harness.handleCallback(input.sessionId, URI, authorized.callbackQuery);
  }
}

describe("SensorPush OAuth Phase 2B identity, isolation, limiter, and polling", () => {
  it("fails closed without a stable provider account identity before storing tokens", async () => {
    for (const accountId of ["", "   ", null] as const) {
      const env = SensorPushMockOAuthHarnessFactory.create();
      env.provider.seedAccount("acct-a", ["sensor-a"]);
      env.harness.seedUser("user-a", "session-a", ["tent-a"]);
      const started = env.harness.connect("session-a", URI);
      if (!started.ok) throw new Error(started.error);
      const authorized = env.harness.simulateProviderAuthorize({
        accountId: "acct-a",
        redirectUri: URI,
        state: started.state,
      });
      if (!authorized.ok) throw new Error(authorized.error);
      env.provider.nextAccountId = accountId;
      const callback = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
      expect(callback.ok).toBe(false);
      expect(env.store.tokens.size).toBe(0);
      expect(env.store.connections.size).toBe(0);
    }

    const unstable = SensorPushMockOAuthHarnessFactory.create();
    unstable.provider.seedAccount("acct-a", ["sensor-acct-a"]);
    unstable.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const started = unstable.harness.connect("session-a", URI);
    if (!started.ok) throw new Error(started.error);
    const authorized = unstable.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    unstable.provider.nextAccountId = "acct-a";
    unstable.provider.unstableAccountId = "acct-other";
    const callback = unstable.harness.handleCallback("session-a", URI, authorized.callbackQuery);
    expect(callback.ok).toBe(false);
    expect(unstable.store.tokens.size).toBe(0);
    expect(unstable.harness.vendorAssumptions.accountIdentityField).toBe("unconfirmed");
  });

  it("rejects a second Verdant user linking the same provider account and never leaks tokens or discovery", async () => {
    const env = SensorPushMockOAuthHarnessFactory.createShared();
    const first = Phase2bIsolationFixtures.connectAccount({
      harness: env.harness,
      provider: env.provider,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-shared",
      tentId: "tent-a",
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect((await env.harness.listSensors("session-a", first.connection.id)).ok).toBe(true);
    const tokensA = env.store.tokens.get("acct-shared");
    const second = Phase2bIsolationFixtures.connectAccount({
      harness: env.workerB,
      provider: env.provider,
      userId: "user-b",
      sessionId: "session-b",
      accountId: "acct-shared",
      tentId: "tent-b",
    });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.error).toMatch(/already linked|another user|provider account/);
    expect(env.store.tokens.get("acct-shared")?.accessToken).toBe(tokensA?.accessToken);
    expect(
      env.harness.bind({
        sessionId: "session-a",
        connectionId: first.connection.id,
        sensorId: "sensor-acct-shared",
        tentId: "tent-a",
      }).ok,
    ).toBe(true);
    const inspectionB = env.workerB.inspectConnection("session-b", first.connection.id);
    const discoveryB = await env.workerB.listSensors("session-b", first.connection.id);
    expect(inspectionB.ok).toBe(false);
    expect(discoveryB.ok).toBe(false);
    const responsesB = JSON.stringify({ callback: second, inspectionB, discoveryB });
    expect(responsesB).not.toContain(tokensA?.accessToken ?? "missing-token");
    expect(responsesB).not.toContain("sensor-acct-shared");
    expect(env.store.discoveredSensors.get("acct-shared")).toEqual(["sensor-acct-shared"]);
  });

  it("blocks a shared provider call at 60,999 ms and allows it at 61,000 ms by fake call count", async () => {
    const env = SensorPushMockOAuthHarnessFactory.createShared();
    const connected = Phase2bIsolationFixtures.connectAccount({
      harness: env.harness,
      provider: env.provider,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      tentId: "tent-a",
    });
    if (!connected.ok) throw new Error(connected.error);
    expect((await env.harness.listSensors("session-a", connected.connection.id)).ok).toBe(true);
    expect(env.provider.listCalls).toBe(1);
    env.clock.advanceMs(60_999);
    const blocked = await env.workerB.listSensors("session-a", connected.connection.id);
    expect(blocked.ok).toBe(false);
    expect(env.provider.listCalls).toBe(1);
    env.clock.advanceMs(1);
    expect(SENSORPUSH_MIN_REQUEST_INTERVAL_MS).toBe(61_000);
    expect((await env.workerB.listSensors("session-a", connected.connection.id)).ok).toBe(true);
    expect(env.provider.listCalls).toBe(2);
  });

  it("binds from validated cache with zero additional provider calls", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    const connected = Phase2bIsolationFixtures.connectAccount({
      harness: env.harness,
      provider: env.provider,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      tentId: "tent-a",
    });
    if (!connected.ok) throw new Error(connected.error);
    expect((await env.harness.listSensors("session-a", connected.connection.id)).ok).toBe(true);
    const calls = env.provider.listCalls;
    const bound = env.harness.bind({
      sessionId: "session-a",
      connectionId: connected.connection.id,
      sensorId: "sensor-acct-a",
      tentId: "tent-a",
    });
    expect(bound.ok).toBe(true);
    expect(env.provider.listCalls).toBe(calls);
    expect(env.provider.samplesCalls).toBe(0);
  });

  it("honors a 429 backoff longer than 61s by fake call count until exact expiry", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    const connected = Phase2bIsolationFixtures.connectAccount({
      harness: env.harness,
      provider: env.provider,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      tentId: "tent-a",
    });
    if (!connected.ok) throw new Error(connected.error);
    expect((await env.harness.listSensors("session-a", connected.connection.id)).ok).toBe(true);
    expect(
      env.harness.bind({
        sessionId: "session-a",
        connectionId: connected.connection.id,
        sensorId: "sensor-acct-a",
        tentId: "tent-a",
      }).ok,
    ).toBe(true);
    env.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    env.provider.addSample("acct-a", "sensor-acct-a", {
      observed: new Date(env.clock.nowMs() - 60_000).toISOString(),
      temperature: 77,
      humidity: 55,
    });
    env.provider.nextHttpStatus = 429;
    env.provider.nextRetryAfterSeconds = 120;
    const limited = await env.harness.poll("session-a", connected.connection.id);
    expect(limited.ok).toBe(false);
    expect(env.provider.samplesCalls).toBe(1);
    env.clock.advanceMs(119_999);
    const still = await env.harness.poll("session-a", connected.connection.id);
    expect(still.ok).toBe(false);
    expect(env.provider.samplesCalls).toBe(1);
    env.clock.advanceMs(1);
    expect((await env.harness.poll("session-a", connected.connection.id)).ok).toBe(true);
    expect(env.provider.samplesCalls).toBe(2);
  });

  it("enforces a five-minute polling cadence of 300,000 ms", async () => {
    expect(SENSORPUSH_DEFAULT_POLL_INTERVAL_MS).toBe(300_000);
    const env = SensorPushMockOAuthHarnessFactory.create();
    const connected = Phase2bIsolationFixtures.connectAccount({
      harness: env.harness,
      provider: env.provider,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      tentId: "tent-a",
    });
    if (!connected.ok) throw new Error(connected.error);
    expect((await env.harness.listSensors("session-a", connected.connection.id)).ok).toBe(true);
    expect(
      env.harness.bind({
        sessionId: "session-a",
        connectionId: connected.connection.id,
        sensorId: "sensor-acct-a",
        tentId: "tent-a",
      }).ok,
    ).toBe(true);
    env.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    env.provider.addSample("acct-a", "sensor-acct-a", {
      observed: new Date(env.clock.nowMs() - 60_000).toISOString(),
      temperature: 77,
      humidity: 55,
    });
    expect((await env.harness.poll("session-a", connected.connection.id)).ok).toBe(true);
    const samplesAfterFirst = env.provider.samplesCalls;
    env.clock.advanceMs(299_999);
    const early = await env.harness.poll("session-a", connected.connection.id);
    expect(early.ok).toBe(false);
    if (!early.ok) expect(early.error).toMatch(/cadence/);
    expect(env.provider.samplesCalls).toBe(samplesAfterFirst);
    env.clock.advanceMs(1);
    expect((await env.harness.poll("session-a", connected.connection.id)).ok).toBe(true);
    expect(env.provider.samplesCalls).toBe(samplesAfterFirst + 1);
  });
});
