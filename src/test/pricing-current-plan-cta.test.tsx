/**
 * Signed-in pricing cards follow plan rank.
 * Signed-out visitors keep Start Free and both upgrade CTAs.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import Pricing from "@/pages/Pricing";
import { PLAN_CATALOG } from "@/lib/entitlements/planCatalog";
import type { PlanId } from "@/lib/entitlements/types";

const viewer: { signedIn: boolean; planId: PlanId } = {
  signedIn: false,
  planId: "free",
};

vi.mock("@/store/auth", () => ({
  useAuth: () => ({
    user: viewer.signedIn ? { id: "pricing-plan-viewer" } : null,
    loading: false,
    session: null,
    signOut: async () => undefined,
  }),
}));

vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => ({
    loading: false,
    lookupFailed: false,
    refetch: async () => false,
    entitlement: {
      effectivePlanId: viewer.planId,
      displayPlanId: viewer.planId,
      status: "active",
      isActive: viewer.planId !== "free",
      capabilities: PLAN_CATALOG[viewer.planId],
      degraded: false,
      degradedReason: viewer.planId === "free" ? "null_row_free" : null,
      isStaff: false,
    },
  }),
}));

vi.mock("@/lib/pricingAnalytics", () => ({
  trackPricingEvent: vi.fn(),
  PRICING_ANALYTICS_EVENT: "verdant:analytics",
}));

function renderPricing() {
  return render(
    <MemoryRouter initialEntries={["/pricing"]}>
      <Pricing />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  viewer.signedIn = false;
  viewer.planId = "free";
});

describe("Pricing current-plan CTAs", () => {
  it("leaves the signed-out page unchanged", () => {
    renderPricing();
    expect(screen.getAllByRole("link", { name: /Start Free/i }).length).toBeGreaterThan(0);
    expect(screen.getByTestId("pricing-cta-pro-annual")).toBeInTheDocument();
    expect(screen.getByTestId("pricing-cta-pro-footer")).toBeInTheDocument();
    expect(screen.getByTestId("pricing-cta-craft-annual")).toBeInTheDocument();
    expect(screen.queryByTestId("pricing-current-plan")).toBeNull();
    expect(screen.queryByTestId("pricing-current-plan-free")).toBeNull();
    expect(screen.queryByTestId("pricing-current-plan-pro")).toBeNull();
  });

  it("marks Founder and hides Upgrade and Start Free", () => {
    viewer.signedIn = true;
    viewer.planId = "founder_lifetime";
    renderPricing();
    expect(screen.getByTestId("pricing-current-plan")).toHaveTextContent("Current plan");
    expect(screen.queryByTestId("pricing-current-plan-free")).toBeNull();
    expect(screen.queryByTestId("pricing-current-plan-pro")).toBeNull();
    expect(screen.queryByRole("link", { name: /Start Free/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Start Free/i })).toBeNull();
    expect(screen.queryByTestId("pricing-cta-pro-annual")).toBeNull();
    expect(screen.queryByTestId("pricing-cta-pro-footer")).toBeNull();
    expect(screen.queryByTestId("pricing-cta-craft-annual")).toBeNull();
    expect(screen.queryByText(/Upgrade to Pro/i)).toBeNull();
    expect(screen.queryByText(/Upgrade to Craft/i)).toBeNull();
  });

  it("marks Pro, hides Start Free and Upgrade to Pro, and keeps Craft", () => {
    viewer.signedIn = true;
    viewer.planId = "pro_annual";
    renderPricing();
    expect(screen.getByTestId("pricing-current-plan-pro")).toHaveTextContent("Current plan");
    expect(screen.queryByRole("link", { name: /Start Free/i })).toBeNull();
    expect(screen.queryByTestId("pricing-cta-pro-annual")).toBeNull();
    expect(screen.queryByTestId("pricing-cta-pro-footer")).toBeNull();
    expect(screen.queryByText(/Upgrade to Pro/i)).toBeNull();
    expect(screen.getByTestId("pricing-cta-craft-annual")).toBeInTheDocument();
  });

  it("marks Free and keeps both upgrades", () => {
    viewer.signedIn = true;
    viewer.planId = "free";
    renderPricing();
    expect(screen.getByTestId("pricing-current-plan-free")).toHaveTextContent("Current plan");
    expect(screen.queryByRole("link", { name: /Start Free/i })).toBeNull();
    expect(screen.getByTestId("pricing-cta-pro-annual")).toBeInTheDocument();
    expect(screen.getByTestId("pricing-cta-pro-footer")).toBeInTheDocument();
    expect(screen.getByTestId("pricing-cta-craft-annual")).toBeInTheDocument();
  });
});
