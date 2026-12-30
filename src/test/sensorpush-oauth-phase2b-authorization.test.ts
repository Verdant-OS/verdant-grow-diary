import { describe, expect, it } from "vitest";

import {
  SENSORPUSH_OAUTH_FAKE_CLIENT_ID,
  SENSORPUSH_OAUTH_HOSTED_AUTHORIZE_URL,
  SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI,
  SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
  SENSORPUSH_OAUTH_STATE_TTL_MS,
  SensorPushHostedAuthorizationRequest,
  SensorPushMockOAuthHarnessFactory,
} from "./helpers/sensorPushMockOAuthHarness";

const PRODUCTION = SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI;
const LOCAL = SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI;
const CALLBACK_URIS = [PRODUCTION, LOCAL] as const;

class Phase2bAuthorizationFixtures {
  static started(redirectUri: string) {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    env.harness.seedUser("user-b", "session-b", ["tent-b"]);
    const started = env.harness.connect("session-a", redirectUri);
    if (!started.ok) throw new Error(started.error);
    return { ...env, started };
  }
}

describe("SensorPush OAuth Phase 2B hosted authorization and callback security", () => {
  it("builds a hosted authorization URL with code response, fake client, encoded redirect, and state", () => {
    for (const redirectUri of CALLBACK_URIS) {
      const { started } = Phase2bAuthorizationFixtures.started(redirectUri);
      const url = new URL(started.authorizeUrl);
      expect(started.authorizeUrl.startsWith(SENSORPUSH_OAUTH_HOSTED_AUTHORIZE_URL)).toBe(true);
      expect(url.origin + url.pathname).toBe("https://cloud.sensorpush.com/prod/");
      expect(url.searchParams.get("response_type")).toBe("code");
      expect(url.searchParams.get("client_id")).toBe(SENSORPUSH_OAUTH_FAKE_CLIENT_ID);
      expect(url.searchParams.get("redirect_uri")).toBe(redirectUri);
      expect(started.authorizeUrl).toContain(`redirect_uri=${encodeURIComponent(redirectUri)}`);
      expect(url.searchParams.get("state")).toBe(started.state);
      expect(started.authorizeUrl).not.toContain("client_secret");
    }
    const built = SensorPushHostedAuthorizationRequest.build({
      clientId: SENSORPUSH_OAUTH_FAKE_CLIENT_ID,
      redirectUri: PRODUCTION,
      state: "state-token-fixture-static",
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.url).toContain("response_type=code");
    expect(built.url).toContain(`redirect_uri=${encodeURIComponent(PRODUCTION)}`);
  });

  it.each(CALLBACK_URIS)("accepts a success callback on %s", (redirectUri) => {
    const env = Phase2bAuthorizationFixtures.started(redirectUri);
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri,
      state: env.started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    const callback = env.harness.handleCallback("session-a", redirectUri, authorized.callbackQuery);
    expect(callback.ok).toBe(true);
    expect(env.provider.tokenCalls).toBe(1);
    expect(env.store.connections.size).toBe(1);
  });

  it.each(CALLBACK_URIS)("fails closed on a denial callback on %s", (redirectUri) => {
    const env = Phase2bAuthorizationFixtures.started(redirectUri);
    const denied = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri,
      state: env.started.state,
      deny: "access_denied",
    });
    if (!denied.ok) throw new Error(denied.error);
    const callback = env.harness.handleCallback("session-a", redirectUri, denied.callbackQuery);
    expect(callback.ok).toBe(false);
    if (!callback.ok) expect(callback.error).toMatch(/denied|access_denied/);
    expect(env.provider.tokenCalls).toBe(0);
    expect(env.store.connections.size).toBe(0);
    expect(env.store.tokens.size).toBe(0);
  });

  it("fails closed on a code-only callback before any token exchange", () => {
    const env = Phase2bAuthorizationFixtures.started(PRODUCTION);
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: PRODUCTION,
      state: env.started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    const code = new URLSearchParams(authorized.callbackQuery).get("code");
    expect(code).toBeTruthy();
    const callback = env.harness.handleCallback("session-a", PRODUCTION, `code=${code}`);
    expect(callback.ok).toBe(false);
    if (!callback.ok) expect(callback.error).toMatch(/missing oauth state/);
    expect(env.provider.tokenCalls).toBe(0);
    expect(env.store.tokens.size).toBe(0);
  });

  it("rejects missing, mismatched, duplicate, expired, replayed, and wrong-session state with zero token calls", () => {
    const missing = Phase2bAuthorizationFixtures.started(PRODUCTION);
    expect(missing.harness.handleCallback("session-a", PRODUCTION, "code=abc").ok).toBe(false);
    expect(missing.provider.tokenCalls).toBe(0);

    const mismatched = Phase2bAuthorizationFixtures.started(PRODUCTION);
    const mismatchAuth = mismatched.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: PRODUCTION,
      state: "state-token-fixture-other",
    });
    if (!mismatchAuth.ok) throw new Error(mismatchAuth.error);
    expect(
      mismatched.harness.handleCallback("session-a", PRODUCTION, mismatchAuth.callbackQuery).ok,
    ).toBe(false);
    expect(mismatched.provider.tokenCalls).toBe(0);

    const duplicate = Phase2bAuthorizationFixtures.started(PRODUCTION);
    const dupAuth = duplicate.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: PRODUCTION,
      state: duplicate.started.state,
    });
    if (!dupAuth.ok) throw new Error(dupAuth.error);
    const dupQuery = `${dupAuth.callbackQuery}&state=${encodeURIComponent(duplicate.started.state)}`;
    expect(duplicate.harness.handleCallback("session-a", PRODUCTION, dupQuery).ok).toBe(false);
    expect(duplicate.provider.tokenCalls).toBe(0);

    const expired = Phase2bAuthorizationFixtures.started(PRODUCTION);
    const expAuth = expired.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: PRODUCTION,
      state: expired.started.state,
    });
    if (!expAuth.ok) throw new Error(expAuth.error);
    expired.clock.advanceMs(SENSORPUSH_OAUTH_STATE_TTL_MS + 1);
    expect(expired.harness.handleCallback("session-a", PRODUCTION, expAuth.callbackQuery).ok).toBe(
      false,
    );
    expect(expired.provider.tokenCalls).toBe(0);

    const replayed = Phase2bAuthorizationFixtures.started(PRODUCTION);
    const replayAuth = replayed.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: PRODUCTION,
      state: replayed.started.state,
    });
    if (!replayAuth.ok) throw new Error(replayAuth.error);
    expect(
      replayed.harness.handleCallback("session-a", PRODUCTION, replayAuth.callbackQuery).ok,
    ).toBe(true);
    expect(replayed.provider.tokenCalls).toBe(1);
    expect(
      replayed.harness.handleCallback("session-a", PRODUCTION, replayAuth.callbackQuery).ok,
    ).toBe(false);
    expect(replayed.provider.tokenCalls).toBe(1);

    const wrongSession = Phase2bAuthorizationFixtures.started(PRODUCTION);
    const wrongAuth = wrongSession.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: PRODUCTION,
      state: wrongSession.started.state,
    });
    if (!wrongAuth.ok) throw new Error(wrongAuth.error);
    expect(
      wrongSession.harness.handleCallback("session-b", PRODUCTION, wrongAuth.callbackQuery).ok,
    ).toBe(false);
    expect(wrongSession.provider.tokenCalls).toBe(0);
    expect(
      wrongSession.harness.handleCallback("session-a", PRODUCTION, wrongAuth.callbackQuery).ok,
    ).toBe(true);
    expect(wrongSession.provider.tokenCalls).toBe(1);
  });

  it("fails closed on a duplicate authorization code without storing a second grant", () => {
    const env = Phase2bAuthorizationFixtures.started(PRODUCTION);
    const firstAuth = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: PRODUCTION,
      state: env.started.state,
    });
    if (!firstAuth.ok) throw new Error(firstAuth.error);
    const first = env.harness.handleCallback("session-a", PRODUCTION, firstAuth.callbackQuery);
    expect(first.ok).toBe(true);
    const code = new URLSearchParams(firstAuth.callbackQuery).get("code");
    const secondStart = env.harness.connect("session-a", PRODUCTION);
    if (!secondStart.ok) throw new Error(secondStart.error);
    const replay = env.harness.handleCallback(
      "session-a",
      PRODUCTION,
      `code=${encodeURIComponent(code ?? "")}&state=${encodeURIComponent(secondStart.state)}`,
    );
    expect(replay.ok).toBe(false);
    expect(env.store.connections.size).toBe(1);
    expect(env.provider.tokenCalls).toBe(1);
  });

  it("records vendor state echo as an unconfirmed assumption", () => {
    const env = Phase2bAuthorizationFixtures.started(PRODUCTION);
    const authorized = env.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: PRODUCTION,
      state: env.started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    // Vendor assumption (unconfirmed): SensorPush echoes the session-bound state on the callback.
    expect(authorized.callbackQuery).toContain(`state=${encodeURIComponent(env.started.state)}`);
    expect(env.harness.vendorAssumptions.callbackStateEcho).toBe("unconfirmed");
  });
});
