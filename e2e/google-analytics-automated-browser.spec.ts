import { test, expect, type Page } from "@playwright/test";
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  waitForAnalyticsClientReady,
} from "./utils/analyticsConsent";
import {
  PRESENT_AS_INTERACTIVE_BROWSER_SCRIPT,
  pointSpecAtGoogleAnalyticsCollectionHost,
} from "./utils/googleAnalyticsCollectionHost";
import { EXPECTED_MEASUREMENT_ID as MEASUREMENT_ID } from "./utils/analyticsMeasurementId";

/**
 * A browser driven by automation must not load GA4, even on the production
 * host after the visitor clicks Accept. Playwright's browser reports
 * `navigator.webdriver === true`, so this spec keeps that signal on
 * (reportAutomation). The control case reports webdriver false in the same
 * flow and must load the tag, so the negative case cannot pass vacuously.
 *
 * Outbound googletagmanager.com requests are aborted, so a regression here
 * still sends no real hit.
 */
pointSpecAtGoogleAnalyticsCollectionHost(5196, 5173, { reportAutomation: true });

const TAG_SELECTOR = `script[src*="googletagmanager.com/gtag/js"][src*="${MEASUREMENT_ID}"]`;

/** Click Accept in this document and prove the client applied "granted". */
async function acceptAnalytics(page: Page): Promise<void> {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  // The banner is a client effect: visible means the app hydrated with no decision.
  await expect(page.getByTestId("analytics-consent-banner")).toBeVisible();
  await page.getByTestId("analytics-consent-accept").click();
  await expect(page.getByTestId("analytics-consent-banner")).toHaveCount(0);
  const stored = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    ANALYTICS_CONSENT_STORAGE_KEY,
  );
  expect(stored).toBe("granted");
}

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

  test.beforeEach(async ({ page }) => {
    await page.route("https://www.googletagmanager.com/**", (route) => route.abort());
  });

  test("no tag and no gtag after Accept in a browser that reports webdriver", async ({ page }) => {
    const gaRequests: string[] = [];
    page.on("request", (request) => {
      if (/googletagmanager\.com|google-analytics\.com/.test(request.url())) {
        gaRequests.push(request.url());
      }
    });

    await acceptAnalytics(page);
    // This document really reports automation; the guard is what is under test.
    expect(await page.evaluate(() => navigator.webdriver)).toBe(true);

    expect(await page.locator(TAG_SELECTOR).count()).toBe(0);
    expect(await page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe(
      "undefined",
    );
    expect(gaRequests).toEqual([]);
  });

  test("control: the same Accept loads the tag once when webdriver is false", async ({ page }) => {
    await page.addInitScript({ content: PRESENT_AS_INTERACTIVE_BROWSER_SCRIPT });

    await acceptAnalytics(page);
    expect(await page.evaluate(() => navigator.webdriver)).toBe(false);

    await expect(page.locator(TAG_SELECTOR)).toHaveCount(1);
    expect(await page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe(
      "function",
    );
  });
});
