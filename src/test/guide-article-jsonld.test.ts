/**
 * Every /guides/* route emits exactly one Article JSON-LD node.
 * Dates come from repository fields already on the page: publishedOn for
 * datePublished, modifiedOn for dateModified, and schema-only
 * articleModifiedOn when modifiedOn is absent. A Reviewed date is never
 * copied into datePublished. articleModifiedOn is never a visible Reviewed date.
 */
import { describe, expect, it } from "vitest";
import { VERDANT_SEO_GUIDES } from "@/constants/verdantSeoContent";
import { ATHENA_FEED_LOG_H1, ATHENA_FEED_LOG_PATH } from "@/lib/athenaFeedLogRules";
import { PUBLIC_GROW_GUIDE_ARTICLES } from "@/lib/publicGrowGuideArticles";
import { staticRouteHead } from "@/lib/build/staticRouteHead";
import { VERDANT_SITE_ORIGIN } from "@/lib/build/staticPublicSeoDocuments";

const GROW_STAGE_PATH = "/guides/grow-stage-care-guide";
const GROW_STAGE_H1 = "Grow-stage care guide";
const CSV_PATH = "/guides/import-grow-sensor-csv";

type JsonLdNode = Record<string, unknown> & { "@type"?: string | string[] };

function nodesAt(path: string): JsonLdNode[] {
  return staticRouteHead(path).scripts.map((script) => JSON.parse(script.children) as JsonLdNode);
}

function typesOf(node: JsonLdNode): string[] {
  const type = node["@type"];
  return Array.isArray(type) ? type : type ? [type] : [];
}

function articlesAt(path: string): JsonLdNode[] {
  return nodesAt(path).filter((node) => typesOf(node).includes("Article"));
}

function guidePaths(): string[] {
  return [
    ...VERDANT_SEO_GUIDES.map((guide) => `/guides/${guide.slug}`),
    GROW_STAGE_PATH,
    ATHENA_FEED_LOG_PATH,
    ...PUBLIC_GROW_GUIDE_ARTICLES.map((guide) => guide.path),
  ];
}

function expectOrg(node: unknown): void {
  expect(node).toEqual(
    expect.objectContaining({
      "@type": "Organization",
      name: "Verdant Grow Diary",
      url: VERDANT_SITE_ORIGIN,
    }),
  );
}

describe("guide Article JSON-LD", () => {
  it("covers the 33 public guide routes", () => {
    expect(guidePaths()).toHaveLength(33);
    expect(new Set(guidePaths()).size).toBe(33);
  });

  it.each(guidePaths())("%s emits exactly one Article with the required fields", (path) => {
    const articles = articlesAt(path);
    expect(articles).toHaveLength(1);
    const article = articles[0]!;
    const canonical = `${VERDANT_SITE_ORIGIN}${path}`;

    expect(article["@context"]).toBe("https://schema.org");
    expect(typeof article.headline).toBe("string");
    expect(String(article.headline).length).toBeGreaterThan(0);
    expect(article.mainEntityOfPage).toEqual({ "@type": "WebPage", "@id": canonical });
    expectOrg(article.publisher);

    const guide = VERDANT_SEO_GUIDES.find((entry) => `/guides/${entry.slug}` === path);
    if (guide) {
      expect(article.headline).toBe(guide.h1);
      if (guide.author && guide.modifiedOn) {
        expect(article.author).toEqual({ "@type": "Person", name: guide.author.name });
        expect(article.datePublished).toBe(guide.publishedOn ?? guide.modifiedOn);
        expect(article.dateModified).toBe(guide.modifiedOn);
      } else {
        expectOrg(article.author);
        if (guide.publishedOn) {
          expect(article.datePublished).toBe(guide.publishedOn);
        } else {
          expect(article.datePublished).toBeUndefined();
          if (guide.modifiedOn) expect(article.datePublished).not.toBe(guide.modifiedOn);
        }
        if (guide.modifiedOn) expect(article.dateModified).toBe(guide.modifiedOn);
        else if (guide.articleModifiedOn)
          expect(article.dateModified).toBe(guide.articleModifiedOn);
        else expect(article.dateModified).toBeUndefined();
      }
      if (path === CSV_PATH) {
        expect(article.datePublished).toBe("2026-11-03");
        expect(article.dateModified).toBe("2026-11-03");
      }
      return;
    }

    expectOrg(article.author);
    if (path === GROW_STAGE_PATH) {
      expect(article.headline).toBe(GROW_STAGE_H1);
      expect(article.datePublished).toBe("2026-07-15");
      expect(article.dateModified).toBe("2026-12-30");
      return;
    }
    if (path === ATHENA_FEED_LOG_PATH) {
      expect(article.headline).toBe(ATHENA_FEED_LOG_H1);
      expect(article.datePublished).toBe("2026-10-26");
      return;
    }
    const dedicated = PUBLIC_GROW_GUIDE_ARTICLES.find((entry) => entry.path === path);
    expect(dedicated).toBeDefined();
    expect(article.headline).toBe(dedicated!.h1);
    expect(article.datePublished).toBe(dedicated!.datePublished);
    expect(article.dateModified).toBe(dedicated!.datePublished);
  });

  it("keeps HowTo and FAQPage on the CSV import guide beside its Article", () => {
    const types = nodesAt(CSV_PATH).flatMap(typesOf);
    expect(types.filter((type) => type === "Article")).toHaveLength(1);
    expect(types.filter((type) => type === "HowTo")).toHaveLength(1);
    expect(types.filter((type) => type === "FAQPage")).toHaveLength(1);
  });
});
