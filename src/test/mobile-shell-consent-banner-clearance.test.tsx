/**
 * Phone bottom menu stays usable while the analytics consent banner shows.
 *
 * Regression (Dec 4 phone pass): the fixed consent banner (z-[100], bottom-0)
 * covered the fixed bottom nav (z-30, bottom-2), so More, Timeline and Log
 * could not be tapped until the banner was answered. Desktop was not affected:
 * the sidebar is not bottom-anchored. The banner publishes its measured height
 * as `--analytics-consent-banner-offset`; the phone nav now rises by that
 * height, so the banner sits under the menu. The banner itself, its copy and
 * both choices are unchanged.
 *
 * jsdom has no layout, so this pins the contract: the classes resolve to the
 * property the banner publishes, and the phone nav and More sheet carry them.
 * The Quick Log FAB is pinned in mobile-quick-log-fab-consent-banner-lift.test.tsx.
 */
import type { ReactNode } from "react";
import { act, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import MobileNav from "@/components/MobileNav";
import {
  ANALYTICS_CONSENT_BANNER_LIFT_CLASS,
  ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY,
  ANALYTICS_CONSENT_BANNER_SPACER_CLASS,
} from "@/lib/analyticsConsentBannerLayout";

function wrap(children: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const OFFSET_WITH_FALLBACK = `var(${ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY},0px)`;

describe("consent banner clearance classes", () => {
  it("lift by exactly the offset the banner publishes, and by nothing without it", () => {
    expect(ANALYTICS_CONSENT_BANNER_LIFT_CLASS).toBe(`mb-[${OFFSET_WITH_FALLBACK}]`);
  });

  it("size the More sheet spacer to the same offset", () => {
    expect(ANALYTICS_CONSENT_BANNER_SPACER_CLASS).toBe(`h-[${OFFSET_WITH_FALLBACK}] shrink-0`);
  });
});

describe("MobileNav with the consent banner showing", () => {
  it("raises the bottom nav (Tent, Log, Timeline, More) above the banner", () => {
    render(wrap(<MobileNav />));
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(nav).toHaveClass("fixed", "bottom-2", "md:hidden", ANALYTICS_CONSENT_BANNER_LIFT_CLASS);
    for (const label of ["Grow", "Timeline", "Library"]) {
      expect(within(nav).getByText(label)).toBeInTheDocument();
    }
  });

  it("ends the More sheet with a banner-height strip so the last row scrolls above it", async () => {
    render(wrap(<MobileNav />));
    await act(async () => {
      screen.getByText("Library").click();
    });
    const region = await screen.findByRole("region", { name: "More navigation destinations" });
    const spacer = within(region).getByTestId("mobile-more-consent-banner-spacer");
    expect(spacer).toHaveAttribute("aria-hidden", "true");
    expect(spacer).toHaveClass(...ANALYTICS_CONSENT_BANNER_SPACER_CLASS.split(" "));
    expect(region.lastElementChild).toBe(spacer);
  });
});
