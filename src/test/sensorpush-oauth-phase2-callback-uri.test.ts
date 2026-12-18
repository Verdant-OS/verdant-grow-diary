import { describe, expect, it } from "vitest";

import {
  SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI,
  SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
  SensorPushCallbackUriRules,
  SensorPushMockOAuthHarnessFactory,
} from "./helpers/sensorPushMockOAuthHarness";

describe("SensorPush OAuth callback URI validation", () => {
  it("accepts only the exact production and local callback URIs", () => {
    expect(SensorPushCallbackUriRules.validate(SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI).ok).toBe(
      true,
    );
    expect(SensorPushCallbackUriRules.validate(SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI).ok).toBe(true);
    expect(SensorPushCallbackUriRules.allowedUris()).toEqual([
      SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
      SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI,
    ]);
  });

  it.each([
    ["trailing slash production", `${SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI}/`],
    ["trailing slash local", `${SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI}/`],
    ["http production", "http://verdantgrowdiary.com/sensors/sensorpush/callback"],
    ["https local", "https://localhost:8080/sensors/sensorpush/callback"],
    ["wrong host", "https://evil.example/sensors/sensorpush/callback"],
    ["wrong port", "http://localhost:5173/sensors/sensorpush/callback"],
    ["wrong path", "https://verdantgrowdiary.com/sensors/sensorpush/oauth"],
    ["extra segment", "https://verdantgrowdiary.com/sensors/sensorpush/callback/extra"],
    ["query injection", `${SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI}?next=https://evil.example`],
    ["fragment injection", `${SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI}#steal`],
    ["missing path", "https://verdantgrowdiary.com"],
  ])("rejects %s", (_label, uri) => {
    const result = SensorPushCallbackUriRules.validate(uri);
    expect(result.ok).toBe(false);
    expect(result.simulated).toBe(true);
    expect(result.mode).toBe("simulated");
  });

  it("refuses connect when the redirect URI fails the string guard", () => {
    const { harness } = SensorPushMockOAuthHarnessFactory.create();
    harness.seedUser("user-a", "session-a", ["tent-a"]);
    const denied = harness.connect(
      "session-a",
      "https://verdantgrowdiary.com/sensors/sensorpush/callback/",
    );
    expect(denied.ok).toBe(false);
  });
});
