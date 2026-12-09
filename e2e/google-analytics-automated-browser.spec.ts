import { test, expect } from "@playwright/test";
import { grantAnalyticsConsent, waitForAnalyticsClientReady } from "./utils/analyticsConsent";
import { pointSpecAtGoogleAnalyticsCollectionHost } from "./utils/googleAnalyticsCollectionHost";
import { EXPECTED_MEASUREMENT_ID as MEASUREMENT_ID } from "./utils/analyticsMeasurementId";

/**
 * A browser driven by automation must not load GA4, even on the production
 * host with consent granted. Playwright's browser reports
 * `navigator.webdriver === true`, so this spec keeps that signal on
 * (reportAutomation) and grants consent before the first navigation.
 *
 * Outbound googletagmanager.com requests are aborted, so a regression here
 * still sends no real hit.
 */
pointSpecAtGoogleAnalyticsCollectionHost(5196, 5173, { reportAutomation: true });

const TAG_SELECTOR = `script[src*="googletagmanager.com/gtag/js"][src*="${MEASUREMENT_ID}"]`;

test.describe("GA4 automated-browser guard", () => {
  test.beforeAll(async ({ browser, baseURL }, testInfo) => {
    testInfo.setTimeout(120_000);
    const page = await browser.newPage({ baseURL });
    try {
      await waitForAnalyticsClientReady(page, "/");
    } finally {
      await page.close();
    }
  });

  test("no tag and no gtag in a browser that reports webdriver", async ({ page }) => {
    const gaRequests: string[] = [];
    page.on("request", (request) => {
      if (/googletagmanager\.com|google-analytics\.com/.test(request.url())) {
        gaRequests.push(request.url());
      }
    });
    await page.route("https://www.googletagmanager.com/**", (route) => route.abort());
    await grantAnalyticsConsent(page);

    await page.goto("/", { waitUntil: "domcontentloaded" });

    // This document really reports automation; the guard is what is under test.
    await expect(page.locator("body")).toBeVisible();
    expect(await page.evaluate(() => navigator.webdriver)).toBe(true);
    // Give the consent effect time to run, then assert it did nothing.
    await page.waitForLoadState("networkidle");

    expect(await page.locator(TAG_SELECTOR).count()).toBe(0);
    const state = await page.evaluate(() => {
      const w = window as unknown as { gtag?: unknown };
      return { hasGtag: typeof w.gtag === "function" };
    });
    expect(state.hasGtag).toBe(false);
    expect(gaRequests).toEqual([]);
  });
});
