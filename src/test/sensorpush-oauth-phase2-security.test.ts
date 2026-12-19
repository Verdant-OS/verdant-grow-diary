import { afterEach, describe, expect, it, vi } from "vitest";

import { SENSORPUSH_MIN_REQUEST_INTERVAL_MS } from "@/lib/sensorPushSampleRules";
import {
  SENSORPUSH_OAUTH_ACCESS_TTL_MS,
  SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
  SENSORPUSH_OAUTH_STATE_TTL_MS,
  SensorPushMockOAuthHarnessFactory,
  SensorPushSecretRedaction,
  type SensorPushDeterministicClock,
  type SensorPushFakeProvider,
  type SensorPushMockOAuthHarness,
} from "./helpers/sensorPushMockOAuthHarness";

class SecurityFixtures {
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

const connectBound = SecurityFixtures.connectBound;
const iso = SecurityFixtures.iso;

const URI = SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SensorPush OAuth simulated security and isolation", () => {
  it("never calls the network fetch API", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const env = SensorPushMockOAuthHarnessFactory.createShared();
    const connectionId = await connectBound({
      harness: env.harness,
      provider: env.provider,
      clock: env.clock,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    await env.harness.poll("session-a", connectionId);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects OAuth denial and does not create a connection", () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const started = env.harness.connect("session-a", URI);
    if (!started.ok) throw new Error("connect failed");
    const denied = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: URI,
      state: started.state,
      deny: "access_denied",
    });
    if (!denied.ok) throw new Error("deny failed");
    const callback = env.harness.handleCallback("session-a", URI, denied.callbackQuery);
    expect(callback.ok).toBe(false);
    if (callback.ok) return;
    expect(callback.error).toContain("access_denied");
    expect(callback.simulated).toBe(true);
    expect(env.store.connections.size).toBe(0);
  });

  it("redacts a secret-bearing OAuth denial from the returned error and public audit", () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const started = env.harness.connect("session-a", URI);
    if (!started.ok) throw new Error("connect failed");
    const denied = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: URI,
      state: started.state,
      deny: env.harness.clientSecret,
    });
    if (!denied.ok) throw new Error("deny failed");
    const callback = env.harness.handleCallback("session-a", URI, denied.callbackQuery);
    expect(callback.ok).toBe(false);
    if (callback.ok) return;
    const surfaces = `${callback.error}\n${env.harness.dumpPublic()}\n${env.store.audit.join("\n")}`;
    expect(surfaces).not.toContain(env.harness.clientSecret);
    expect(SensorPushSecretRedaction.containsSecret(surfaces, env.harness.secrets())).toBe(false);
  });

  it("rejects expired and replayed single-use state nonces", () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const started = env.harness.connect("session-a", URI);
    if (!started.ok) throw new Error("connect failed");
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error("authorize failed");
    env.clock.advanceMs(SENSORPUSH_OAUTH_STATE_TTL_MS + 1);
    const expired = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.error).toMatch(/expired/);

    const fresh = SensorPushMockOAuthHarnessFactory.create();
    fresh.provider.seedAccount("acct-a", ["sensor-a"]);
    fresh.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const again = fresh.harness.connect("session-a", URI);
    if (!again.ok) throw new Error("connect failed");
    const okAuth = fresh.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: URI,
      state: again.state,
    });
    if (!okAuth.ok) throw new Error("authorize failed");
    const first = fresh.harness.handleCallback("session-a", URI, okAuth.callbackQuery);
    expect(first.ok).toBe(true);
    const replay = fresh.harness.handleCallback("session-a", URI, okAuth.callbackQuery);
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.error).toMatch(/already used/);
  });

  it("rejects a callback received under a different session than the initiator", () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    env.harness.seedUser("user-b", "session-b", ["tent-b"]);
    const started = env.harness.connect("session-a", URI);
    if (!started.ok) throw new Error("connect failed");
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error("authorize failed");
    const wrong = env.harness.handleCallback("session-b", URI, authorized.callbackQuery);
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.error).toMatch(/session mismatch/);
    const owner = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
    expect(owner.ok).toBe(true);
  });

  it("isolates two users from inspecting, binding, polling, reading, or disconnecting each other", async () => {
    const env = SensorPushMockOAuthHarnessFactory.createShared();
    const connA = await connectBound({
      harness: env.harness,
      provider: env.provider,
      clock: env.clock,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    env.provider.seedAccount("acct-b", ["sensor-b"]);
    env.workerB.seedUser("user-b", "session-b", ["tent-b"]);
    expect(env.workerB.inspectConnection("session-b", connA).ok).toBe(false);
    expect((await env.workerB.listSensors("session-b", connA)).ok).toBe(false);
    expect(
      env.workerB.bind({
        sessionId: "session-b",
        connectionId: connA,
        sensorId: "sensor-a",
        tentId: "tent-b",
      }).ok,
    ).toBe(false);
    expect((await env.workerB.poll("session-b", connA)).ok).toBe(false);
    expect(env.workerB.readingsFor("session-b", connA).ok).toBe(false);
    expect(env.workerB.syncStatus("session-b", connA).ok).toBe(false);
    expect(env.workerB.disconnect("session-b", connA).ok).toBe(false);
    expect(env.harness.inspectConnection("session-a", connA).ok).toBe(true);
  });

  it("rejects foreign sensors and foreign tents", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.provider.seedAccount("acct-b", ["sensor-b"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    env.harness.seedUser("user-b", "session-b", ["tent-b"]);
    const started = env.harness.connect("session-a", URI);
    if (!started.ok) throw new Error("connect failed");
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error("authorize failed");
    const callback = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
    if (!callback.ok) throw new Error("callback failed");
    expect((await env.harness.listSensors("session-a", callback.connection.id)).ok).toBe(true);
    expect(
      env.harness.bind({
        sessionId: "session-a",
        connectionId: callback.connection.id,
        sensorId: "sensor-b",
        tentId: "tent-a",
      }).ok,
    ).toBe(false);
    expect(
      env.harness.bind({
        sessionId: "session-a",
        connectionId: callback.connection.id,
        sensorId: "sensor-a",
        tentId: "tent-b",
      }).ok,
    ).toBe(false);
  });

  it("blocks connect, bind, and poll after entitlement loss without leaking secrets", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    const connectionId = await connectBound({
      harness: env.harness,
      provider: env.provider,
      clock: env.clock,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    env.harness.setEntitled("user-a", false);
    const connect = env.harness.connect("session-a", URI);
    expect(connect.ok).toBe(false);
    const bind = env.harness.bind({
      sessionId: "session-a",
      connectionId,
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    expect(bind.ok).toBe(false);
    const poll = await env.harness.poll("session-a", connectionId);
    expect(poll.ok).toBe(false);
    expect(env.store.readings).toHaveLength(0);
    const dumped = `${env.harness.dumpPublic()} ${connect.ok ? "" : connect.error} ${bind.ok ? "" : bind.error} ${poll.ok ? "" : poll.error}`;
    expect(SensorPushSecretRedaction.containsSecret(dumped, env.harness.secrets())).toBe(false);
  });

  it("redacts tokens, codes, state, and client secrets from logs, errors, status, and readings", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    const connectionId = await connectBound({
      harness: env.harness,
      provider: env.provider,
      clock: env.clock,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    await env.harness.poll("session-a", connectionId);
    const status = env.harness.syncStatus("session-a", connectionId);
    const readings = env.harness.readingsFor("session-a", connectionId);
    const failed = env.harness.handleCallback(
      "session-a",
      URI,
      "code=missing&state=unknown-state-token",
    );
    const surfaces = [
      env.harness.dumpPublic(),
      JSON.stringify(status),
      JSON.stringify(readings),
      failed.ok ? "" : failed.error,
      ...env.store.audit,
    ].join("\n");
    expect(SensorPushSecretRedaction.containsSecret(surfaces, env.harness.secrets())).toBe(false);
    expect(surfaces).not.toContain(env.harness.clientSecret);
  });

  it("coalesces concurrent expired-token refreshes onto a single fake-provider call", async () => {
    const env = SensorPushMockOAuthHarnessFactory.createShared();
    const connectionId = await connectBound({
      harness: env.harness,
      provider: env.provider,
      clock: env.clock,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const before = env.provider.refreshCalls;
    const [a, b] = await Promise.all([
      env.harness.refreshIfExpired("session-a", connectionId),
      env.workerB.refreshIfExpired("session-a", connectionId),
    ]);
    expect(a.ok && b.ok).toBe(true);
    expect(env.provider.refreshCalls - before).toBe(1);
    const tokens = env.store.tokens.get("acct-a");
    expect(tokens?.accessToken).toBeTruthy();
    if (a.ok && b.ok) expect(a.accessToken).toBe(b.accessToken);
  });

  it("returns simulated refresh failure to every coalesced caller", async () => {
    const env = SensorPushMockOAuthHarnessFactory.createShared();
    const connectionId = await connectBound({
      harness: env.harness,
      provider: env.provider,
      clock: env.clock,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    env.provider.refreshTokens.clear();
    const settled = await Promise.allSettled([
      env.harness.refreshIfExpired("session-a", connectionId),
      env.workerB.refreshIfExpired("session-a", connectionId),
    ]);
    expect(settled.every((row) => row.status === "fulfilled")).toBe(true);
    for (const row of settled) {
      expect(row.status).toBe("fulfilled");
      if (row.status !== "fulfilled") continue;
      expect(row.value.ok).toBe(false);
      if (!row.value.ok) expect(row.value.error).toMatch(/refresh token|refresh failed/);
    }
  });

  it("drops in-flight poll writes when disconnect happens before persist", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    const connectionId = await connectBound({
      harness: env.harness,
      provider: env.provider,
      clock: env.clock,
      userId: "user-a",
      sessionId: "session-a",
      accountId: "acct-a",
      sensorId: "sensor-a",
      tentId: "tent-a",
    });
    env.provider.addSample("acct-a", "sensor-a", {
      observed: iso(env.clock),
      temperature: 77,
      humidity: 55,
    });
    let release: () => void = () => undefined;
    env.provider.samplesGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const pending = env.harness.poll("session-a", connectionId);
    await Promise.resolve();
    const disconnected = env.harness.disconnect("session-a", connectionId);
    expect(disconnected.ok).toBe(true);
    release();
    const result = await pending;
    expect(result.ok).toBe(false);
    expect(env.store.readings).toHaveLength(0);
    const status = env.harness.syncStatus("session-a", connectionId);
    expect(status.ok && status.status.status).toBe("disconnected");
    const inspect = env.harness.inspectConnection("session-a", connectionId);
    expect(inspect.ok && inspect.connection.status).toBe("disconnected");
  });

  it("rejects sensor discovery after entitlement loss without calling the provider", async () => {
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
    env.harness.setEntitled("user-a", false);
    env.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    const listed = await env.harness.listSensors("session-a", callback.connection.id);
    expect(listed.ok).toBe(false);
    if (!listed.ok) expect(listed.error).toMatch(/entitlement/);
    expect(env.provider.listCalls).toBe(callsAfterDiscovery);
  });

  it("refreshes an expired access token before sensor discovery", async () => {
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
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const before = env.provider.refreshCalls;
    const listed = await env.harness.listSensors("session-a", callback.connection.id);
    expect(listed.ok).toBe(true);
    expect(env.provider.refreshCalls - before).toBe(1);
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    env.provider.refreshTokens.clear();
    const callsBeforeFailure = env.provider.listCalls;
    const failed = await env.harness.listSensors("session-a", callback.connection.id);
    expect(failed.ok).toBe(false);
    if (!failed.ok) expect(failed.error).toMatch(/refresh token|refresh failed/);
    expect(env.provider.listCalls).toBe(callsBeforeFailure);
  });

  it("rejects token refresh on a disconnected connection while a sibling keeps the account", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const connectOnce = () => {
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
      return callback.connection.id;
    };
    const firstId = connectOnce();
    const secondId = connectOnce();
    expect(env.harness.disconnect("session-a", firstId).ok).toBe(true);
    expect(env.store.tokens.has("acct-a")).toBe(true);
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const before = env.provider.refreshCalls;
    const tokenBefore = env.store.tokens.get("acct-a")?.accessToken;
    const refreshed = await env.harness.refreshIfExpired("session-a", firstId);
    expect(refreshed.ok).toBe(false);
    if (!refreshed.ok) expect(refreshed.error).toMatch(/disconnected/);
    expect(env.provider.refreshCalls).toBe(before);
    expect(env.store.tokens.get("acct-a")?.accessToken).toBe(tokenBefore);
    const sibling = await env.harness.refreshIfExpired("session-a", secondId);
    expect(sibling.ok).toBe(true);
    expect(env.provider.refreshCalls - before).toBe(1);
  });

  it("rejects discovery when disconnect lands during an in-flight token refresh", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const connectOnce = () => {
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
      return callback.connection.id;
    };
    const firstId = connectOnce();
    const secondId = connectOnce();
    expect((await env.harness.listSensors("session-a", firstId)).ok).toBe(true);
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    let release: () => void = () => undefined;
    env.provider.refreshGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refreshBefore = env.provider.refreshCalls;
    const callsBefore = env.provider.listCalls;
    const pending = env.harness.listSensors("session-a", firstId);
    await expect.poll(() => env.provider.refreshCalls).toBe(refreshBefore + 1);
    expect(env.harness.disconnect("session-a", firstId).ok).toBe(true);
    expect(env.store.tokens.has("acct-a")).toBe(true);
    release();
    const listed = await pending;
    expect(listed.ok).toBe(false);
    if (!listed.ok) expect(listed.error).toMatch(/disconnected/);
    expect(env.provider.refreshCalls).toBe(refreshBefore + 1);
    expect(env.provider.listCalls).toBe(callsBefore);
    env.provider.refreshGate = null;
    const sibling = await env.harness.listSensors("session-a", secondId);
    expect(sibling.ok).toBe(true);
  });

  it("rejects refresh when disconnect lands during an in-flight token refresh", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const connectOnce = () => {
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
      return callback.connection.id;
    };
    const firstId = connectOnce();
    const secondId = connectOnce();
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    let release: () => void = () => undefined;
    env.provider.refreshGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refreshBefore = env.provider.refreshCalls;
    const pending = env.harness.refreshIfExpired("session-a", firstId);
    await expect.poll(() => env.provider.refreshCalls).toBe(refreshBefore + 1);
    expect(env.harness.disconnect("session-a", firstId).ok).toBe(true);
    expect(env.store.tokens.has("acct-a")).toBe(true);
    release();
    const refreshed = await pending;
    expect(refreshed.ok).toBe(false);
    if (!refreshed.ok) expect(refreshed.error).toMatch(/disconnected/);
    expect(env.provider.refreshCalls).toBe(refreshBefore + 1);
    env.provider.refreshGate = null;
    const sibling = await env.harness.refreshIfExpired("session-a", secondId);
    expect(sibling.ok).toBe(true);
  });

  it("does not restore account tokens when the last connection disconnects during refresh", async () => {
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
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    let release: () => void = () => undefined;
    env.provider.refreshGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refreshBefore = env.provider.refreshCalls;
    const pending = env.harness.refreshIfExpired("session-a", callback.connection.id);
    await expect.poll(() => env.provider.refreshCalls).toBe(refreshBefore + 1);
    expect(env.harness.disconnect("session-a", callback.connection.id).ok).toBe(true);
    expect(env.store.tokens.has("acct-a")).toBe(false);
    release();
    const refreshed = await pending;
    expect(refreshed.ok).toBe(false);
    expect(env.provider.refreshCalls).toBe(refreshBefore + 1);
    expect(env.store.tokens.has("acct-a")).toBe(false);
    env.provider.refreshGate = null;
  });

  it("refreshes a replaced token record instead of joining a stale in-flight refresh", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const connectOnce = () => {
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
      return callback.connection.id;
    };
    const firstId = connectOnce();
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    let release: () => void = () => undefined;
    env.provider.refreshGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refreshBefore = env.provider.refreshCalls;
    const stale = env.harness.refreshIfExpired("session-a", firstId);
    await expect.poll(() => env.provider.refreshCalls).toBe(refreshBefore + 1);
    const secondId = connectOnce();
    const replacedRefresh = env.store.tokens.get("acct-a")?.refreshToken;
    expect(replacedRefresh).toBeTruthy();
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const replacement = env.harness.refreshIfExpired("session-a", secondId);
    release();
    const refreshed = await replacement;
    expect(refreshed.ok).toBe(true);
    expect(env.store.tokens.has("acct-a")).toBe(true);
    expect(env.store.tokens.get("acct-a")?.refreshToken).not.toBe(replacedRefresh);
    await stale;
    expect(env.store.tokens.has("acct-a")).toBe(true);
    env.provider.refreshGate = null;
  });
});
