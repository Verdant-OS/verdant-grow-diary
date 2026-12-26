import { describe, expect, it } from "vitest";

import { SENSORPUSH_OAUTH_ACCESS_TTL_MS } from "./helpers/sensorPushMockOAuthHarness";
import {
  SENSORPUSH_OAUTH_FAKE_CLIENT_ID,
  SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
  SENSORPUSH_OAUTH_TOKEN_URL,
  SensorPushMockOAuthHarnessFactory,
  SensorPushSecretRedaction,
} from "./helpers/sensorPushMockOAuthHarness";

const URI = SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI;

class Phase2bTokenFixtures {
  static connected() {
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
    const callback = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
    if (!callback.ok) throw new Error(callback.error);
    return { ...env, connectionId: callback.connection.id, started, authorized };
  }
}

describe("SensorPush OAuth Phase 2B token endpoint shapes and refresh lifecycle", () => {
  it("posts JSON authorization_code and refresh_token grants to the token endpoint", async () => {
    const env = Phase2bTokenFixtures.connected();
    const codeReq = env.provider.tokenRequests[0];
    expect(codeReq?.method).toBe("POST");
    expect(codeReq?.url).toBe(SENSORPUSH_OAUTH_TOKEN_URL);
    expect(codeReq?.headers["Content-Type"]).toBe("application/json");
    expect(codeReq?.body.grant_type).toBe("authorization_code");
    expect(codeReq?.body.client_id).toBe(SENSORPUSH_OAUTH_FAKE_CLIENT_ID);
    expect(codeReq?.body.client_secret).toBe(env.harness.clientSecret);
    expect(codeReq?.body.redirect_uri).toBe(URI);
    expect(typeof codeReq?.body.code).toBe("string");

    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const refreshed = await env.harness.refreshIfExpired("session-a", env.connectionId);
    expect(refreshed.ok).toBe(true);
    const refreshReq = env.provider.tokenRequests[1];
    expect(refreshReq?.method).toBe("POST");
    expect(refreshReq?.url).toBe(SENSORPUSH_OAUTH_TOKEN_URL);
    expect(refreshReq?.headers["Content-Type"]).toBe("application/json");
    expect(refreshReq?.body.grant_type).toBe("refresh_token");
    expect(refreshReq?.body.client_id).toBe(SENSORPUSH_OAUTH_FAKE_CLIENT_ID);
    expect(refreshReq?.body.client_secret).toBe(env.harness.clientSecret);
    expect(typeof refreshReq?.body.refresh_token).toBe("string");
    expect(env.harness.vendorAssumptions.tokenEndpointJsonPost).toBe("unconfirmed");
  });

  it("reuses the identical redirect_uri from the authorization request and rejects a mismatch", () => {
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
    env.provider.nextExchangeRedirectUri = "http://localhost:8080/sensors/sensorpush/callback";
    const mismatched = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
    expect(mismatched.ok).toBe(false);
    expect(env.store.tokens.size).toBe(0);

    const matched = Phase2bTokenFixtures.connected();
    expect(matched.provider.tokenRequests[0]?.body.redirect_uri).toBe(URI);
    expect(matched.provider.tokenRequests[0]?.body.redirect_uri).toBe(
      new URL(matched.started.authorizeUrl).searchParams.get("redirect_uri"),
    );
  });

  it("fails closed on malformed token responses, missing fields, bad expires_in, and unexpected status", () => {
    const cases: Array<{
      label: string;
      response: { status: number; bodyText: string };
    }> = [
      { label: "non-json", response: { status: 200, bodyText: "not-json" } },
      {
        label: "missing access_token",
        response: {
          status: 200,
          bodyText: JSON.stringify({
            refresh_token: "refresh-acct-a-missing-access",
            expires_in: 3600,
            account_id: "acct-a",
          }),
        },
      },
      {
        label: "bad expires_in",
        response: {
          status: 200,
          bodyText: JSON.stringify({
            access_token: "access-acct-a-bad-expiry",
            refresh_token: "refresh-acct-a-bad-expiry",
            expires_in: "soon",
            account_id: "acct-a",
          }),
        },
      },
      {
        label: "unexpected status",
        response: {
          status: 500,
          bodyText: JSON.stringify({ error: "server_error" }),
        },
      },
    ];
    for (const row of cases) {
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
      env.provider.nextTokenResponse = row.response;
      const callback = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
      expect(callback.ok, row.label).toBe(false);
      expect(env.store.tokens.size, row.label).toBe(0);
      expect(env.store.connections.size, row.label).toBe(0);
    }
  });

  it("treats an expired access token as needing refresh and redacts secrets from public surfaces", async () => {
    const env = Phase2bTokenFixtures.connected();
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const before = env.provider.refreshCalls;
    const refreshed = await env.harness.refreshIfExpired("session-a", env.connectionId);
    expect(refreshed.ok).toBe(true);
    expect(env.provider.refreshCalls - before).toBe(1);
    const tokens = env.store.tokens.get("acct-a");
    const status = env.harness.syncStatus("session-a", env.connectionId);
    const surfaces = `${env.harness.dumpPublic()}\n${JSON.stringify(status)}\n${env.store.audit.join("\n")}`;
    expect(SensorPushSecretRedaction.containsSecret(surfaces, env.harness.secrets())).toBe(false);
    expect(surfaces).not.toContain(env.harness.clientSecret);
    expect(tokens?.accessToken).toBeTruthy();
    if (tokens) expect(surfaces).not.toContain(tokens.accessToken);
  });

  it("handles revoked, omitted, unchanged, and rotated refresh tokens", async () => {
    const rotated = Phase2bTokenFixtures.connected();
    const originalRefresh = rotated.store.tokens.get("acct-a")?.refreshToken;
    rotated.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    expect((await rotated.harness.refreshIfExpired("session-a", rotated.connectionId)).ok).toBe(
      true,
    );
    expect(rotated.store.tokens.get("acct-a")?.refreshToken).not.toBe(originalRefresh);

    const unchanged = Phase2bTokenFixtures.connected();
    const kept = unchanged.store.tokens.get("acct-a")?.refreshToken;
    unchanged.provider.nextRefreshTokenMode = "unchanged";
    unchanged.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    expect((await unchanged.harness.refreshIfExpired("session-a", unchanged.connectionId)).ok).toBe(
      true,
    );
    expect(unchanged.store.tokens.get("acct-a")?.refreshToken).toBe(kept);

    const omitted = Phase2bTokenFixtures.connected();
    const omittedKept = omitted.store.tokens.get("acct-a")?.refreshToken;
    omitted.provider.nextRefreshTokenMode = "omitted";
    omitted.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    expect((await omitted.harness.refreshIfExpired("session-a", omitted.connectionId)).ok).toBe(
      true,
    );
    expect(omitted.store.tokens.get("acct-a")?.refreshToken).toBe(omittedKept);

    const revoked = Phase2bTokenFixtures.connected();
    revoked.provider.refreshTokens.clear();
    revoked.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const failed = await revoked.harness.refreshIfExpired("session-a", revoked.connectionId);
    expect(failed.ok).toBe(false);
    expect(revoked.store.tokens.get("acct-a")?.accessToken).toBeTruthy();
  });

  it("never lets a delayed refresh overwrite a newer grant even when the refresh token string is unchanged", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const connectOnce = () => {
      const started = env.harness.connect("session-a", URI);
      if (!started.ok) throw new Error(started.error);
      const authorized = env.harness.simulateProviderAuthorize({
        accountId: "acct-a",
        redirectUri: URI,
        state: started.state,
      });
      if (!authorized.ok) throw new Error(authorized.error);
      const callback = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
      if (!callback.ok) throw new Error(callback.error);
      return callback.connection.id;
    };
    const firstId = connectOnce();
    env.provider.nextRefreshTokenMode = "unchanged";
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    let release: () => void = () => undefined;
    env.provider.refreshGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refreshBefore = env.provider.refreshCalls;
    const stale = env.harness.refreshIfExpired("session-a", firstId);
    await expect.poll(() => env.provider.refreshCalls).toBe(refreshBefore + 1);
    const startedRefresh = env.store.tokens.get("acct-a")?.refreshToken;
    const startedGeneration = env.store.tokens.get("acct-a")?.grantGeneration;
    env.provider.nextRefreshTokenMode = "unchanged";
    const secondId = connectOnce();
    const newerAccess = env.store.tokens.get("acct-a")?.accessToken;
    const newerGeneration = env.store.tokens.get("acct-a")?.grantGeneration;
    expect(env.store.tokens.get("acct-a")?.refreshToken).toBe(startedRefresh);
    expect(newerGeneration).not.toBe(startedGeneration);
    release();
    await stale;
    expect(env.store.tokens.get("acct-a")?.accessToken).toBe(newerAccess);
    expect(env.store.tokens.get("acct-a")?.grantGeneration).toBe(newerGeneration);
    expect(env.harness.inspectConnection("session-a", secondId).ok).toBe(true);
    env.provider.refreshGate = null;
  });

  it("never lets a delayed refresh overwrite a reconnect after disconnect even when generation would otherwise reset", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const connectOnce = () => {
      const started = env.harness.connect("session-a", URI);
      if (!started.ok) throw new Error(started.error);
      const authorized = env.harness.simulateProviderAuthorize({
        accountId: "acct-a",
        redirectUri: URI,
        state: started.state,
      });
      if (!authorized.ok) throw new Error(authorized.error);
      const callback = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
      if (!callback.ok) throw new Error(callback.error);
      return callback.connection.id;
    };
    const firstId = connectOnce();
    env.provider.nextRefreshTokenMode = "unchanged";
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    let release: () => void = () => undefined;
    env.provider.refreshGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refreshBefore = env.provider.refreshCalls;
    const stale = env.harness.refreshIfExpired("session-a", firstId);
    await expect.poll(() => env.provider.refreshCalls).toBe(refreshBefore + 1);
    const startedRefresh = env.store.tokens.get("acct-a")?.refreshToken;
    const startedGeneration = env.store.tokens.get("acct-a")?.grantGeneration;
    expect(env.harness.disconnect("session-a", firstId).ok).toBe(true);
    expect(env.store.tokens.has("acct-a")).toBe(false);
    env.provider.nextRefreshTokenMode = "unchanged";
    const secondId = connectOnce();
    const newerAccess = env.store.tokens.get("acct-a")?.accessToken;
    const newerGeneration = env.store.tokens.get("acct-a")?.grantGeneration;
    expect(env.store.tokens.get("acct-a")?.refreshToken).toBe(startedRefresh);
    expect(newerGeneration).not.toBe(startedGeneration);
    release();
    await stale;
    expect(env.store.tokens.get("acct-a")?.accessToken).toBe(newerAccess);
    expect(env.store.tokens.get("acct-a")?.grantGeneration).toBe(newerGeneration);
    expect(env.harness.inspectConnection("session-a", secondId).ok).toBe(true);
    env.provider.refreshGate = null;
  });

  it("never lets a delayed refresh revive a disconnected grant", async () => {
    const env = Phase2bTokenFixtures.connected();
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    let release: () => void = () => undefined;
    env.provider.refreshGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refreshBefore = env.provider.refreshCalls;
    const pending = env.harness.refreshIfExpired("session-a", env.connectionId);
    await expect.poll(() => env.provider.refreshCalls).toBe(refreshBefore + 1);
    expect(env.harness.disconnect("session-a", env.connectionId).ok).toBe(true);
    expect(env.store.tokens.has("acct-a")).toBe(false);
    release();
    const refreshed = await pending;
    expect(refreshed.ok).toBe(false);
    expect(env.store.tokens.has("acct-a")).toBe(false);
    env.provider.refreshGate = null;
  });

  it("does not refresh or commit against a grant replaced before the deferred refresh starts", async () => {
    const env = SensorPushMockOAuthHarnessFactory.create();
    env.provider.seedAccount("acct-a", ["sensor-a"]);
    env.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const connectOnce = () => {
      const started = env.harness.connect("session-a", URI);
      if (!started.ok) throw new Error(started.error);
      const authorized = env.harness.simulateProviderAuthorize({
        accountId: "acct-a",
        redirectUri: URI,
        state: started.state,
      });
      if (!authorized.ok) throw new Error(authorized.error);
      const callback = env.harness.handleCallback("session-a", URI, authorized.callbackQuery);
      if (!callback.ok) throw new Error(callback.error);
      return callback.connection.id;
    };
    const firstId = connectOnce();
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const refreshBefore = env.provider.refreshCalls;
    const stale = env.harness.refreshIfExpired("session-a", firstId);
    const secondId = connectOnce();
    const newerAccess = env.store.tokens.get("acct-a")?.accessToken;
    const newerGeneration = env.store.tokens.get("acct-a")?.grantGeneration;
    const staleResult = await stale;
    expect(staleResult.ok).toBe(false);
    expect(env.provider.refreshCalls).toBe(refreshBefore);
    expect(env.store.tokens.get("acct-a")?.accessToken).toBe(newerAccess);
    expect(env.store.tokens.get("acct-a")?.grantGeneration).toBe(newerGeneration);
    expect(env.harness.inspectConnection("session-a", secondId).ok).toBe(true);
  });

  it("rejects a refresh whose account identity is missing or does not match the connection", async () => {
    for (const nextAccountId of ["acct-other", null] as const) {
      const env = Phase2bTokenFixtures.connected();
      const previous = env.store.tokens.get("acct-a");
      expect(previous).toBeTruthy();
      env.provider.nextAccountId = nextAccountId;
      env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
      const refreshed = await env.harness.refreshIfExpired("session-a", env.connectionId);
      expect(refreshed.ok, String(nextAccountId)).toBe(false);
      expect(env.store.tokens.get("acct-a"), String(nextAccountId)).toEqual(previous);
    }
  });

  it("rejects empty or malformed present refresh_token values and preserves an omitted refresh_token", async () => {
    const malformed = ["", "   ", 12] as const;
    for (const refreshToken of malformed) {
      const env = Phase2bTokenFixtures.connected();
      const previous = env.store.tokens.get("acct-a");
      expect(previous).toBeTruthy();
      env.provider.nextTokenResponse = {
        status: 200,
        bodyText: JSON.stringify({
          access_token: "access-acct-a-malformed-refresh",
          refresh_token: refreshToken,
          expires_in: 3600,
          account_id: "acct-a",
        }),
      };
      env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
      const refreshed = await env.harness.refreshIfExpired("session-a", env.connectionId);
      expect(refreshed.ok, JSON.stringify(refreshToken)).toBe(false);
      expect(env.store.tokens.get("acct-a"), JSON.stringify(refreshToken)).toEqual(previous);
    }

    const omitted = Phase2bTokenFixtures.connected();
    const kept = omitted.store.tokens.get("acct-a")?.refreshToken;
    omitted.provider.nextTokenResponse = {
      status: 200,
      bodyText: JSON.stringify({
        access_token: "access-acct-a-omitted-refresh",
        expires_in: 3600,
        account_id: "acct-a",
      }),
    };
    omitted.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    expect((await omitted.harness.refreshIfExpired("session-a", omitted.connectionId)).ok).toBe(
      true,
    );
    expect(omitted.store.tokens.get("acct-a")?.refreshToken).toBe(kept);
    expect(omitted.store.tokens.get("acct-a")?.accessToken).toBe("access-acct-a-omitted-refresh");
  });

  it("rejects a present refresh_token shorter than 8 characters and keeps the previous grant", async () => {
    const env = Phase2bTokenFixtures.connected();
    const previous = env.store.tokens.get("acct-a");
    expect(previous).toBeTruthy();
    env.provider.nextTokenResponse = {
      status: 200,
      bodyText: JSON.stringify({
        access_token: "access-acct-a-short-refresh",
        refresh_token: "tiny",
        expires_in: 3600,
        account_id: "acct-a",
      }),
    };
    env.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const refreshed = await env.harness.refreshIfExpired("session-a", env.connectionId);
    expect(refreshed.ok).toBe(false);
    expect(env.store.tokens.get("acct-a")).toEqual(previous);
  });

  it("rejects a whitespace-only access_token of 8 or more characters on callback and refresh", async () => {
    const callbackEnv = SensorPushMockOAuthHarnessFactory.create();
    callbackEnv.provider.seedAccount("acct-a", ["sensor-a"]);
    callbackEnv.harness.seedUser("user-a", "session-a", ["tent-a"]);
    const started = callbackEnv.harness.connect("session-a", URI);
    if (!started.ok) throw new Error(started.error);
    const authorized = callbackEnv.harness.simulateProviderAuthorize({
      accountId: "acct-a",
      redirectUri: URI,
      state: started.state,
    });
    if (!authorized.ok) throw new Error(authorized.error);
    callbackEnv.provider.nextTokenResponse = {
      status: 200,
      bodyText: JSON.stringify({
        access_token: "        ",
        refresh_token: "refresh-acct-a-whitespace-access",
        expires_in: 3600,
        account_id: "acct-a",
      }),
    };
    const callback = callbackEnv.harness.handleCallback("session-a", URI, authorized.callbackQuery);
    expect(callback.ok).toBe(false);
    expect(callbackEnv.store.tokens.size).toBe(0);
    expect(callbackEnv.store.connections.size).toBe(0);

    const refreshEnv = Phase2bTokenFixtures.connected();
    const previous = refreshEnv.store.tokens.get("acct-a");
    expect(previous).toBeTruthy();
    refreshEnv.provider.nextTokenResponse = {
      status: 200,
      bodyText: JSON.stringify({
        access_token: "        ",
        refresh_token: "refresh-acct-a-whitespace-refresh",
        expires_in: 3600,
        account_id: "acct-a",
      }),
    };
    refreshEnv.clock.advanceMs(SENSORPUSH_OAUTH_ACCESS_TTL_MS);
    const refreshed = await refreshEnv.harness.refreshIfExpired(
      "session-a",
      refreshEnv.connectionId,
    );
    expect(refreshed.ok).toBe(false);
    expect(refreshEnv.store.tokens.get("acct-a")).toEqual(previous);
  });
});
