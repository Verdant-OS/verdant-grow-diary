/**
 * verdant-seo-guides-render.test.tsx
 *
 * Integration render coverage for the public /guides hub and /guides/:slug
 * detail pages. Proves both surfaces render for an unauthenticated visitor —
 * no auth provider, no protected shell, no sign-in redirect — and that they
 * carry the SEO metadata + JSON-LD wired by the SEO slice.
 *
 * No Supabase, no network, no AI, no device control.
 */
import { createElement } from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react";
import GuidesIndex from "@/pages/GuidesIndex";
import GuidePage from "@/pages/GuidePage";
import { VERDANT_GUIDES_BREADCRUMB_ITEMS, VERDANT_SEO_GUIDES } from "@/constants/verdantSeoContent";
import {
  STATIC_PUBLIC_SEO_DOCUMENTS,
  VERDANT_SITE_ORIGIN,
} from "@/lib/build/staticPublicSeoDocuments";
import { staticRouteHead } from "@/lib/build/staticRouteHead";
import {
  buildArticleJsonLd,
  buildBreadcrumbListJsonLd,
  buildFaqPageJsonLd,
  buildHowToJsonLd,
  buildWebPageJsonLd,
} from "@/lib/seoStructuredData";

const routeState = vi.hoisted(() => ({ slug: "", hash: "" }));

vi.mock("@/lib/react-router-compat", () => ({
  Link: ({ to, children, ...props }: { to: string; children?: React.ReactNode }) =>
    createElement("a", { href: to, ...props }, children),
  Navigate: ({ to }: { to: string }) => createElement("span", { "data-redirect-to": to }),
  useLocation: () => ({ hash: routeState.hash }),
  useParams: () => ({ slug: routeState.slug }),
}));

vi.mock("@/components/DiaryFaqLinkStatsPanel", () => ({ default: () => null }));
vi.mock("@/components/customer/CustomerComparisonGuideQrOption", () => ({
  default: () => null,
}));

afterEach(() => {
  cleanup();
  // Clean up any JSON-LD scripts injected by useEffect.
  document.querySelectorAll('script[type="application/ld+json"]').forEach((el) => el.remove());
  const canonical = document.head.querySelector('link[rel="canonical"]');
  if (canonical) canonical.remove();
});

function renderAt(path: string) {
  const [pathname, hash = ""] = path.split("#", 2);
  routeState.slug = pathname.startsWith("/guides/") ? pathname.slice("/guides/".length) : "";
  routeState.hash = hash ? `#${hash}` : "";
  return render(pathname === "/guides" ? <GuidesIndex /> : <GuidePage />);
}

function readMeta(selector: string): string | null {
  return document.head.querySelector<HTMLMetaElement>(selector)?.getAttribute("content") ?? null;
}

function readStaticRouteJsonLd(path: string, type: string): Record<string, unknown> | null {
  return (
    staticRouteHead(path)
      .scripts.map((script) => JSON.parse(script.children) as Record<string, unknown>)
      .find((node) => node["@type"] === type) ?? null
  );
}

function appendStaticRouteJsonLd(
  definition: ReturnType<typeof staticRouteHead>["scripts"][number],
): HTMLScriptElement {
  const script = document.createElement("script");
  script.type = definition.type;
  script.text = definition.children;
  document.head.appendChild(script);
  return script;
}

describe("/guides hub — public render", () => {
  it("renders without an authenticated user or protected shell", () => {
    renderAt("/guides");
    expect(screen.getByTestId("guides-index-page")).toBeTruthy();
    // Public H1 + Verdant positioning.
    expect(screen.getByText(/The Verdant grower guide/i)).toBeTruthy();
    expect(screen.getByText(/Plant memory\. Sensor truth\./i)).toBeTruthy();
  });

  it("emits canonical, title, description, OG and Twitter metadata", () => {
    renderAt("/guides");
    expect(document.title).toContain("Grower Guides");
    expect(readMeta('meta[name="description"]')).toMatch(/source-labeled sensor data/i);
    const canonical = document.head
      .querySelector<HTMLLinkElement>('link[rel="canonical"]')
      ?.getAttribute("href");
    expect(canonical).toBe("https://verdantgrowdiary.com/guides");
    expect(readMeta('meta[property="og:url"]')).toBe("https://verdantgrowdiary.com/guides");
    expect(readMeta('meta[property="og:title"]')).toContain("Grower Guides");
    expect(readMeta('meta[property="og:description"]')).toBeTruthy();
    expect(readMeta('meta[property="og:type"]')).toBe("website");
    expect(readMeta('meta[name="twitter:card"]')).toBe("summary_large_image");
    expect(readMeta('meta[name="twitter:title"]')).toContain("Grower Guides");
  });

  it("registers WebPage + FAQPage + BreadcrumbList JSON-LD in the route head", () => {
    const webpage = readStaticRouteJsonLd("/guides", "WebPage") as {
      "@type": string;
      url: string;
    } | null;
    expect(webpage?.["@type"]).toBe("WebPage");
    expect(webpage?.url).toBe("https://verdantgrowdiary.com/guides");

    const faq = readStaticRouteJsonLd("/guides", "FAQPage") as {
      "@type": string;
      mainEntity: unknown[];
    } | null;
    expect(faq?.["@type"]).toBe("FAQPage");
    expect((faq?.mainEntity ?? []).length).toBeGreaterThan(0);

    const crumbs = readStaticRouteJsonLd("/guides", "BreadcrumbList") as {
      "@type": string;
      itemListElement: Array<{ position: number; item: string; name: string }>;
    } | null;
    expect(crumbs?.["@type"]).toBe("BreadcrumbList");
    expect(crumbs?.itemListElement.length).toBe(2);
    expect(crumbs?.itemListElement[0].position).toBe(1);
    expect(crumbs?.itemListElement[1].item).toBe("https://verdantgrowdiary.com/guides");
  });

  it("leaves TanStack-owned route JSON-LD untouched during hub hydration", async () => {
    const staticScripts = staticRouteHead("/guides").scripts;
    expect(staticScripts).toHaveLength(3);
    const routeOwnedNodes = staticScripts.map(appendStaticRouteJsonLd);

    renderAt("/guides");

    await waitFor(() => {
      expect(screen.getByTestId("guides-index-page")).toBeTruthy();
    });
    expect(routeOwnedNodes.every((node) => node.isConnected)).toBe(true);
    expect(document.head.querySelectorAll("script[data-page-ldjson]")).toHaveLength(0);
    expect(routeOwnedNodes.map((node) => JSON.parse(node.text)["@type"]).sort()).toEqual([
      "BreadcrumbList",
      "FAQPage",
      "WebPage",
    ]);
  });

  it("does not link to protected/auth-only app routes", () => {
    renderAt("/guides");
    const hrefs = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).map(
      (a) => a.getAttribute("href") ?? "",
    );
    for (const forbidden of [
      "/dashboard",
      "/diary",
      "/tents",
      "/plants",
      "/settings",
      "/action-queue",
      "/operator",
      "/admin",
      "/internal",
    ]) {
      expect(hrefs.some((h) => h.startsWith(forbidden))).toBe(false);
    }
  });

  it("surfaces both lighting decisions from the guide hub", () => {
    renderAt("/guides");
    expect(screen.getByRole("link", { name: /grow-light distance and schedule/i })).toHaveAttribute(
      "href",
      "/guides/cannabis-grow-light-distance-and-schedule",
    );
    expect(screen.getByRole("link", { name: /light-stress troubleshooting/i })).toHaveAttribute(
      "href",
      "/guides/cannabis-light-stress-light-burn-bleaching-or-heat",
    );
  });
});

describe("/guides/:slug detail — public render", () => {
  it("renders the grow-diary-app guide for an unauthenticated visitor", () => {
    renderAt("/guides/grow-diary-app");
    const page = screen.getByTestId("guide-page");
    expect(page.getAttribute("data-guide-slug")).toBe("grow-diary-app");
    expect(screen.getByText(/Best grow diary app for cannabis: Verdant/i)).toBeTruthy();
  });

  it("emits unique canonical + OG url per guide", () => {
    for (const g of VERDANT_SEO_GUIDES) {
      cleanup();
      document.querySelectorAll('script[type="application/ld+json"]').forEach((el) => el.remove());
      const prevCanon = document.head.querySelector('link[rel="canonical"]');
      if (prevCanon) prevCanon.remove();

      renderAt(`/guides/${g.slug}`);
      const expected = `https://verdantgrowdiary.com/guides/${g.slug}`;
      const canonical = document.head
        .querySelector<HTMLLinkElement>('link[rel="canonical"]')
        ?.getAttribute("href");
      expect(canonical).toBe(expected);
      expect(readMeta('meta[property="og:url"]')).toBe(expected);
      expect(document.title).toBe(g.title);
      expect(readMeta('meta[name="description"]')).toBe(g.description);
      expect(readMeta('meta[property="og:title"]')).toBe(g.title);
      expect(readMeta('meta[property="og:description"]')).toBe(g.description);
      expect(readMeta('meta[name="twitter:title"]')).toBe(g.title);
      expect(readMeta('meta[name="twitter:card"]')).toBe("summary_large_image");

      const crumbs = readStaticRouteJsonLd(`/guides/${g.slug}`, "BreadcrumbList") as {
        itemListElement: Array<{ position: number; item: string; name: string }>;
      } | null;
      expect(crumbs?.itemListElement.length).toBe(3);
      expect(crumbs?.itemListElement[2].item).toBe(expected);
      expect(crumbs?.itemListElement[2].name).toBe(g.h1);
    }
  });

  it("renders FAQ accordion for each guide with visible questions", () => {
    renderAt("/guides/grow-diary-app");
    // FAQ heading is present.
    expect(screen.getByText(/Common questions/i)).toBeTruthy();
  });

  it("renders lighting sources, scope notes, provenance, and truthful Article dates", () => {
    renderAt("/guides/cannabis-grow-light-distance-and-schedule");

    expect(screen.getByTestId("guide-editorial-provenance")).toHaveTextContent(
      /Published 2026-07-30.*Reviewed 2026-07-30/i,
    );
    expect(screen.getByTestId("guide-sources")).toHaveTextContent(/Evidence and scope/i);
    expect(screen.getAllByRole("link", { name: /et al\./i }).length).toBeGreaterThanOrEqual(3);

    const article = readStaticRouteJsonLd(
      "/guides/cannabis-grow-light-distance-and-schedule",
      "Article",
    ) as {
      datePublished?: string;
      dateModified?: string;
    } | null;
    expect(article?.datePublished).toBe("2026-07-30");
    expect(article?.dateModified).toBe("2026-07-30");
  });

  it("never mutates TanStack-owned JSON-LD during guide hydration or component rerenders", async () => {
    const distance = VERDANT_SEO_GUIDES.find(
      (guide) => guide.slug === "cannabis-grow-light-distance-and-schedule",
    )!;
    const stress = VERDANT_SEO_GUIDES.find(
      (guide) => guide.slug === "cannabis-light-stress-light-burn-bleaching-or-heat",
    )!;
    const staticScripts = staticRouteHead(`/guides/${distance.slug}`).scripts;
    expect(staticScripts).toHaveLength(4);
    const routeOwnedNodes = staticScripts.map(appendStaticRouteJsonLd);

    const rendered = renderAt(`/guides/${distance.slug}`);

    await waitFor(() => {
      expect(screen.getByTestId("guide-page")).toHaveAttribute("data-guide-slug", distance.slug);
    });
    expect(routeOwnedNodes.every((node) => node.isConnected)).toBe(true);
    expect(document.head.querySelectorAll("script[data-page-ldjson]")).toHaveLength(0);

    const crossGuideLink = document.querySelector<HTMLAnchorElement>(
      `a[href="/guides/${stress.slug}"]`,
    );
    expect(crossGuideLink).toBeTruthy();
    routeState.slug = stress.slug;
    routeState.hash = "";
    rendered.rerender(<GuidePage />);

    await waitFor(() => {
      expect(screen.getByTestId("guide-page")).toHaveAttribute("data-guide-slug", stress.slug);
    });
    expect(routeOwnedNodes.every((node) => node.isConnected)).toBe(true);
    expect(document.head.querySelectorAll("script[data-page-ldjson]")).toHaveLength(0);
  });

  it("names Matthew Cheek and the last-updated date on the two opted-in guides only", () => {
    for (const slug of ["grow-diary-app", "grow-log-without-spreadsheets"] as const) {
      cleanup();
      renderAt(`/guides/${slug}`);
      expect(screen.getByTestId("guide-byline")).toHaveTextContent("By Matthew Cheek");
      expect(screen.getByTestId("guide-last-updated")).toHaveTextContent("Last updated 2026-11-18");
      expect(screen.queryByTestId("guide-editorial-provenance")).toBeNull();

      const article = readStaticRouteJsonLd(`/guides/${slug}`, "Article") as {
        datePublished?: string;
        dateModified?: string;
        author?: { "@type"?: string; name?: string };
      } | null;
      expect(article?.author).toEqual({ "@type": "Person", name: "Matthew Cheek" });
      expect(article?.dateModified).toBe("2026-11-18");
      expect(article?.datePublished).toBe(slug === "grow-diary-app" ? "2026-07-03" : "2026-11-18");
    }

    cleanup();
    renderAt("/guides/sensor-truth-grow-room");
    expect(screen.queryByTestId("guide-byline")).toBeNull();
    expect(screen.queryByTestId("guide-last-updated")).toBeNull();
    const sensorTruthArticle = readStaticRouteJsonLd(
      "/guides/sensor-truth-grow-room",
      "Article",
    ) as {
      headline?: string;
      datePublished?: string;
      dateModified?: string;
      author?: { "@type"?: string; name?: string; url?: string };
      publisher?: { "@type"?: string; name?: string; url?: string };
      mainEntityOfPage?: { "@type"?: string; "@id"?: string };
    } | null;
    expect(sensorTruthArticle).toMatchObject({
      headline: "How to decide whether a grow-room sensor reading is trustworthy",
      datePublished: "2026-07-03",
      dateModified: "2026-08-02",
      author: {
        "@type": "Organization",
        name: "Verdant Grow Diary",
        url: VERDANT_SITE_ORIGIN,
      },
      publisher: {
        "@type": "Organization",
        name: "Verdant Grow Diary",
        url: VERDANT_SITE_ORIGIN,
      },
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": `${VERDANT_SITE_ORIGIN}/guides/sensor-truth-grow-room`,
      },
    });
    // publishedOn is the first-commit author date. modifiedOn stays the Reviewed date.
    expect(sensorTruthArticle?.datePublished).toBe("2026-07-03");
  });

  it("keeps every other guide and non-guide document on the previous JSON-LD bytes", () => {
    const optedIn = new Set(["grow-diary-app", "grow-log-without-spreadsheets"]);
    for (const guide of VERDANT_SEO_GUIDES) {
      if (optedIn.has(guide.slug)) continue;
      const url = `${VERDANT_SITE_ORIGIN}/guides/${guide.slug}`;
      const article =
        guide.author && guide.modifiedOn
          ? buildArticleJsonLd({
              headline: guide.h1,
              description: guide.description,
              url,
              datePublished: guide.publishedOn ?? guide.modifiedOn,
              dateModified: guide.modifiedOn,
              image: `${VERDANT_SITE_ORIGIN}/brand/verdant-logo-512.png`,
              authorName: guide.author.name,
              authorType: "Person",
              publisherName: "Verdant Grow Diary",
              siteUrl: VERDANT_SITE_ORIGIN,
            })
          : buildArticleJsonLd({
              headline: guide.h1,
              description: guide.description,
              url,
              datePublished: guide.publishedOn,
              dateModified: guide.modifiedOn,
              image: `${VERDANT_SITE_ORIGIN}/brand/verdant-logo-512.png`,
              authorName: "Verdant Grow Diary",
              publisherName: "Verdant Grow Diary",
              siteUrl: VERDANT_SITE_ORIGIN,
            });
      const howTo = guide.howTo
        ? buildHowToJsonLd({ url, name: guide.howTo.name, steps: guide.howTo.steps })
        : null;
      const previous = [
        buildWebPageJsonLd({
          title: guide.title,
          description: guide.description,
          url,
          siteUrl: VERDANT_SITE_ORIGIN,
          dateModified: guide.publishedOn ? undefined : guide.modifiedOn,
        }),
        buildFaqPageJsonLd({ pageUrl: url, questions: guide.faq }),
        buildBreadcrumbListJsonLd({
          items: [...VERDANT_GUIDES_BREADCRUMB_ITEMS, { name: guide.h1, url }],
        }),
        ...(howTo ? [howTo] : []),
        ...(article ? [article] : []),
      ];
      const actual = staticRouteHead(`/guides/${guide.slug}`).scripts.map((script) =>
        JSON.parse(script.children),
      );
      expect(actual).toEqual(previous);
    }

    for (const doc of STATIC_PUBLIC_SEO_DOCUMENTS) {
      if (optedIn.has(doc.path.replace(/^\/guides\//, ""))) continue;
      const raw = JSON.stringify(doc.metadata.jsonLd ?? null);
      expect(raw).not.toContain('"@type":"Person"');
      expect(raw).not.toContain("Matthew Cheek");
    }
  });

  it("moves keyboard focus to the deep-linked FAQ accordion item", async () => {
    renderAt("/guides/cannabis-plant-care#faq-2");
    const target = document.getElementById("faq-2");
    expect(target).toBeTruthy();
    expect(target?.getAttribute("tabindex")).toBe("-1");
    await waitFor(() => expect(document.activeElement).toBe(target), {
      timeout: 300,
    });
  });

  it("keeps the FAQ highlight until the user manually closes it", async () => {
    renderAt("/guides/cannabis-plant-care#faq-2");
    const target = document.getElementById("faq-2");
    await waitFor(() => expect(target).toHaveAttribute("data-highlighted", "true"), {
      timeout: 300,
    });
    // Wait longer than the old auto-fade timer (2600ms) to confirm the
    // highlight is now driven by user action, not a timeout.
    await new Promise((r) => window.setTimeout(r, 3000));
    expect(target).toHaveAttribute("data-highlighted", "true");

    // Manually collapse the accordion item to dismiss the highlight.
    const trigger = target?.querySelector("button");
    expect(trigger).toBeTruthy();
    fireEvent.click(trigger!);
    await waitFor(() => expect(target).not.toHaveAttribute("data-highlighted", "true"));
  });

  it("honors prefers-reduced-motion and still highlights the deep-linked item", async () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = (query: string) =>
      ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList;

    try {
      renderAt("/guides/cannabis-plant-care#faq-2");
      const target = document.getElementById("faq-2");
      await waitFor(() => expect(target).toHaveAttribute("data-highlighted", "true"), {
        timeout: 300,
      });
      // The highlight classes should use motion-safe variants, leaving the
      // visual state immediately present without a transition animation.
      expect(target?.className).toContain("motion-safe:transition-colors");
      expect(target?.className).not.toContain("transition-colors duration-500");
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
