import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { STATIC_PUBLIC_SEO_DOCUMENTS } from "@/lib/build/staticPublicSeoDocuments";
import { resolveHostRouting } from "@/lib/cloudflareHostRoutingRules";
import { HelpCenterContent } from "@/lib/helpCenterContent";
import { MemoryRouter } from "@/lib/react-router-compat";
import HelpCenterPage from "@/pages/HelpCenterPage";

const origin = "https://verdantgrowdiary.com";
const sitemap = new DOMParser().parseFromString(
  readFileSync(resolve(process.cwd(), "public/sitemap.xml"), "utf8"),
  "application/xml",
);
const urls = new Set(Array.from(sitemap.getElementsByTagName("loc"), (el) => el.textContent));
const documents = new Map(STATIC_PUBLIC_SEO_DOCUMENTS.map((doc) => [doc.path, doc.metadata]));

// Pin the destinations independently of the registry that both renderers read.
const routes = [
  {
    slug: "grows-tents-plants",
    paths: [
      "/help/quick-log-timeline",
      "/help/sensors-csv",
      "/help/ai-doctor",
      "/help/alerts-action-queue",
    ],
  },
  { slug: "account-privacy", paths: ["/help/plans-billing", "/help/developers", "/contact"] },
  { slug: "sensors-csv", paths: ["/guides/import-grow-sensor-csv", "/hardware-integrations"] },
  { slug: "ai-doctor", paths: ["/how-ai-doctor-works", "/ai-doctor-readiness-check"] },
  {
    slug: "alerts-action-queue",
    paths: ["/guides/sensor-truth-grow-room", "/hardware-integrations"],
  },
  { slug: "plans-billing", paths: ["/pricing", "/contact"] },
];

function linksIn(root: HTMLElement) {
  return within(root)
    .getAllByRole("link")
    .map((link) => ({
      label: link.textContent?.trim(),
      path: link.getAttribute("href"),
    }));
}

describe("public Help navigation", () => {
  it.each(routes)("links from $slug in the page and static fallback", ({ slug, paths }) => {
    const section = HelpCenterContent.sectionBySlug(slug);
    if (!section) throw new Error(`Missing section ${slug}`);
    render(
      <MemoryRouter>
        <HelpCenterPage section={section} />
      </MemoryRouter>,
    );
    const main = screen.getByRole("main");
    const fallback = document.createElement("div");
    fallback.innerHTML = documents.get(section.path)?.bodyFallbackHtml ?? "";
    const links = linksIn(main);
    const destinations = links.map(({ path }) => path);
    expect(destinations).toEqual(expect.arrayContaining(paths));
    expect(new Set(destinations).size).toBe(destinations.length);
    expect(linksIn(fallback)).toEqual(links);

    for (const { path, label } of links) {
      if (!path || !label) throw new Error(`Empty link on ${section.path}`);
      expect(path).not.toBe(section.path);
      expect(urls.has(origin + path), path).toBe(true);
      expect(documents.get(path)?.url, path).toBe(origin + path);
      expect(documents.get(path)?.robots ?? "", path).not.toMatch(/noindex/i);
      expect(resolveHostRouting({ pathname: path, search: "" }).kind, path).toBe("continue");
    }
  });
});
