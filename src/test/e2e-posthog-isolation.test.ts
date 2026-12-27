import type { BrowserContext, Page, Request, Route } from "@playwright/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { waitForAnalyticsClientReady } from "../../e2e/utils/analyticsConsent";
import { blockPostHogRequests } from "../../e2e/utils/blockPostHogRequests";

// Collect the real per-test hooks without starting a browser, proxy or dev server.
const hooks = vi.hoisted(() => ({ beforeEach: vi.fn() }));
vi.mock("@playwright/test", () => ({
  test: Object.assign(vi.fn(), {
    ...hooks,
    use: vi.fn(),
    beforeAll: vi.fn(),
    afterAll: vi.fn(),
    describe: Object.assign((_name: string, register: () => void) => register(), {
      configure: vi.fn(),
    }),
  }),
  expect: () => ({ toBeVisible: vi.fn() }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

async function captureRoute(host?: string) {
  vi.stubEnv("VITE_POSTHOG_HOST", host);
  const register = vi.fn<BrowserContext["route"]>();
  await blockPostHogRequests({ route: register });
  expect(register).toHaveBeenCalledTimes(1);
  const [matches, handle] = register.mock.calls[0];
  if (typeof matches !== "function") throw new Error("Expected a URL predicate");
  return { matches, handle };
}

describe("PostHog isolation in the analytics browser tests", () => {
  it.each([
    ["consent", () => import("../../e2e/analytics-consent-gate.spec")],
    ["config", () => import("../../e2e/google-analytics-config-uniqueness.spec")],
    ["tag", () => import("../../e2e/google-analytics-tag-smoke.spec")],
    ["runtime", () => import("../../e2e/google-analytics-gtag-config-runtime.spec")],
    ["override", () => import("../../e2e/google-analytics-connector-measurement-id-override.spec")],
    ["automation", () => import("../../e2e/google-analytics-automated-browser.spec")],
  ] as const)("installs the context guard before the %s tests navigate", async (name, loadSpec) => {
    await loadSpec();
    const context = { route: vi.fn(), addInitScript: vi.fn() };
    const page = { route: vi.fn(), addInitScript: vi.fn() };
    for (const [setup] of hooks.beforeEach.mock.calls) await setup({ context, page });

    expect(context.addInitScript).toHaveBeenCalledTimes(name === "automation" ? 0 : 1);
    expect(context.route).toHaveBeenCalledOnce();
    const [matches] = context.route.mock.calls[0];
    expect(matches(new URL("https://us.i.posthog.com/e/"))).toBe(true);
    expect(matches(new URL("http://localhost/node_modules/.vite/deps/posthog-js.js"))).toBe(true);
  });

  it("protects the separate warm-up context before its first navigation", async () => {
    const context = { route: vi.fn() };
    const page = {
      context: () => context,
      route: vi.fn(),
      goto: vi.fn(),
      getByTestId: vi.fn(),
    };
    await waitForAnalyticsClientReady(page as unknown as Page, "/");
    expect(context.route).toHaveBeenCalledBefore(page.goto);
    const [matches] = context.route.mock.calls[0];
    expect(matches(new URL("https://us.i.posthog.com/e/"))).toBe(true);
  });

  it.each([
    "http://verdantgrowdiary.com:5191/node_modules/.vite/deps/posthog-js.js?v=123",
    "http://verdantgrowdiary.com:5193/node_modules/.vite/deps/posthog-js.js?v=456",
    "https://us.i.posthog.com/e/",
    "https://eu.i.posthog.com/batch/",
    "https://us-assets.i.posthog.com/static/recorder.js",
    "https://posthog.com/flags",
    "https://us.i.posthog.com.:8443/i/v0/e/",
  ])("aborts %s in the browser context without forwarding it", async (url) => {
    const { matches, handle } = await captureRoute();
    expect(matches(new URL(url))).toBe(true);
    const abort = vi.fn();
    await handle({ abort } as unknown as Route, {} as Request);
    expect(abort).toHaveBeenCalledWith("blockedbyclient");
  });

  it("blocks a configured HTTPS collector by exact origin as well as the SDK hosts", async () => {
    const { matches } = await captureRoute(" https://events.example.test:8443/ ");
    expect(matches(new URL("https://events.example.test:8443/e/"))).toBe(true);
    expect(matches(new URL("https://events.example.test/e/"))).toBe(false);
    expect(matches(new URL("https://us.i.posthog.com/e/"))).toBe(true);
  });

  it.each([
    "http://verdantgrowdiary.com:5191/node_modules/.vite/deps/other.js",
    "http://verdantgrowdiary.com:5191/src/lib/posthogClient.ts",
    "http://verdantgrowdiary.com:5193/pricing?next=posthog.com",
    "https://www.googletagmanager.com/gtag/js",
    "https://posthog.com.example.test/",
    "https://notposthog.com/",
  ])("leaves %s to the existing handlers", async (url) => {
    const { matches } = await captureRoute("invalid URL");
    expect(matches(new URL(url))).toBe(false);
  });
});
