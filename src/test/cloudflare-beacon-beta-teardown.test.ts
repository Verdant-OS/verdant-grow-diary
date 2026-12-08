// @vitest-environment jsdom
/**
 * #3157: Cloudflare injects its Web Analytics beacon into HTML at the edge. A
 * client navigation from a page that has it onto a "No analytics." beta page
 * keeps it running, so the root route's teardown asks for a reload. The beta
 * pages' own HTML is sent with no-transform (#3035), so the reload is clean.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { __resetAhrefsAnalyticsLoaderForTests } from "@/lib/ahrefsAnalyticsLoader";
import { __resetAnalyticsConsentForTests } from "@/lib/analyticsConsent";
import { tearDownAnalyticsForExcludedRoute } from "@/lib/analyticsConsentRuntime";
import { __resetGoogleAnalyticsLoaderForTests } from "@/lib/googleAnalyticsLoader";
import { GROW_HELP_TOOLKIT_PATH } from "@/lib/growHelpToolkitState";

const BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js/v1";

function at(pathname: string) {
  return { pathname, search: "", hash: "" };
}

function addScript(src: string, cfBeacon: boolean) {
  const script = document.createElement("script");
  script.src = src;
  if (cfBeacon) script.setAttribute("data-cf-beacon", '{"token":"t","spa":2}');
  document.body.appendChild(script);
}

function documentLoadedFrom(url: string | null) {
  const entries = url === null ? [] : [{ name: url } as PerformanceEntry];
  Object.defineProperty(performance, "getEntriesByType", {
    configurable: true,
    value: (type: string) => (type === "navigation" ? entries : []),
  });
}

describe("Cloudflare beacon teardown on the no-analytics beta pages", () => {
  const originalGetEntriesByType = performance.getEntriesByType;

  beforeEach(() => {
    __resetAnalyticsConsentForTests();
    __resetAhrefsAnalyticsLoaderForTests();
    __resetGoogleAnalyticsLoaderForTests();
  });

  afterEach(() => {
    document.head.innerHTML = "";
    document.body.innerHTML = "";
    Object.defineProperty(performance, "getEntriesByType", {
      configurable: true,
      value: originalGetEntriesByType,
    });
  });

  it("reloads when the beacon came with a document loaded on another page", () => {
    addScript(BEACON_SRC, true);

    for (const loadUrl of [
      "https://verdantgrowdiary.com/",
      "https://verdantgrowdiary.com/pricing",
    ]) {
      documentLoadedFrom(loadUrl);
      expect(tearDownAnalyticsForExcludedRoute("denied", at("/creator-beta")), loadUrl).toBe(true);
      expect(tearDownAnalyticsForExcludedRoute("granted", at("/Breeder-Beta/")), loadUrl).toBe(
        true,
      );
    }
  });

  it("does not reload a document that loaded on a beta page, so it cannot loop", () => {
    addScript(BEACON_SRC, true);
    documentLoadedFrom("https://verdantgrowdiary.com/creator-beta");

    expect(tearDownAnalyticsForExcludedRoute("granted", at("/creator-beta"))).toBe(false);
    expect(tearDownAnalyticsForExcludedRoute("granted", at("/breeder-beta"))).toBe(false);
  });

  it("does not reload when the document's load URL is unknown", () => {
    addScript(BEACON_SRC, true);
    documentLoadedFrom(null);

    expect(tearDownAnalyticsForExcludedRoute("granted", at("/creator-beta"))).toBe(false);
  });

  it("matches only Cloudflare's beacon tag", () => {
    documentLoadedFrom("https://verdantgrowdiary.com/");
    expect(tearDownAnalyticsForExcludedRoute("granted", at("/creator-beta"))).toBe(false);

    addScript(BEACON_SRC, false);
    addScript("https://example.invalid/beacon.min.js", true);
    expect(tearDownAnalyticsForExcludedRoute("granted", at("/creator-beta"))).toBe(false);
  });

  it("leaves other pages, including the toolkit route, without a reload", () => {
    addScript(BEACON_SRC, true);
    documentLoadedFrom("https://verdantgrowdiary.com/");

    expect(tearDownAnalyticsForExcludedRoute("granted", at(GROW_HELP_TOOLKIT_PATH))).toBe(false);
    expect(tearDownAnalyticsForExcludedRoute("granted", at("/pricing"))).toBe(false);
  });
});
