import { isNoAnalyticsPublicPath } from "@/lib/posthogAnalyticsRules";

const CLOUDFLARE_BEACON_HOST = "static.cloudflareinsights.com";

/**
 * Cloudflare Web Analytics' automatic setup injects its beacon into HTML at
 * the edge, so the app never loads it. The no-analytics pages ask Cloudflare
 * not to inject it (#3035), but a client navigation keeps the document, and
 * the beacon, of the page the visitor came from (#3157).
 */
function isCloudflareBeaconPresent(): boolean {
  if (typeof document === "undefined") return false;
  return Array.from(document.querySelectorAll<HTMLScriptElement>("script[data-cf-beacon]")).some(
    (script) => {
      try {
        return new URL(script.src).hostname === CLOUDFLARE_BEACON_HOST;
      } catch {
        return false;
      }
    },
  );
}

/** Pathname of the URL this document loaded from, before any client navigation. */
function documentLoadPathname(): string | null {
  if (typeof performance === "undefined" || typeof performance.getEntriesByType !== "function") {
    return null;
  }
  const [entry] = performance.getEntriesByType("navigation");
  if (!entry) return null;
  try {
    return new URL(entry.name).pathname;
  } catch {
    return null;
  }
}

/**
 * True when a reload would remove a Cloudflare beacon from a no-analytics page.
 * A document that loaded on a no-analytics page already had its chance at a
 * clean response, so it is not reloaded again. An unknown load URL is not
 * reloaded either, so the check cannot loop.
 */
export function cloudflareBeaconCameFromAnotherPage(pathname: string): boolean {
  if (!isNoAnalyticsPublicPath(pathname) || !isCloudflareBeaconPresent()) return false;
  const loadPathname = documentLoadPathname();
  return loadPathname !== null && !isNoAnalyticsPublicPath(loadPathname);
}
