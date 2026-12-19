import { describe, expect, it } from "vitest";

import { SENSORPUSH_MIN_REQUEST_INTERVAL_MS } from "@/lib/sensorPushSampleRules";
import {
  SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
  SensorPushMockOAuthHarnessFactory,
} from "./helpers/sensorPushMockOAuthHarness";

const ACCOUNT = "acct-a";
const SENSOR = "sensor-a";
const TENT = "tent-a";

function connected() {
  const env = SensorPushMockOAuthHarnessFactory.create();
  env.provider.seedAccount(ACCOUNT, [SENSOR]);
  env.harness.seedUser("user-a", "session-a", [TENT]);
  const started = env.harness.connect("session-a", SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI);
  if (!started.ok) throw new Error("connect failed");
  const authorized = env.harness.simulateProviderAuthorize({
    accountId: ACCOUNT,
    redirectUri: SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
    state: started.state,
  });
  if (!authorized.ok) throw new Error("authorize failed");
  const callback = env.harness.handleCallback(
    "session-a",
    SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
    authorized.callbackQuery,
  );
  if (!callback.ok) throw new Error("callback failed");
  return { ...env, connectionId: callback.connection.id, state: started.state };
}

describe("SensorPush OAuth simulated lifecycle", () => {
  it("runs connect -> callback -> bind -> sync status -> disconnect with simulated labels", async () => {
    const env = connected();
    expect(env.harness.inspectConnection("session-a", env.connectionId).ok).toBe(true);
    const listed = await env.harness.listSensors("session-a", env.connectionId);
    expect(listed.ok && listed.sensors).toEqual([SENSOR]);

    const bound = env.harness.bind({
      sessionId: "session-a",
      connectionId: env.connectionId,
      sensorId: SENSOR,
      tentId: TENT,
    });
    expect(bound.ok).toBe(true);
    if (!bound.ok) return;
    expect(bound.connection.simulated).toBe(true);
    expect(bound.connection.mode).toBe("simulated");
    expect(bound.connection.statusLabel).toBe("simulated_bound");

    env.provider.addSample(ACCOUNT, SENSOR, {
      observed: new Date(env.clock.nowMs() - 60_000).toISOString(),
      temperature: 77,
      humidity: 60,
      vpd: 9.99,
    });
    env.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    const polled = await env.harness.poll("session-a", env.connectionId);
    expect(polled.ok).toBe(true);

    const status = env.harness.syncStatus("session-a", env.connectionId);
    expect(status.ok).toBe(true);
    if (!status.ok) return;
    expect(status.status.simulated).toBe(true);
    expect(status.status.mode).toBe("simulated");
    expect(status.status.statusLabel).toMatch(/^simulated_/);
    expect(status.status.readingCount).toBeGreaterThan(0);

    const disconnected = env.harness.disconnect("session-a", env.connectionId);
    expect(disconnected.ok).toBe(true);
    if (!disconnected.ok) return;
    expect(disconnected.connection.status).toBe("disconnected");
    expect(disconnected.connection.statusLabel).toBe("simulated_disconnected");
    const after = env.harness.syncStatus("session-a", env.connectionId);
    expect(after.ok && after.status.status).toBe("disconnected");
  });

  it("rejects sensor discovery after disconnect without calling the provider", async () => {
    const env = connected();
    expect((await env.harness.listSensors("session-a", env.connectionId)).ok).toBe(true);
    const callsAfterDiscovery = env.provider.listCalls;
    expect(env.harness.disconnect("session-a", env.connectionId).ok).toBe(true);
    env.clock.advanceMs(SENSORPUSH_MIN_REQUEST_INTERVAL_MS);
    const listed = await env.harness.listSensors("session-a", env.connectionId);
    expect(listed.ok).toBe(false);
    if (!listed.ok) expect(listed.error).toMatch(/disconnected/);
    expect(env.provider.listCalls).toBe(callsAfterDiscovery);
  });
});
