import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PRICING_ANALYTICS_EVENT } from "@/lib/pricingAnalytics";
import { GROW_HELP_TOOLKIT_PATH } from "@/lib/growHelpToolkitState";
import {
  getLocalStorageItemForTest,
  setLocalStorageItemForTest,
} from "@/test/helpers/localStorageTestHelper";
import {
  __resetPostHogClientForTests,
  syncPostHogWithConsent,
  type PostHogIdentity,
} from "@/lib/posthogClient";

const FIXTURE_KEY = "phc_test_fixture_not_a_real_key";
const USER_ID = "11111111-1111-4111-8111-111111111111";

const { sdk, getSession, onAuthStateChange } = vi.hoisted(() => ({
  sdk: {
    init: vi.fn(),
    capture: vi.fn(),
    identify: vi.fn(),
    opt_in_capturing: vi.fn(),
    opt_out_capturing: vi.fn(),
    stopSessionRecording: vi.fn(),
    reset: vi.fn(),
  },
  getSession: vi.fn(
    async (): Promise<{
      data: {
        session: {
          user: { id: string; email?: string | null; created_at?: string | null };
        } | null;
      };
    }> => ({ data: { session: null } }),
  ),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
}));

vi.mock("posthog-js", () => ({ default: sdk }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession, onAuthStateChange } },
}));

const originalLocation = window.location;

function setLocation(hostname: string, pathname = "/", search = "", hash = "") {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      hostname,
      pathname,
      search,
      hash,
      protocol: "https:",
      origin: `https://${hostname}`,
      href: `https://${hostname}${pathname}${search}${hash}`,
    },
  });
}

function prodEnv() {
  return { key: FIXTURE_KEY, host: "" };
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

describe("PostHog consent client", () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    __resetPostHogClientForTests();
    sdk.init.mockClear();
    sdk.capture.mockClear();
    sdk.identify.mockClear();
    sdk.opt_in_capturing.mockClear();
    sdk.opt_out_capturing.mockClear();
    sdk.stopSessionRecording.mockClear();
    sdk.reset.mockClear();
    getSession.mockClear();
    onAuthStateChange.mockClear();
    getSession.mockResolvedValue({ data: { session: null } });
    fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(""));
    setLocation("localhost");
    vi.stubEnv("VITE_POSTHOG_KEY", "");
    vi.stubEnv("VITE_POSTHOG_HOST", "");
  });

  afterEach(() => {
    __resetPostHogClientForTests();
    fetchSpy.mockRestore();
    vi.unstubAllEnvs();
    Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
  });

  function expectNoPostHogNetwork() {
    const urls = fetchSpy.mock.calls.map((call) => String(call[0]));
    expect(urls.some((url) => url.toLowerCase().includes("posthog"))).toBe(false);
    expect(document.querySelectorAll("script")).toHaveLength(0);
  }

  it("does not load or capture before consent is granted", async () => {
    const loadSdk = vi.fn(async () => sdk);
    setLocation("verdantgrowdiary.com");
    syncPostHogWithConsent(
      "unset",
      { pathname: "/", search: "", hash: "" },
      { loadSdk, readEnv: prodEnv },
    );
    syncPostHogWithConsent(
      "denied",
      { pathname: "/", search: "", hash: "" },
      { loadSdk, readEnv: prodEnv },
    );
    await flush();
    expect(loadSdk).not.toHaveBeenCalled();
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.capture).not.toHaveBeenCalled();
    expect(sdk.identify).not.toHaveBeenCalled();
    expect(sdk.opt_in_capturing).not.toHaveBeenCalled();
    expectNoPostHogNetwork();
  });

  it.each([
    "localhost",
    "127.0.0.1",
    "[::1]",
    "preview.workers.dev",
    "id-preview--app.lovable.app",
    "verdantgrowdiary.com.evil.test",
  ])("does nothing on %s even when consent is granted and a key is present", async (hostname) => {
    const loadSdk = vi.fn(async () => sdk);
    setLocation(hostname);
    syncPostHogWithConsent(
      "granted",
      { pathname: "/", search: "", hash: "" },
      { loadSdk, readEnv: prodEnv },
    );
    await flush();
    expect(loadSdk).not.toHaveBeenCalled();
    expect(sdk.init).not.toHaveBeenCalled();
    expectNoPostHogNetwork();
  });

  it("does nothing on a production host when the key is absent", async () => {
    const loadSdk = vi.fn(async () => sdk);
    setLocation("verdantgrowdiary.com");
    syncPostHogWithConsent(
      "granted",
      { pathname: "/", search: "", hash: "" },
      { loadSdk, readEnv: () => ({ key: "", host: "" }) },
    );
    syncPostHogWithConsent("granted", { pathname: "/", search: "", hash: "" });
    await flush();
    expect(loadSdk).not.toHaveBeenCalled();
    expect(sdk.init).not.toHaveBeenCalled();
    expectNoPostHogNetwork();
  });

  it("does not load on the grow-help toolkit route", async () => {
    const loadSdk = vi.fn(async () => sdk);
    setLocation("verdantgrowdiary.com", GROW_HELP_TOOLKIT_PATH);
    syncPostHogWithConsent(
      "granted",
      { pathname: GROW_HELP_TOOLKIT_PATH, search: "", hash: "" },
      { loadSdk, readEnv: prodEnv },
    );
    await flush();
    expect(loadSdk).not.toHaveBeenCalled();
  });

  it("does not load on a beta landing page, in any spelling the router serves (#2714)", async () => {
    const loadSdk = vi.fn(async () => sdk);
    const betaPaths = [
      "/creator-beta",
      "/Creator-Beta/",
      "//creator-beta",
      "/breeder-beta",
      "/Breeder-Beta/",
    ];
    for (const pathname of betaPaths) {
      setLocation("verdantgrowdiary.com", pathname);
      syncPostHogWithConsent(
        "granted",
        { pathname, search: "", hash: "" },
        { loadSdk, readEnv: prodEnv },
      );
      await flush();
    }
    expect(loadSdk).not.toHaveBeenCalled();
    expect(sdk.init).not.toHaveBeenCalled();
    expectNoPostHogNetwork();
  });

  it("stops a running client on the creator beta page and resumes after leaving (#2714)", async () => {
    const loadSdk = vi.fn(async () => sdk);
    setLocation("verdantgrowdiary.com", "/pricing");
    const pricing = { pathname: "/pricing", search: "", hash: "" };
    const beta = { pathname: "/creator-beta", search: "", hash: "" };
    syncPostHogWithConsent("granted", pricing, { loadSdk, readEnv: prodEnv });
    await vi.waitFor(() => expect(sdk.init).toHaveBeenCalledTimes(1));
    expect(sdk.capture).toHaveBeenCalledTimes(1);

    sdk.capture.mockClear();
    syncPostHogWithConsent("granted", beta, { loadSdk, readEnv: prodEnv });
    expect(sdk.opt_out_capturing).toHaveBeenCalledTimes(1);
    expect(sdk.capture).not.toHaveBeenCalled();

    syncPostHogWithConsent("granted", pricing, { loadSdk, readEnv: prodEnv });
    expect(loadSdk).toHaveBeenCalledTimes(1);
    expect(sdk.opt_in_capturing).toHaveBeenCalledTimes(2);
    expect(sdk.capture).toHaveBeenCalledTimes(1);
    expect(sdk.capture).toHaveBeenCalledWith("$pageview", {
      $pathname: "/pricing",
      $current_url: "https://verdantgrowdiary.com/pricing",
    });
  });

  it("initializes once after consent and sends one sanitized pageview per route", async () => {
    const loadSdk = vi.fn(async () => sdk);
    setLocation("www.verdantgrowdiary.com");
    const home = { pathname: "/", search: "", hash: "" };
    syncPostHogWithConsent("granted", home, { loadSdk, readEnv: prodEnv });
    syncPostHogWithConsent("granted", home, { loadSdk, readEnv: prodEnv });
    await vi.waitFor(() => expect(sdk.init).toHaveBeenCalledTimes(1));
    expect(loadSdk).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledWith(
      FIXTURE_KEY,
      expect.objectContaining({
        api_host: "https://us.i.posthog.com",
        capture_pageview: false,
        autocapture: false,
        rageclick: true,
        mask_all_text: true,
        disable_session_recording: true,
        opt_out_persistence_by_default: true,
        session_recording: expect.objectContaining({
          maskAllInputs: true,
          recordHeaders: false,
          recordBody: false,
          maskTextSelector: "[data-ph-mask], .ph-mask",
        }),
      }),
    );
    expect(sdk.opt_in_capturing).toHaveBeenCalledTimes(1);
    expect(sdk.opt_in_capturing).toHaveBeenCalledWith({ captureEventName: false });
    expect(sdk.capture).toHaveBeenCalledTimes(1);
    expect(sdk.capture).toHaveBeenCalledWith("$pageview", {
      $pathname: "/",
      $current_url: "https://www.verdantgrowdiary.com/",
    });

    syncPostHogWithConsent("granted", home, { loadSdk, readEnv: prodEnv });
    expect(sdk.capture).toHaveBeenCalledTimes(1);

    const growPath = `/grows/${USER_ID}`;
    syncPostHogWithConsent(
      "granted",
      { pathname: growPath, search: "?email=a@b.com", hash: "#note" },
      { loadSdk, readEnv: prodEnv },
    );
    expect(sdk.capture).toHaveBeenCalledTimes(2);
    const pageview = sdk.capture.mock.calls[1]?.[1] as { $pathname: string; $current_url: string };
    expect(pageview).toEqual({
      $pathname: "/grows/:id",
      $current_url: "https://www.verdantgrowdiary.com/grows/:id",
    });
    expect(JSON.stringify(pageview)).not.toContain("email");
    expect(JSON.stringify(pageview)).not.toContain(USER_ID);
    expectNoPostHogNetwork();
  });

  it("opts out on withdrawal, including a later denied decision, and does not capture after", async () => {
    const loadSdk = vi.fn(async () => sdk);
    setLocation("verdantgrowdiary.com");
    syncPostHogWithConsent(
      "granted",
      { pathname: "/", search: "", hash: "" },
      { loadSdk, readEnv: prodEnv },
    );
    await vi.waitFor(() => expect(sdk.capture).toHaveBeenCalledTimes(1));
    sdk.capture.mockClear();

    const persistenceKey = `ph_${FIXTURE_KEY}_posthog`;
    setLocalStorageItemForTest(persistenceKey, JSON.stringify({ $device_id: "device-kept" }));
    setLocalStorageItemForTest(`${persistenceKey}__flags`, "{}");
    window.sessionStorage.setItem(persistenceKey, "{}");
    document.cookie = `${persistenceKey}=device-kept; path=/`;
    setLocalStorageItemForTest(`__ph_opt_in_out_${FIXTURE_KEY}`, "0");

    syncPostHogWithConsent(
      "denied",
      { pathname: "/app", search: "", hash: "" },
      { loadSdk, readEnv: prodEnv },
    );

    expect(sdk.stopSessionRecording.mock.invocationCallOrder[0]).toBeLessThan(
      sdk.reset.mock.invocationCallOrder[0],
    );
    expect(sdk.reset).toHaveBeenCalledWith(true);
    expect(sdk.reset.mock.invocationCallOrder[0]).toBeLessThan(
      sdk.opt_out_capturing.mock.invocationCallOrder[0],
    );
    expect(getLocalStorageItemForTest(persistenceKey)).toBeNull();
    expect(getLocalStorageItemForTest(`${persistenceKey}__flags`)).toBeNull();
    expect(window.sessionStorage.getItem(persistenceKey)).toBeNull();
    expect(document.cookie).not.toContain(persistenceKey);
    expect(getLocalStorageItemForTest(`__ph_opt_in_out_${FIXTURE_KEY}`)).toBe("0");

    window.dispatchEvent(
      new CustomEvent(PRICING_ANALYTICS_EVENT, { detail: { name: "signup", props: {} } }),
    );
    expect(sdk.capture).not.toHaveBeenCalled();
    expect(sdk.identify).not.toHaveBeenCalled();
  });

  it("expires the parent-domain identity cookie on withdrawal", async () => {
    const writes: string[] = [];
    const jar = new Map<string, string>();
    const persistenceKey = `ph_${FIXTURE_KEY}_posthog`;
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: () => [...jar.entries()].map(([name, value]) => `${name}=${value}`).join("; "),
      set: (raw: string) => {
        writes.push(raw);
        const pair = raw.split(";")[0] ?? "";
        const eq = pair.indexOf("=");
        const name = (eq === -1 ? pair : pair.slice(0, eq)).trim();
        if (!name) return;
        const expires = /expires=|Max-Age=0/i.test(raw);
        if (expires) jar.delete(name);
        else jar.set(name, pair.slice(eq + 1).trim());
      },
    });

    try {
      const loadSdk = vi.fn(async () => sdk);
      setLocation("www.verdantgrowdiary.com");
      syncPostHogWithConsent(
        "granted",
        { pathname: "/", search: "", hash: "" },
        { loadSdk, readEnv: prodEnv },
      );
      await vi.waitFor(() => expect(sdk.capture).toHaveBeenCalledTimes(1));
      document.cookie = `${persistenceKey}=device-kept; path=/`;

      syncPostHogWithConsent(
        "denied",
        { pathname: "/", search: "", hash: "" },
        { loadSdk, readEnv: prodEnv },
      );

      const hostOnly = `${persistenceKey}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; path=/`;
      expect(writes).toContain(hostOnly);
      expect(writes).toContain(`${hostOnly}; domain=.verdantgrowdiary.com`);
      expect(jar.has(persistenceKey)).toBe(false);
    } finally {
      delete (document as { cookie?: string }).cookie;
    }
  });

  it("does not initialize when consent is withdrawn before the SDK import resolves", async () => {
    let release: (value: typeof sdk) => void = () => {};
    const loadSdk = vi.fn(
      () =>
        new Promise<typeof sdk>((resolve) => {
          release = resolve;
        }),
    );
    setLocation("verdantgrowdiary.com");
    syncPostHogWithConsent(
      "granted",
      { pathname: "/", search: "", hash: "" },
      { loadSdk, readEnv: prodEnv },
    );
    expect(loadSdk).toHaveBeenCalledTimes(1);
    syncPostHogWithConsent(
      "denied",
      { pathname: "/", search: "", hash: "" },
      { loadSdk, readEnv: prodEnv },
    );
    release(sdk);
    await flush();
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.capture).not.toHaveBeenCalled();
    expectNoPostHogNetwork();
  });

  it("forwards only the allowed product events after init", async () => {
    setLocation("verdantgrowdiary.com");
    syncPostHogWithConsent(
      "granted",
      { pathname: "/", search: "", hash: "" },
      { loadSdk: async () => sdk, readEnv: prodEnv, subscribeIdentity: () => () => {} },
    );
    await vi.waitFor(() => expect(sdk.init).toHaveBeenCalled());
    sdk.capture.mockClear();

    window.dispatchEvent(
      new CustomEvent(PRICING_ANALYTICS_EVENT, {
        detail: { name: "signup", props: { method: "email" } },
      }),
    );
    window.dispatchEvent(
      new CustomEvent(PRICING_ANALYTICS_EVENT, {
        detail: { name: "paywall_viewed", props: { surface: "pricing", plan: "craft" } },
      }),
    );
    window.dispatchEvent(
      new CustomEvent(PRICING_ANALYTICS_EVENT, {
        detail: {
          name: "csv_import_completed",
          props: { rows: 4, vendor: "ac_infinity", csv_row: "secret,1,2" },
        },
      }),
    );
    expect(sdk.capture.mock.calls).toEqual([
      ["user_signed_up", {}],
      ["log_created", { source: "csv_import" }],
      ["sensor_csv_imported", { row_count: 4 }],
    ]);
    expect(JSON.stringify(sdk.capture.mock.calls)).not.toContain("secret");
    expect(JSON.stringify(sdk.capture.mock.calls)).not.toContain("ac_infinity");
    expect(JSON.stringify(sdk.capture.mock.calls)).not.toContain("@");
  });

  describe("signup fired while the SDK is still loading (Google OAuth return)", () => {
    function deferredSdk() {
      let release: (value: typeof sdk) => void = () => {};
      const loadSdk = vi.fn(
        () =>
          new Promise<typeof sdk>((resolve) => {
            release = resolve;
          }),
      );
      return { loadSdk, release: () => release(sdk) };
    }

    function dispatchFunnel(name: string, props: Record<string, unknown> = {}) {
      window.dispatchEvent(new CustomEvent(PRICING_ANALYTICS_EVENT, { detail: { name, props } }));
    }

    function productCaptures() {
      return sdk.capture.mock.calls.filter(([event]) => !String(event).startsWith("$"));
    }

    it("sends a signup dispatched after the grant but before the SDK resolved, once", async () => {
      const { loadSdk, release } = deferredSdk();
      setLocation("verdantgrowdiary.com");
      syncPostHogWithConsent(
        "granted",
        { pathname: "/onboarding", search: "", hash: "" },
        { loadSdk, readEnv: prodEnv, subscribeIdentity: () => () => {} },
      );
      dispatchFunnel("signup", { method: "google" });
      dispatchFunnel("signup", { method: "google" });
      expect(sdk.capture).not.toHaveBeenCalled();
      release();
      await vi.waitFor(() => expect(sdk.init).toHaveBeenCalledTimes(1));
      expect(productCaptures()).toEqual([["user_signed_up", {}]]);
      expect(sdk.opt_in_capturing.mock.invocationCallOrder[0]).toBeLessThan(
        sdk.capture.mock.invocationCallOrder[0],
      );
    });

    it("holds only the signup, not other product events, during the load", async () => {
      const { loadSdk, release } = deferredSdk();
      setLocation("verdantgrowdiary.com");
      syncPostHogWithConsent(
        "granted",
        { pathname: "/", search: "", hash: "" },
        { loadSdk, readEnv: prodEnv, subscribeIdentity: () => () => {} },
      );
      dispatchFunnel("plant_created");
      dispatchFunnel("quick_log_saved");
      release();
      await vi.waitFor(() => expect(sdk.init).toHaveBeenCalledTimes(1));
      expect(productCaptures()).toEqual([]);
    });

    it("drops a held signup when consent is withdrawn before the SDK resolves", async () => {
      const { loadSdk, release } = deferredSdk();
      setLocation("verdantgrowdiary.com");
      syncPostHogWithConsent(
        "granted",
        { pathname: "/", search: "", hash: "" },
        { loadSdk, readEnv: prodEnv, subscribeIdentity: () => () => {} },
      );
      dispatchFunnel("signup", { method: "google" });
      syncPostHogWithConsent(
        "denied",
        { pathname: "/", search: "", hash: "" },
        { loadSdk, readEnv: prodEnv },
      );
      release();
      await flush();
      expect(sdk.init).not.toHaveBeenCalled();
      expect(sdk.capture).not.toHaveBeenCalled();

      syncPostHogWithConsent(
        "granted",
        { pathname: "/", search: "", hash: "" },
        { loadSdk: async () => sdk, readEnv: prodEnv, subscribeIdentity: () => () => {} },
      );
      await vi.waitFor(() => expect(sdk.init).toHaveBeenCalledTimes(1));
      expect(productCaptures()).toEqual([]);
    });

    it("never holds a signup dispatched before consent was granted", async () => {
      setLocation("verdantgrowdiary.com");
      syncPostHogWithConsent(
        "unset",
        { pathname: "/", search: "", hash: "" },
        { loadSdk: async () => sdk, readEnv: prodEnv },
      );
      dispatchFunnel("signup", { method: "google" });
      syncPostHogWithConsent(
        "granted",
        { pathname: "/", search: "", hash: "" },
        { loadSdk: async () => sdk, readEnv: prodEnv, subscribeIdentity: () => () => {} },
      );
      await vi.waitFor(() => expect(sdk.init).toHaveBeenCalledTimes(1));
      expect(productCaptures()).toEqual([]);
    });

    it("drops a held signup when the SDK import fails", async () => {
      setLocation("verdantgrowdiary.com");
      syncPostHogWithConsent(
        "granted",
        { pathname: "/", search: "", hash: "" },
        {
          loadSdk: () => Promise.reject(new Error("blocked")),
          readEnv: prodEnv,
          subscribeIdentity: () => () => {},
        },
      );
      dispatchFunnel("signup", { method: "google" });
      await flush();
      await flush();
      syncPostHogWithConsent(
        "granted",
        { pathname: "/", search: "", hash: "" },
        { loadSdk: async () => sdk, readEnv: prodEnv, subscribeIdentity: () => () => {} },
      );
      await vi.waitFor(() => expect(sdk.init).toHaveBeenCalledTimes(1));
      expect(productCaptures()).toEqual([]);
    });
  });

  it("identifies the account id only and resets on sign-out without opting out", async () => {
    let listener: (event: string, identity: PostHogIdentity | null) => void = () => {};
    setLocation("verdantgrowdiary.com");
    syncPostHogWithConsent(
      "granted",
      { pathname: "/", search: "", hash: "" },
      {
        loadSdk: async () => sdk,
        readEnv: prodEnv,
        subscribeIdentity: (onChange) => {
          listener = onChange;
          onChange("INITIAL_SESSION", {
            id: USER_ID,
            email: "Ada+VerdantQA@example.com",
            created_at: "2026-04-02T15:04:00.000Z",
          });
          return () => {};
        },
      },
    );
    await vi.waitFor(() => expect(sdk.identify).toHaveBeenCalledTimes(1));
    expect(sdk.identify).toHaveBeenCalledWith(USER_ID, {
      signup_date: "2026-04-02",
      qa_synth: true,
    });
    expect(JSON.stringify(sdk.identify.mock.calls)).not.toContain("@");
    expect(JSON.stringify(sdk.identify.mock.calls)).not.toContain("Ada");

    sdk.identify.mockClear();
    listener("INITIAL_SESSION", {
      id: "ada@example.com",
      email: "ada@example.com",
      created_at: "2026-04-02T00:00:00.000Z",
    });
    expect(sdk.identify).not.toHaveBeenCalled();

    listener("SIGNED_OUT", null);
    expect(sdk.reset).toHaveBeenCalledTimes(1);
    expect(sdk.opt_out_capturing).not.toHaveBeenCalled();
  });

  it("reads the signed-in account from Supabase only after init and still omits the email", async () => {
    getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: USER_ID,
            email: "grower@example.com",
            created_at: "2026-04-02T00:00:00.000Z",
          },
        },
      },
    });
    setLocation("verdantgrowdiary.com");
    syncPostHogWithConsent("unset", { pathname: "/", search: "", hash: "" });
    expect(getSession).not.toHaveBeenCalled();

    syncPostHogWithConsent(
      "granted",
      { pathname: "/", search: "", hash: "" },
      { loadSdk: async () => sdk, readEnv: prodEnv },
    );
    await vi.waitFor(() => expect(sdk.identify).toHaveBeenCalledTimes(1));
    expect(getSession).toHaveBeenCalledTimes(1);
    expect(sdk.identify).toHaveBeenCalledWith(USER_ID, { signup_date: "2026-04-02" });
    expect(JSON.stringify(sdk.identify.mock.calls)).not.toContain("grower");
    expect(JSON.stringify(sdk.identify.mock.calls)).not.toContain("@");
  });

  it("opts back in on a later grant without loading the SDK a second time", async () => {
    const loadSdk = vi.fn(async () => sdk);
    setLocation("verdantgrowdiary.com");
    const home = { pathname: "/", search: "", hash: "" };
    syncPostHogWithConsent("granted", home, { loadSdk, readEnv: prodEnv });
    await vi.waitFor(() => expect(sdk.init).toHaveBeenCalledTimes(1));
    syncPostHogWithConsent("denied", home, { loadSdk, readEnv: prodEnv });
    sdk.capture.mockClear();
    syncPostHogWithConsent("granted", home, { loadSdk, readEnv: prodEnv });
    expect(loadSdk).toHaveBeenCalledTimes(1);
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.opt_in_capturing).toHaveBeenCalledTimes(2);
    expect(sdk.opt_in_capturing).toHaveBeenCalledWith({ captureEventName: false });
    expect(sdk.capture).toHaveBeenCalledTimes(1);
    expect(sdk.capture).toHaveBeenCalledWith("$pageview", expect.any(Object));
  });

  it("opts in after init when a new session grants consent after a persisted opt-out", async () => {
    let optedOut = false;
    const captures: string[] = [];
    const sessionSdk = {
      init: vi.fn(),
      capture: vi.fn((event: string) => {
        if (!optedOut) captures.push(event);
      }),
      identify: vi.fn(),
      opt_in_capturing: vi.fn(() => {
        optedOut = false;
      }),
      opt_out_capturing: vi.fn(() => {
        optedOut = true;
      }),
      has_opted_out_capturing: vi.fn(() => optedOut),
      stopSessionRecording: vi.fn(),
      reset: vi.fn(),
    };
    const loadSdk = vi.fn(async () => sessionSdk);
    setLocation("verdantgrowdiary.com");
    const home = { pathname: "/", search: "", hash: "" };

    syncPostHogWithConsent("granted", home, { loadSdk, readEnv: prodEnv });
    await vi.waitFor(() => expect(sessionSdk.init).toHaveBeenCalledTimes(1));
    expect(captures).toContain("$pageview");

    syncPostHogWithConsent("denied", home, { loadSdk, readEnv: prodEnv });
    expect(optedOut).toBe(true);
    expect(sessionSdk.reset).toHaveBeenCalledWith(true);

    __resetPostHogClientForTests();
    captures.length = 0;
    syncPostHogWithConsent("granted", home, { loadSdk, readEnv: prodEnv });
    await vi.waitFor(() => expect(sessionSdk.init).toHaveBeenCalledTimes(2));
    expect(sessionSdk.opt_in_capturing.mock.invocationCallOrder.at(-1)).toBeGreaterThan(
      sessionSdk.init.mock.invocationCallOrder.at(-1) ?? 0,
    );
    expect(optedOut).toBe(false);
    expect(captures).toContain("$pageview");
    expect(loadSdk).toHaveBeenCalledTimes(2);
  });
});
