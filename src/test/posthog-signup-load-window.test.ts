/**
 * A first Google signup emits the funnel `signup` as soon as the OAuth return
 * restores the session, which is before the lazily imported posthog-js has
 * attached its listener. These cases pin that the client holds that one event
 * after a granted decision and sends it once, and that nothing is held before
 * consent, after a withdrawal, or after a failed SDK import (#3138).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PRICING_ANALYTICS_EVENT } from "@/lib/pricingAnalytics";
import { holdsDuringPostHogLoad } from "@/lib/posthogAnalyticsRules";
import { __resetPostHogClientForTests, syncPostHogWithConsent } from "@/lib/posthogClient";

const FIXTURE_KEY = "phc_test_fixture_not_a_real_key";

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

describe("PostHog signup held while the SDK loads (#3138)", () => {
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
});

describe("events held while posthog-js loads (#3138)", () => {
  it("holds only the signup event", () => {
    expect(holdsDuringPostHogLoad({ name: "user_signed_up", properties: {} })).toBe(true);
    for (const name of [
      "grow_created",
      "tent_created",
      "plant_created",
      "log_created",
      "sensor_csv_imported",
    ] as const) {
      expect(holdsDuringPostHogLoad({ name, properties: {} })).toBe(false);
    }
  });
});
