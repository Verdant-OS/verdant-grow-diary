import type { BrowserContext } from "@playwright/test";

/**
 * These specs serve local pages under the real collection hostname. Block
 * the Vite SDK request before it can queue page-leave beacons that outlive
 * Playwright's network routes. The request itself stays visible to the
 * consent checks. Cover direct collector calls and every tab as well.
 */
export async function blockPostHogRequests(context: Pick<BrowserContext, "route">): Promise<void> {
  const host = process.env.VITE_POSTHOG_HOST?.trim();
  const custom = host && URL.canParse(host) ? new URL(host) : null;
  const customOrigin = custom?.protocol === "https:" ? custom.origin : null;
  await context.route(
    (url) =>
      url.pathname.endsWith("/posthog-js.js") ||
      /(?:^|\.)posthog\.com\.?$/i.test(url.hostname) ||
      url.origin === customOrigin,
    (route) => route.abort("blockedbyclient"),
  );
}
