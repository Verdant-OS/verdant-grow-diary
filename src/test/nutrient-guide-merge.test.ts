/**
 * nutrient-guide-merge.test.ts
 *
 * The five brand nutrient guides (Cronk, Athena, Jack's, House & Garden, Canna) shared about
 * 90% of their text. Search Console listed the Cronk guide as crawled but not indexed
 * (2026-12-13); the other four were not checked. They merged into
 * /guides/nutrient-chart-grow-diary. These checks keep the old addresses working and stop
 * near-identical guides from coming back.
 */
import { describe, expect, it } from "vitest";
import { VERDANT_SEO_GUIDES, findGuideBySlug } from "@/constants/verdantSeoContent";
import { hostHeadersForPathname, resolveHostRouting } from "@/lib/cloudflareHostRoutingRules";

const MERGED_SLUG = "nutrient-chart-grow-diary";

const OLD_GUIDE_REDIRECTS: ReadonlyArray<readonly [string, string]> = [
  ["/guides/cronk-nutrients-grow-diary", `/guides/${MERGED_SLUG}`],
  ["/guides/athena-nutrients-grow-diary", `/guides/${MERGED_SLUG}`],
  ["/guides/jacks-nutrients-grow-diary", `/guides/${MERGED_SLUG}`],
  ["/guides/house-and-garden-nutrients-grow-diary", `/guides/${MERGED_SLUG}`],
  ["/guides/canna-nutrients-grow-diary", `/guides/${MERGED_SLUG}`],
];

/** Share of one text's five-word sequences that also appear in the other, over the smaller set. */
function sharedFiveWordShare(a: string, b: string): number {
  const grams = (text: string): Set<string> => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const out = new Set<string>();
    for (let i = 0; i + 5 <= words.length; i += 1) out.add(words.slice(i, i + 5).join(" "));
    return out;
  };
  const left = grams(a);
  const right = grams(b);
  const smaller = left.size <= right.size ? left : right;
  const larger = smaller === left ? right : left;
  if (smaller.size === 0) return 0;
  let shared = 0;
  for (const gram of smaller) if (larger.has(gram)) shared += 1;
  return shared / smaller.size;
}

function guideText(slug: string): string {
  const guide = findGuideBySlug(slug);
  if (!guide) throw new Error(`missing guide ${slug}`);
  return [
    guide.intro,
    ...guide.sections.map((section) => section.body),
    ...guide.faq.map((entry) => entry.answer),
  ].join(" ");
}

describe("nutrient guide merge", () => {
  it("publishes one nutrient chart guide and none of the five brand copies", () => {
    expect(findGuideBySlug(MERGED_SLUG)).not.toBeNull();
    for (const [source] of OLD_GUIDE_REDIRECTS) {
      expect(findGuideBySlug(source.replace("/guides/", "")), source).toBeNull();
    }
  });

  it("states non-affiliation for every brand that had it before the merge", () => {
    // Before the merge, the Athena, Jack's, House & Garden and Canna guides each said this in
    // the intro and in the feeding-chart FAQ. The merged guide still names all four brands.
    const guide = findGuideBySlug(MERGED_SLUG);
    if (!guide) throw new Error(`missing guide ${MERGED_SLUG}`);
    const chartFaq = guide.faq.find((entry) => /feeding chart/i.test(entry.question));
    expect(chartFaq, "feeding-chart FAQ").toBeDefined();
    const statement =
      "Verdant is not affiliated with Athena, Jack's, House & Garden or Canna and does not sell or recommend their products.";
    expect(guide.intro).toContain(statement);
    expect(chartFaq?.answer).toContain(statement);
  });

  it("sends each old brand guide address to its new page with a permanent redirect", () => {
    for (const [source, destination] of OLD_GUIDE_REDIRECTS) {
      expect(resolveHostRouting({ pathname: source, search: "" }), source).toEqual({
        kind: "redirect",
        status: 308,
        location: destination,
        headers: hostHeadersForPathname(source),
      });
    }
  });

  it("keeps the query string on the redirect", () => {
    const decision = resolveHostRouting({
      pathname: "/guides/cronk-nutrients-grow-diary",
      search: "?utm_source=old_link",
    });
    expect(decision.kind).toBe("redirect");
    expect(decision.kind === "redirect" && decision.location).toBe(
      `/guides/${MERGED_SLUG}?utm_source=old_link`,
    );
  });

  it("names every brand the old guides covered, without a feeding schedule", () => {
    const copy = JSON.stringify(findGuideBySlug(MERGED_SLUG));
    for (const brand of ["Cronk Nutrients", "Athena", "Jack's", "House & Garden", "Canna"]) {
      expect(copy, brand).toContain(brand);
    }
    expect(copy).toContain("/guides/athena-feed-chart-log");
    expect(copy).not.toMatch(/\b\d+(?:\.\d+)?\s*(?:ml|mL|tsp|tbsp|g)\b/);
  });

  it("has no two guides that are near copies of each other", () => {
    const slugs = VERDANT_SEO_GUIDES.map((guide) => guide.slug);
    const nearCopies: string[] = [];
    for (let i = 0; i < slugs.length; i += 1) {
      for (let j = i + 1; j < slugs.length; j += 1) {
        const share = sharedFiveWordShare(guideText(slugs[i]), guideText(slugs[j]));
        if (share >= 0.6) nearCopies.push(`${slugs[i]} ~ ${slugs[j]}: ${share.toFixed(2)}`);
      }
    }
    expect(nearCopies).toEqual([]);
  });
});
