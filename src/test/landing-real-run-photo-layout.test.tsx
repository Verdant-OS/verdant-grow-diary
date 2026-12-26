/**
 * Homepage hero real-run photo: the rendered `sizes` and the layout it rests on.
 *
 * `landing-real-run-photo-sizes.test.ts` derives the photo's slot widths from
 * the hero section's padding, the panel's width cap and the card's padding.
 * This file renders the homepage and pins those classes, so a layout change
 * that would make `sizes` wrong fails here first.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));
vi.mock("@/hooks/usePageSeo", () => ({
  usePageSeo: () => undefined,
}));
vi.mock("@/lib/pricingAnalytics", () => ({
  trackPricingEvent: () => undefined,
}));
vi.mock("@/components/LeadCaptureForm", () => ({
  default: () => <div data-testid="lead-capture-placeholder" />,
}));
vi.mock("@/components/LandingAuthedOnboardingBridge", () => ({
  default: () => null,
}));

import { LANDING_REAL_RUN_HERO } from "@/constants/landingRealRunHeroCopy";
import { MemoryRouter } from "@/lib/react-router-compat";
import Landing from "@/pages/Landing";

describe("homepage real-run photo layout", () => {
  it("renders the photo with the sizes hint from the copy file", () => {
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("landing-real-run-photo")).toHaveAttribute(
      "sizes",
      LANDING_REAL_RUN_HERO.photo.sizes,
    );
  });

  it("keeps the padding and width cap that the sizes hint is computed from", () => {
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    );

    const panel = screen.getByTestId("landing-real-run-hero");
    expect(panel).toHaveClass("max-w-2xl");

    const card = screen.getByTestId("landing-real-run-photo").parentElement;
    expect(card).toHaveClass("border", "p-4", "sm:p-6");

    const heroSection = panel.closest("section");
    expect(heroSection).toHaveClass("px-6");
  });
});
