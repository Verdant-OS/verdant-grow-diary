/**
 * Automated-browser detection for analytics collection.
 *
 * GA4 counted thousands of one-second "visitors" in November 2026 from a
 * data-center crawler that ran Chrome and accepted the consent banner. A
 * browser that says it is driven by automation is not a grower, so the GA
 * loader must not start for it, even after an explicit "granted".
 *
 * Two signals, both reported by the browser itself:
 * - `navigator.webdriver === true` (WebDriver spec; set by Playwright,
 *   Puppeteer, Selenium and Chrome's `--enable-automation`).
 * - A `HeadlessChrome` token in the user agent (Chrome's headless modes).
 *
 * A crawler that hides both is not caught. That is a known limit, not a bug.
 * Pure: no window access; the caller passes the navigator it has.
 */

export type AutomationSignals = {
  readonly webdriver?: unknown;
  readonly userAgent?: unknown;
};

const HEADLESS_CHROME_TOKEN = /\bHeadlessChrome\//;

/** True when the browser reports automation. Null, undefined and missing fields are false. */
export function isAutomatedBrowser(signals: AutomationSignals | null | undefined): boolean {
  if (!signals) return false;
  if (signals.webdriver === true) return true;
  const userAgent = signals.userAgent;
  return typeof userAgent === "string" && HEADLESS_CHROME_TOKEN.test(userAgent);
}
