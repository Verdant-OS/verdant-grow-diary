import { test, expect } from "@playwright/test";

/**
 * #3157: Cloudflare Web Analytics' automatic setup injects its beacon into HTML
 * at the edge, and in SPA mode the beacon reports client navigations. The beta
 * pages send Cache-Control: no-transform, so a direct load of them is clean
 * (#3035). This spec models that edge: an init script adds the beacon tag to
 * every other document, and a stand-in beacon reports the page URL on load, on
 * each History API change and on pagehide. The stand-in is an inference from
 * Cloudflare's SPA mode, not the vendor script. A rewritten document response
 * is not used: Chromium then blocks the dev server's module requests.
 */
const BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";
const RUM_URL = "https://cloudflareinsights.com/cdn-cgi/rum";
const EDGE_INJECTION = `(() => {
  if (/^\\/(creator|breeder)-beta\\/?$/i.test(location.pathname)) return;
  document.addEventListener("DOMContentLoaded", () => {
    const tag = document.createElement("script");
    tag.defer = true;
    tag.src = ${JSON.stringify(BEACON_SRC)};
    tag.setAttribute("data-cf-beacon", '{"token":"e2e","spa":2}');
    document.body.append(tag);
  });
})();`;
const STAND_IN_BEACON = `(() => {
  const report = () =>
    navigator.sendBeacon(${JSON.stringify(RUM_URL)}, JSON.stringify({ location: location.href }));
  for (const method of ["pushState", "replaceState"]) {
    const original = history[method].bind(history);
    history[method] = (...args) => {
      original(...args);
      report();
    };
  }
  addEventListener("popstate", report);
  addEventListener("pagehide", report);
  report();
})();`;
const NO_ANALYTICS_PATH = /^\/(creator|breeder)-beta\/?$/i;
const OTHER_ANALYTICS =
  /^https:\/\/([^/]+\.)?(googletagmanager\.com|google-analytics\.com|ahrefs\.com|posthog\.com)\//;

const ENTRY_LINKS = [
  { from: "/", link: "Creator and breeder beta" },
  { from: "/how-ai-doctor-works", link: "Read the Creator & Breeder Beta walkthrough" },
] as const;

test.describe("Cloudflare beacon after the in-app link to /creator-beta", () => {
  for (const { from, link } of ENTRY_LINKS) {
    test(`the beacon on ${from} reports nothing from /creator-beta`, async ({ page }) => {
      const reportedPaths: string[] = [];

      await page.route(OTHER_ANALYTICS, (route) => route.abort());
      await page.route(/supabase\.co/, (route) => route.abort());
      await page.route(`${BEACON_SRC}*`, (route) =>
        route.fulfill({ contentType: "application/javascript", body: STAND_IN_BEACON }),
      );
      await page.route(`${RUM_URL}*`, (route) => route.fulfill({ status: 204 }));
      await page.addInitScript(EDGE_INJECTION);
      page.on("request", (request) => {
        if (!request.url().startsWith(RUM_URL)) return;
        const { location } = JSON.parse(request.postData() ?? "{}") as { location?: string };
        if (location) reportedPaths.push(new URL(location).pathname);
      });

      await page.goto(from, { waitUntil: "load" });
      // The banner renders only after hydration, so the click below is a client navigation.
      await expect(page.getByTestId("analytics-consent-banner")).toBeVisible();
      await expect.poll(() => reportedPaths.includes(from)).toBe(true);

      await page.getByRole("link", { name: link }).click();
      await expect(page).toHaveURL(/\/creator-beta$/);
      await page.waitForLoadState("load");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      expect(await page.locator("script[data-cf-beacon]").count()).toBe(0);
      expect(reportedPaths.filter((path) => NO_ANALYTICS_PATH.test(path))).toEqual([]);
    });
  }
});
