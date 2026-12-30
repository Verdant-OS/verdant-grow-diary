/**
 * A "Connect this browser" step still running when the signed-in person leaves
 * must not write a pass, a pending request or a client registration afterwards.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  callMcpTool,
  completeAuthorization,
  getPendingAuthorizationState,
  hasStoredToken,
  probeTools,
  startAuthorization,
} from "@/lib/mcp/browserOAuthClient";
import { clearMcpBrowserAuth } from "@/lib/mcp/browserOAuthSession";

const PASS_KEY = "verdant.mcp.oauth.token.v1";
const PENDING_KEY = "verdant.mcp.oauth.pkce.v1";
const SUPERSEDED = "Connection stopped because the signed-in account changed";

// A fresh issuer per test, because the client caches discovery by issuer.
let issuer = "";
let run = 0;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Answers normally, but signs the person out while `leaveDuring` is in flight. */
function stubNetwork(
  leaveDuring: "discovery" | "register" | "token" | null,
  onLeave: () => void = () => {},
  tokenStatus = 200,
) {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (input: string) => {
    const step = input.includes(".well-known")
      ? "discovery"
      : input.endsWith("/register")
        ? "register"
        : "token";
    calls.push(step);
    if (step === leaveDuring) {
      clearMcpBrowserAuth();
      onLeave();
    }
    if (step === "discovery") {
      return json({
        issuer,
        authorization_endpoint: `${window.location.origin}/#authorize`,
        token_endpoint: `${issuer}/token`,
        registration_endpoint: `${issuer}/register`,
      });
    }
    if (step === "register") return json({ client_id: "TEST_ONLY_CLIENT" });
    return json({ access_token: "TEST_ONLY_PASS", expires_in: 3600 }, tokenStatus);
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

function seedPending(state = "TEST_ONLY_STATE") {
  sessionStorage.setItem(
    PENDING_KEY,
    JSON.stringify({ verifier: "v", state, redirect_uri: "r", client_id: "c" }),
  );
}

beforeEach(() => {
  sessionStorage.clear();
  run += 1;
  issuer = `https://issuer-${run}.example.test`;
});

afterEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("connect step that outlives the signed-in person", () => {
  it("stores the pass when nobody left", async () => {
    stubNetwork(null);
    seedPending();
    await completeAuthorization(issuer, { code: "c", state: "TEST_ONLY_STATE" });
    expect(hasStoredToken()).toBe(true);
    expect(sessionStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it("does not store the pass when the person leaves during the exchange", async () => {
    stubNetwork("token");
    seedPending();
    await expect(
      completeAuthorization(issuer, { code: "c", state: "TEST_ONLY_STATE" }),
    ).rejects.toThrow(SUPERSEDED);
    expect(sessionStorage.length).toBe(0);
  });

  it("does not store the pass when the person leaves while the answer is being read", async () => {
    stubNetwork(null);
    const answer = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: string) => {
      const res = await answer(input);
      if (!input.endsWith("/token")) return res;
      const body: unknown = await res.json();
      return {
        ok: true,
        json: async () => {
          clearMcpBrowserAuth();
          return body;
        },
      };
    });
    seedPending();
    await expect(
      completeAuthorization(issuer, { code: "c", state: "TEST_ONLY_STATE" }),
    ).rejects.toThrow(SUPERSEDED);
    expect(sessionStorage.length).toBe(0);
  });

  it("does not ask for a pass when the person leaves before the exchange", async () => {
    const calls = stubNetwork("discovery");
    seedPending();
    await expect(
      completeAuthorization(issuer, { code: "c", state: "TEST_ONLY_STATE" }),
    ).rejects.toThrow(SUPERSEDED);
    expect(calls).toEqual(["discovery"]);
    expect(sessionStorage.length).toBe(0);
  });

  it("leaves the next person's own pending request alone when the old exchange fails", async () => {
    stubNetwork("token", () => seedPending("NEXT_PERSON_STATE"), 400);
    seedPending();
    await expect(
      completeAuthorization(issuer, { code: "c", state: "TEST_ONLY_STATE" }),
    ).rejects.toThrow(SUPERSEDED);
    expect(getPendingAuthorizationState()).toBe("NEXT_PERSON_STATE");
    expect(sessionStorage.getItem(PASS_KEY)).toBeNull();
  });

  it("stores no client registration when the person leaves during registration", async () => {
    stubNetwork("register");
    await expect(startAuthorization(issuer, "/settings/agent-integrations")).rejects.toThrow(
      SUPERSEDED,
    );
    expect(sessionStorage.length).toBe(0);
  });

  it("registers nothing when the person leaves during discovery", async () => {
    const calls = stubNetwork("discovery");
    await expect(startAuthorization(issuer, "/settings/agent-integrations")).rejects.toThrow(
      SUPERSEDED,
    );
    expect(calls).toEqual(["discovery"]);
    expect(sessionStorage.length).toBe(0);
  });

  it("starts no pending request when the person leaves just before the redirect", async () => {
    stubNetwork(null);
    const before = window.location.href;
    vi.spyOn(crypto.subtle, "digest").mockImplementation(async () => {
      clearMcpBrowserAuth();
      return new ArrayBuffer(32);
    });
    await expect(startAuthorization(issuer, "/settings/agent-integrations")).rejects.toThrow(
      SUPERSEDED,
    );
    expect(sessionStorage.length).toBe(0);
    expect(window.location.href).toBe(before);
  });
});

describe("MCP call that outlives the signed-in person", () => {
  /** Signs the person out while the named request is being answered. */
  function stubMcp(leaveDuring: string | null) {
    const methods: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      const { method } = JSON.parse(init.body) as { method: string };
      methods.push(method);
      if (method === leaveDuring) clearMcpBrowserAuth();
      return json({
        jsonrpc: "2.0",
        id: 1,
        result:
          method === "tools/list"
            ? { tools: [{ name: "list_grows" }] }
            : { structuredContent: { grows: [{ id: "FIRST_PERSON_GROW" }] } },
      });
    });
    return methods;
  }

  beforeEach(() => {
    sessionStorage.setItem(
      PASS_KEY,
      JSON.stringify({ access_token: "TEST_ONLY_PASS", obtained_at: Date.now(), expires_in: 3600 }),
    );
  });

  it("answers normally when nobody left", async () => {
    stubMcp(null);
    expect(await probeTools("https://mcp.example.test")).toMatchObject({
      status: "connected",
      growCount: 1,
    });
    expect(await callMcpTool("https://mcp.example.test", "list_grows", {})).toMatchObject({
      status: "ok",
    });
  });

  it.each([
    ["initialize", ["initialize"]],
    ["tools/list", ["initialize", "tools/list"]],
    ["tools/call", ["initialize", "tools/list", "tools/call"]],
  ])("a probe left during %s returns no data and sends nothing more", async (step, sent) => {
    const methods = stubMcp(step);
    const result = await probeTools("https://mcp.example.test");
    expect(result).toMatchObject({ status: "not_connected", message: SUPERSEDED });
    expect(result.growCount).toBeUndefined();
    expect(result.toolNames).toBeUndefined();
    expect(methods).toEqual(sent);
  });

  it.each([
    ["initialize", ["initialize"]],
    ["tools/call", ["initialize", "tools/call"]],
  ])("a tool call left during %s returns no data and sends nothing more", async (step, sent) => {
    const methods = stubMcp(step);
    expect(await callMcpTool("https://mcp.example.test", "list_grows", {})).toEqual({
      status: "not_connected",
      message: SUPERSEDED,
    });
    expect(methods).toEqual(sent);
  });
});
