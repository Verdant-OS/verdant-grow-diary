/**
 * Public pricing cards follow the effective plan, not the retained display plan.
 *
 * A lapsed Pro or Craft row keeps displayPlanId for messaging, while
 * resolveEntitlements sets effectivePlanId to free. The page must not mark
 * that old plan current or hide the purchase button the customer needs.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import Pricing from "@/pages/Pricing";
import { resolveEntitlements, type BillingSubscriptionRow } from "@/lib/entitlements";

const NOW = new Date("2026-06-01T12:00:00.000Z");
const FUTURE = new Date(NOW.getTime() + 30 * 86400_000).toISOString();
const PAST = new Date(NOW.getTime() - 60_000).toISOString();

const viewer = vi.hoisted(() => ({
  signedIn: false,
  authLoading: false,
  entitlementLoading: false,
  lookupFailed: false,
  isStaff: false,
  row: null as BillingSubscriptionRow | null,
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({
    user: viewer.signedIn ? { id: "pricing-lapsed-viewer" } : null,
    loading: viewer.authLoading,
    session: null,
    signOut: async () => undefined,
  }),
}));

vi.mock("@/hooks/useMyEntitlements", async () => {
  const { resolveEntitlements: resolve } = await import("@/lib/entitlements");
  const at = new Date("2026-06-01T12:00:00.000Z");
  return {
    useMyEntitlements: () => ({
      loading: viewer.entitlementLoading,
      lookupFailed: viewer.lookupFailed,
      refetch: async () => viewer.lookupFailed,
      entitlement: resolve(viewer.row, at, { isStaff: viewer.isStaff }),
    }),
  };
});

vi.mock("@/lib/pricingAnalytics", () => ({
  trackPricingEvent: vi.fn(),
  PRICING_ANALYTICS_EVENT: "verdant:analytics",
}));

function row(overrides: Partial<BillingSubscriptionRow> = {}): BillingSubscriptionRow {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    user_id: "00000000-0000-0000-0000-0000000000aa",
    plan_id: "pro_monthly",
    status: "active",
    provider: "stripe",
    provider_customer_id: null,
    provider_subscription_id: null,
    current_period_end: FUTURE,
    cancel_at_period_end: false,
    founder_number: null,
    created_at: NOW.toISOString(),
    updated_at: NOW.toISOString(),
    ...overrides,
  };
}

function renderPricing() {
  return render(
    <MemoryRouter initialEntries={["/pricing"]}>
      <Pricing />
    </MemoryRouter>,
  );
}

function expectPublicPurchasePage() {
  expect(screen.getAllByRole("link", { name: /Start Free/i }).length).toBeGreaterThan(0);
  expect(screen.getByTestId("pricing-cta-pro-annual")).toBeInTheDocument();
  expect(screen.getByTestId("pricing-cta-pro-footer")).toBeInTheDocument();
  expect(screen.getByTestId("pricing-cta-craft-annual")).toBeInTheDocument();
  expect(screen.queryByTestId("pricing-current-plan")).toBeNull();
  expect(screen.queryByTestId("pricing-current-plan-free")).toBeNull();
  expect(screen.queryByTestId("pricing-current-plan-pro")).toBeNull();
  expect(screen.queryByTestId("pricing-current-plan-craft")).toBeNull();
}

function expectLapsedCanResubscribe(card: "pro" | "craft") {
  expect(screen.queryByTestId(`pricing-current-plan-${card}`)).toBeNull();
  expect(screen.getByTestId("pricing-current-plan-free")).toHaveTextContent("Current plan");
  if (card === "pro") {
    expect(screen.getByTestId("pricing-cta-pro-annual")).toBeInTheDocument();
    expect(screen.getByTestId("pricing-cta-pro-footer")).toBeInTheDocument();
  } else {
    expect(screen.getByTestId("pricing-cta-craft-annual")).toBeInTheDocument();
    // Craft has no footer SKU. A lapsed Craft viewer is effectively Free, so
    // the footer Pro purchase control must be visible again.
    expect(screen.getByTestId("pricing-cta-pro-footer")).toBeInTheDocument();
  }
}

beforeEach(() => {
  viewer.signedIn = false;
  viewer.authLoading = false;
  viewer.entitlementLoading = false;
  viewer.lookupFailed = false;
  viewer.isStaff = false;
  viewer.row = null;
});

describe("Pricing lapsed-plan resubscribe", () => {
  it("keeps the signed-out page unchanged", () => {
    renderPricing();
    expectPublicPurchasePage();
  });

  it("keeps the public page while the entitlement lookup is loading", () => {
    viewer.signedIn = true;
    viewer.entitlementLoading = true;
    viewer.row = row({ plan_id: "pro_monthly", status: "expired" });
    renderPricing();
    expectPublicPurchasePage();
  });

  it("keeps the public page when the entitlement lookup fails", () => {
    viewer.signedIn = true;
    viewer.lookupFailed = true;
    viewer.row = row({ plan_id: "craft_annual", status: "paused" });
    renderPricing();
    expectPublicPurchasePage();
  });

  it("marks Free and keeps both upgrades", () => {
    viewer.signedIn = true;
    viewer.row = null;
    const resolved = resolveEntitlements(null, NOW);
    expect(resolved.effectivePlanId).toBe("free");
    renderPricing();
    expect(screen.getByTestId("pricing-current-plan-free")).toHaveTextContent("Current plan");
    expect(screen.getByTestId("pricing-cta-pro-annual")).toBeInTheDocument();
    expect(screen.getByTestId("pricing-cta-pro-footer")).toBeInTheDocument();
    expect(screen.getByTestId("pricing-cta-craft-annual")).toBeInTheDocument();
  });

  it.each([
    ["pro_monthly", "pro"],
    ["pro_annual", "pro"],
    ["craft_monthly", "craft"],
    ["craft_annual", "craft"],
  ] as const)("marks active %s as the current %s plan", (planId, card) => {
    viewer.signedIn = true;
    viewer.row = row({ plan_id: planId, status: "active", current_period_end: FUTURE });
    const resolved = resolveEntitlements(viewer.row, NOW);
    expect(resolved.effectivePlanId).toBe(planId);
    expect(resolved.displayPlanId).toBe(planId);
    renderPricing();
    expect(screen.getByTestId(`pricing-current-plan-${card}`)).toHaveTextContent("Current plan");
    if (card === "pro") {
      expect(screen.queryByTestId("pricing-cta-pro-annual")).toBeNull();
      expect(screen.queryByTestId("pricing-cta-pro-footer")).toBeNull();
      expect(screen.getByTestId("pricing-cta-craft-annual")).toBeInTheDocument();
    } else {
      expect(screen.queryByTestId("pricing-cta-craft-annual")).toBeNull();
      expect(screen.queryByTestId("pricing-cta-pro-footer")).toBeNull();
    }
  });

  it.each(["pro_monthly", "craft_monthly"] as const)(
    "keeps trialing %s as the current paid plan",
    (planId) => {
      viewer.signedIn = true;
      viewer.row = row({ plan_id: planId, status: "trialing", current_period_end: FUTURE });
      const resolved = resolveEntitlements(viewer.row, NOW);
      expect(resolved.effectivePlanId).toBe(planId);
      renderPricing();
      const card = planId.startsWith("pro") ? "pro" : "craft";
      expect(screen.getByTestId(`pricing-current-plan-${card}`)).toHaveTextContent("Current plan");
    },
  );

  it.each(["pro_annual", "craft_annual"] as const)(
    "keeps past_due %s current during dunning",
    (planId) => {
      viewer.signedIn = true;
      viewer.row = row({ plan_id: planId, status: "past_due", current_period_end: PAST });
      const resolved = resolveEntitlements(viewer.row, NOW);
      expect(resolved.effectivePlanId).toBe(planId);
      renderPricing();
      const card = planId.startsWith("pro") ? "pro" : "craft";
      expect(screen.getByTestId(`pricing-current-plan-${card}`)).toHaveTextContent("Current plan");
      if (card === "pro") {
        expect(screen.queryByTestId("pricing-cta-pro-footer")).toBeNull();
      } else {
        expect(screen.queryByTestId("pricing-cta-craft-annual")).toBeNull();
      }
    },
  );

  it.each(["pro_monthly", "craft_monthly"] as const)(
    "keeps canceled %s current while the paid period remains",
    (planId) => {
      viewer.signedIn = true;
      viewer.row = row({ plan_id: planId, status: "canceled", current_period_end: FUTURE });
      const resolved = resolveEntitlements(viewer.row, NOW);
      expect(resolved.effectivePlanId).toBe(planId);
      renderPricing();
      const card = planId.startsWith("pro") ? "pro" : "craft";
      expect(screen.getByTestId(`pricing-current-plan-${card}`)).toHaveTextContent("Current plan");
    },
  );

  it("marks Founder Lifetime and hides purchase buttons", () => {
    viewer.signedIn = true;
    viewer.row = row({
      plan_id: "founder_lifetime",
      status: "active",
      current_period_end: null,
    });
    const resolved = resolveEntitlements(viewer.row, NOW);
    expect(resolved.effectivePlanId).toBe("founder_lifetime");
    renderPricing();
    expect(screen.getByTestId("pricing-current-plan")).toHaveTextContent("Current plan");
    expect(screen.queryByTestId("pricing-cta-pro-annual")).toBeNull();
    expect(screen.queryByTestId("pricing-cta-pro-footer")).toBeNull();
    expect(screen.queryByTestId("pricing-cta-craft-annual")).toBeNull();
  });

  it.each([
    ["pro_monthly", "expired", "pro"],
    ["pro_annual", "expired", "pro"],
    ["craft_monthly", "expired", "craft"],
    ["craft_annual", "expired", "craft"],
    ["pro_monthly", "paused", "pro"],
    ["pro_annual", "paused", "pro"],
    ["craft_monthly", "paused", "craft"],
    ["craft_annual", "paused", "craft"],
    ["pro_monthly", "unknown_status", "pro"],
    ["craft_annual", "unknown_status", "craft"],
  ] as const)("lets a %s %s customer resubscribe", (planId, status, card) => {
    viewer.signedIn = true;
    viewer.row = row({
      plan_id: planId,
      status: status === "unknown_status" ? "not_a_status" : status,
      current_period_end: FUTURE,
    });
    const resolved = resolveEntitlements(viewer.row, NOW);
    expect(resolved.displayPlanId).toBe(planId);
    expect(resolved.effectivePlanId).toBe("free");
    renderPricing();
    expectLapsedCanResubscribe(card);
  });

  it.each([
    ["pro_monthly", "pro"],
    ["pro_annual", "pro"],
    ["craft_monthly", "craft"],
    ["craft_annual", "craft"],
  ] as const)("lets a canceled %s customer resubscribe after the period ends", (planId, card) => {
    viewer.signedIn = true;
    viewer.row = row({
      plan_id: planId,
      status: "canceled",
      current_period_end: PAST,
    });
    const resolved = resolveEntitlements(viewer.row, NOW);
    expect(resolved.displayPlanId).toBe(planId);
    expect(resolved.effectivePlanId).toBe("free");
    renderPricing();
    expectLapsedCanResubscribe(card);
  });

  it("keeps staff with no paid row on the lifted Pro plan", () => {
    viewer.signedIn = true;
    viewer.isStaff = true;
    viewer.row = null;
    const resolved = resolveEntitlements(null, NOW, { isStaff: true });
    expect(resolved.effectivePlanId).toBe("pro_monthly");
    expect(resolved.displayPlanId).toBe("pro_monthly");
    renderPricing();
    expect(screen.getByTestId("pricing-current-plan-pro")).toHaveTextContent("Current plan");
    expect(screen.queryByTestId("pricing-cta-pro-footer")).toBeNull();
    expect(screen.getByTestId("pricing-cta-craft-annual")).toBeInTheDocument();
  });
});
