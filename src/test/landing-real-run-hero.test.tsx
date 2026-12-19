/**
 * Homepage hero real-run panel: what a visitor sees.
 *
 * Covers:
 *  - The panel renders the photo with its day caption, then the five
 *    recorded lines in order, each with its date.
 *  - The one climate chip carries its source label and `data-source="manual"`.
 *  - The caption says the run is recorded, not live.
 *  - The homepage mounts the panel once, inside the hero, after the three
 *    hero CTAs, so a 390×844 first paint still shows the CTAs first.
 */
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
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

import LandingRealRunHero from "@/components/LandingRealRunHero";
import { LANDING_REAL_RUN_HERO } from "@/constants/landingRealRunHeroCopy";
import Landing from "@/pages/Landing";

describe("LandingRealRunHero", () => {
  it("renders the run name, its span and the recorded-not-live caption", () => {
    render(<LandingRealRunHero />);

    const panel = screen.getByTestId("landing-real-run-hero");
    expect(panel).toHaveAccessibleName("Skunk Gas Run");
    expect(
      within(panel).getByText("Pheno hunt · SG-1 to SG-10 · Sep 2 to Dec 7, 2026"),
    ).toBeVisible();
    expect(screen.getByTestId("landing-real-run-provenance")).toHaveTextContent(
      "From a real run in the founder's tent. Recorded, not live.",
    );
  });

  it("shows the run photo with its alt text, its size and its day caption", () => {
    render(<LandingRealRunHero />);

    const photo = screen.getByTestId("landing-real-run-photo");
    expect(photo).toHaveAttribute("src", "/landing/skunk-gas-run-flower-day-41-1280.webp");
    expect(photo).toHaveAttribute("alt", "Flowering canopy under a trellis net in the grow tent.");
    expect(photo).toHaveAttribute("width", "1280");
    expect(photo).toHaveAttribute("height", "720");
    expect(photo).toHaveAttribute("loading", "lazy");
    expect(
      within(screen.getByTestId("landing-real-run-hero")).getByText("Nov 24 · Flower day 41"),
    ).toBeVisible();
  });

  it("renders the five recorded lines in order, each with its date", () => {
    render(<LandingRealRunHero />);

    const rows = screen.getAllByTestId("landing-real-run-entry");
    expect(rows).toHaveLength(5);
    LANDING_REAL_RUN_HERO.entries.forEach((entry, index) => {
      const row = rows[index];
      expect(row).toHaveTextContent(entry.text);
      expect(row).toHaveTextContent(`${entry.dateLabel} · ${entry.detailLabel}`);
      expect(within(row).getByText(entry.dateLabel)).toHaveAttribute("datetime", entry.isoDate);
    });
    expect(rows[0]).toHaveTextContent("Day 1 in Veg Tent.");
    expect(rows[4]).toHaveTextContent("Harvested all of the tops that would fit in the Vcure.");
  });

  it("shows one climate chip, on flower day 41, labeled as a manual reading", () => {
    render(<LandingRealRunHero />);

    const chips = screen.getAllByTestId("landing-real-run-reading");
    expect(chips).toHaveLength(1);
    expect(chips[0]).toHaveAttribute("data-source", "manual");
    expect(chips[0]).toHaveTextContent("76.1°F · 56% RH · VPD 1.36 kPa · manual reading");
    expect(screen.getAllByTestId("landing-real-run-entry")[3]).toContainElement(chips[0]);
  });
});

describe("homepage hero shows the real run", () => {
  function renderLanding() {
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    );
  }

  it("mounts the panel once, inside the hero section", () => {
    renderLanding();

    const panels = screen.getAllByTestId("landing-real-run-hero");
    expect(panels).toHaveLength(1);
    const heroSection = screen.getByRole("heading", { level: 1 }).closest("section");
    expect(heroSection).not.toBeNull();
    expect(heroSection).toContainElement(panels[0]);
  });

  it("keeps the three hero CTAs ahead of the panel", () => {
    renderLanding();

    const panel = screen.getByTestId("landing-real-run-hero");
    for (const testId of [
      "landing-signup-cta-hero",
      "landing-pricing-cta-hero",
      "landing-loop-cta-hero",
    ]) {
      const cta = screen.getByTestId(testId);
      expect(cta.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("puts the headline and the cannabis line above the panel, and keeps the safety line", () => {
    renderLanding();

    const headline = screen.getByRole("heading", { level: 1 });
    expect(headline).toHaveTextContent("When a plant looks off, see what changed.");
    expect(screen.getByText(/^Verdant is a cannabis grow diary\./)).toBeVisible();
    expect(
      screen.getByText("No fake live data. No blind automation. The grower stays in control."),
    ).toBeVisible();
  });
});
