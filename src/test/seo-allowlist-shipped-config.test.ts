/**
 * Runs the shipped SEO allowlist against the route manifest and the sitemap in the
 * required PR suite. The SEO Monitoring workflow also compares it with the sitemap, but
 * only after a merge, so a page retired without updating the allowlist stayed red there
 * from late October 2026 (#2725).
 *
 * Every date here is fixed. The expiry guard belongs to the monitoring workflow; this
 * suite must not start failing on a calendar day.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getRoutesByAccess } from "@/lib/appRouteManifest";
import {
  findExpiredEntries,
  isExpectedNoindex,
  loadAllowlist,
  simulateAllowlistForUrls,
} from "../../scripts/seo/seoAllowlist.mjs";

const ORIGIN = "https://verdantgrowdiary.com";
/** Crawl-control assets: critical, but never sitemap entries or routes. */
const CRAWL_ASSETS = [`${ORIGIN}/sitemap.xml`, `${ORIGIN}/robots.txt`];
/** First UTC day after the original 2026-12-31 expiry. */
const AFTER_ORIGINAL_EXPIRY = "2027-01-01T00:00:00.000Z";

const allowlist = loadAllowlist(resolve(process.cwd(), "config/seo-allowlist.json"));
const sitemap = readFileSync(resolve(process.cwd(), "public/sitemap.xml"), "utf8");
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const criticalPages = (allowlist.never_allowlist as string[]).filter(
  (url) => !CRAWL_ASSETS.includes(url),
);

describe("shipped SEO allowlist", () => {
  it("lists only sitemap pages as critical pages", () => {
    expect(criticalPages.length).toBeGreaterThan(0);
    expect(criticalPages.filter((url) => !sitemapUrls.includes(url))).toEqual([]);
  });

  it("never lists a redirected route as a critical page", () => {
    const redirected = getRoutesByAccess("redirect").map((route) => `${ORIGIN}${route.path}`);
    expect(redirected).toContain(`${ORIGIN}/welcome`);
    expect(criticalPages.filter((url) => redirected.includes(url))).toEqual([]);
  });

  it("does not excuse /welcome from indexing checks", () => {
    const [result] = simulateAllowlistForUrls(
      [`${ORIGIN}/welcome`],
      allowlist,
      AFTER_ORIGINAL_EXPIRY,
    );
    expect(result.classification).toBe("no_match");
  });

  it("still expects sign-in and app routes to be noindex after 2026-12-31", () => {
    const protectedPaths = [
      "/auth",
      "/reset-password",
      "/onboarding",
      "/settings",
      "/diagnostics",
      "/operator/example",
      "/internal/example",
      "/admin/leads",
    ];
    expect(findExpiredEntries(allowlist, AFTER_ORIGINAL_EXPIRY)).toEqual([]);
    expect(
      protectedPaths.filter(
        (path) => !isExpectedNoindex(`${ORIGIN}${path}`, allowlist, AFTER_ORIGINAL_EXPIRY),
      ),
    ).toEqual([]);
  });
});
