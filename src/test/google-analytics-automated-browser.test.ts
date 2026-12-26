/**
 * GA4 must not load in a browser that reports automation, even on the
 * production host with consent granted. November 2026's GA4 spike was a
 * data-center crawler running Chrome that accepted the banner.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { GOOGLE_ANALYTICS_MEASUREMENT_ID } from "@/constants/analytics";
import { isAutomatedBrowser } from "@/lib/automatedBrowserRules";
import {
  __resetGoogleAnalyticsLoaderForTests,
  isGoogleAnalyticsLoaded,
  loadGoogleAnalytics,
} from "@/lib/googleAnalyticsLoader";

const OPT_OUT_KEY = `ga-disable-${GOOGLE_ANALYTICS_MEASUREMENT_ID}`;
const TAG_SELECTOR = `script[src="https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_MEASUREMENT_ID}"]`;

const DESKTOP_CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const HEADLESS_CHROME_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36";

type GtagWindow = Window & {
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
};

describe("isAutomatedBrowser", () => {
  it("is true when webdriver is exactly true", () => {
    expect(isAutomatedBrowser({ webdriver: true, userAgent: DESKTOP_CHROME_UA })).toBe(true);
  });

  it("is true for a HeadlessChrome user agent", () => {
    expect(isAutomatedBrowser({ webdriver: false, userAgent: HEADLESS_CHROME_UA })).toBe(true);
  });

  it("is false for an ordinary desktop Chrome", () => {
    expect(isAutomatedBrowser({ webdriver: false, userAgent: DESKTOP_CHROME_UA })).toBe(false);
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["an empty object", {}],
    ["a truthy non-boolean webdriver", { webdriver: "true" }],
    ["a non-string user agent", { userAgent: 42 }],
    ["a lowercase headless token", { userAgent: "Mozilla/5.0 headlesschrome/131.0" }],
  ])("is false for %s", (_label, signals) => {
    expect(isAutomatedBrowser(signals as Parameters<typeof isAutomatedBrowser>[0])).toBe(false);
  });

  it("gives the same answer on repeat calls", () => {
    const signals = { webdriver: false, userAgent: HEADLESS_CHROME_UA };
    expect(isAutomatedBrowser(signals)).toBe(isAutomatedBrowser(signals));
  });
});

describe("loadGoogleAnalytics in an automated browser", () => {
  const originalLocation = window.location;

  function installProductionHost(): void {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hostname: "verdantgrowdiary.com",
        host: "verdantgrowdiary.com",
        origin: "https://verdantgrowdiary.com",
        href: "https://verdantgrowdiary.com/",
        protocol: "https:",
        pathname: "/",
        search: "",
        hash: "",
      },
    });
  }

  // Own-property getters shadow jsdom's Navigator prototype; afterEach deletes them.
  function stubNavigator(webdriver: boolean, userAgent: string): void {
    Object.defineProperty(window.navigator, "webdriver", {
      configurable: true,
      get: () => webdriver,
    });
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      get: () => userAgent,
    });
  }

  beforeEach(() => {
    __resetGoogleAnalyticsLoaderForTests();
    document.head.innerHTML = "";
    const w = window as GtagWindow;
    delete w.gtag;
    delete w.dataLayer;
    delete (window as unknown as Record<string, unknown>)[OPT_OUT_KEY];
    installProductionHost();
  });

  afterEach(() => {
    delete (window.navigator as unknown as Record<string, unknown>).webdriver;
    delete (window.navigator as unknown as Record<string, unknown>).userAgent;
    Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
    __resetGoogleAnalyticsLoaderForTests();
  });

  it("does not inject the tag or a gtag stub when webdriver is true", () => {
    stubNavigator(true, DESKTOP_CHROME_UA);

    loadGoogleAnalytics();

    expect(document.querySelector(TAG_SELECTOR)).toBeNull();
    expect(typeof (window as GtagWindow).gtag).toBe("undefined");
    expect((window as GtagWindow).dataLayer).toBeUndefined();
    expect(isGoogleAnalyticsLoaded()).toBe(false);
    expect((window as unknown as Record<string, unknown>)[OPT_OUT_KEY]).toBe(true);
  });

  it("does not inject the tag for a HeadlessChrome user agent", () => {
    stubNavigator(false, HEADLESS_CHROME_UA);

    loadGoogleAnalytics();

    expect(document.querySelector(TAG_SELECTOR)).toBeNull();
    expect(typeof (window as GtagWindow).gtag).toBe("undefined");
    expect(isGoogleAnalyticsLoaded()).toBe(false);
  });

  it("still loads once for an ordinary browser on the production host", () => {
    stubNavigator(false, DESKTOP_CHROME_UA);

    loadGoogleAnalytics();
    loadGoogleAnalytics();

    expect(document.querySelectorAll(TAG_SELECTOR)).toHaveLength(1);
    expect(typeof (window as GtagWindow).gtag).toBe("function");
    expect(isGoogleAnalyticsLoaded()).toBe(true);
  });
});
