/**
 * Three public pages had almost no links from the rest of the site (live crawl, 2026-12-24):
 * /glossary (1), /guides/nutrient-chart-grow-diary (1) and
 * /guides/grow-journal-app-without-account (2). Each related guide below must link to its
 * target in the page growers see and in the static body built for the same address.
 */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";

vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => {} }));

import GuidePage from "@/pages/GuidePage";
import { getRoutesByAccess } from "@/lib/appRouteManifest";
import { STATIC_PUBLIC_SEO_DOCUMENTS } from "@/lib/build/staticPublicSeoDocuments";
import { VERDANT_GUIDE_SLUGS } from "@/constants/verdantSeoContent";

const LINKS: ReadonlyArray<readonly [from: string, to: string]> = [
  ["grow-room-vpd-tracker", "/glossary"],
  ["cannabis-plant-care", "/glossary"],
  ["oreoz-vs-gelonade-comparison", "/glossary"],
  ["cannabis-nutrient-schedule", "/guides/nutrient-chart-grow-diary"],
  ["cannabis-burnt-crispy-leaf-tips", "/guides/nutrient-chart-grow-diary"],
  ["cannabis-plant-care", "/guides/nutrient-chart-grow-diary"],
  ["how-to-start-a-grow-journal", "/guides/grow-journal-app-without-account"],
  ["grow-journal-template", "/guides/grow-journal-app-without-account"],
  ["plant-watering-log", "/guides/grow-journal-app-without-account"],
];

afterEach(() => cleanup());

describe("guide links to public pages with few internal links", () => {
  it.each(LINKS)("%s links once to %s on the page", (from, to) => {
    const { container } = render(
      <MemoryRouter initialEntries={[`/guides/${from}`]}>
        <Routes>
          <Route path="/guides/:slug" element={<GuidePage />} />
        </Routes>
      </MemoryRouter>,
    );
    const anchors = [...container.querySelectorAll(`a[href="${to}"]`)];
    expect(anchors).toHaveLength(1);
    expect(anchors[0].textContent?.trim()).not.toBe("");
    expect(anchors[0].getAttribute("rel")).toBeNull();
  });

  it.each(LINKS)("%s links once to %s in the static body", (from, to) => {
    const page = STATIC_PUBLIC_SEO_DOCUMENTS.find((doc) => doc.path === `/guides/${from}`);
    const html = page?.metadata.bodyFallbackHtml ?? "";
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelectorAll(`a[href="${to}"]`)).toHaveLength(1);
  });

  it("links only to public pages that exist", () => {
    const publicPaths = getRoutesByAccess("public").map((route) => route.path);
    for (const [, to] of LINKS) {
      if (to.startsWith("/guides/")) {
        expect(VERDANT_GUIDE_SLUGS, to).toContain(to.replace("/guides/", ""));
      } else {
        expect(publicPaths, to).toContain(to);
      }
    }
  });
});
