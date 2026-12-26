/**
 * Homepage links to /quick-log, /guides and /help.
 *
 * The homepage linked to none of these three public pages, so a grower (or a
 * crawler) starting at "/" could not reach them. Each one must be a plain
 * anchor in the server-rendered HTML, stay after hydration, be reachable by
 * keyboard in reading order, and point at a public, indexable page.
 *
 * Expected paths and labels are literals here on purpose: importing the copy
 * file would let an emptied list pass.
 */
import { renderToString } from "react-dom/server";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => undefined }));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent: vi.fn() }));
vi.mock("@/components/LeadCaptureForm", () => ({ default: () => null }));
vi.mock("@/components/LandingAuthedOnboardingBridge", () => ({ default: () => null }));

import { getRoutesByAccess } from "@/lib/appRouteManifest";
import { STATIC_PUBLIC_SEO_DOCUMENTS } from "@/lib/build/staticPublicSeoDocuments";
import { MemoryRouter } from "@/lib/react-router-compat";
import Landing from "@/pages/Landing";

const EXPECTED_LINKS = [
  { href: "/quick-log", label: "Quick Log" },
  { href: "/guides", label: "Grower guides" },
  { href: "/help", label: "Help" },
] as const;

function homepage() {
  return (
    <MemoryRouter initialEntries={["/"]}>
      <Landing />
    </MemoryRouter>
  );
}

afterEach(() => cleanup());

describe("homepage discovery links", () => {
  it.each(EXPECTED_LINKS)("links to $href once in the server-rendered HTML", ({ href, label }) => {
    const doc = new DOMParser().parseFromString(renderToString(homepage()), "text/html");
    const anchors = [...doc.querySelectorAll(`a[href="${href}"]`)];

    expect(anchors).toHaveLength(1);
    expect(anchors[0].textContent?.trim()).toBe(label);
    expect(anchors[0].getAttribute("rel")).toBeNull();
  });

  it("keeps the three links, in order, in a named navigation after hydration", () => {
    render(homepage());

    const nav = screen.getByRole("navigation", { name: "Explore Verdant" });
    const links = within(nav)
      .getAllByRole("link")
      .map((link) => ({ href: link.getAttribute("href"), label: link.textContent }));

    expect(links).toEqual(EXPECTED_LINKS);
  });

  it("gives each link one keyboard stop, in reading order", async () => {
    const user = userEvent.setup();
    render(homepage());

    const nav = screen.getByRole("navigation", { name: "Explore Verdant" });
    const [quickLog, guides, help] = within(nav).getAllByRole("link");

    quickLog.focus();
    expect(quickLog).toHaveFocus();
    await user.tab();
    expect(guides).toHaveFocus();
    await user.tab();
    expect(help).toHaveFocus();
  });

  it.each(EXPECTED_LINKS)("$href is a public page with its own indexable document", ({ href }) => {
    expect(getRoutesByAccess("public").map((route) => route.path)).toContain(href);
    expect(STATIC_PUBLIC_SEO_DOCUMENTS.map((document) => document.path)).toContain(href);
  });
});
