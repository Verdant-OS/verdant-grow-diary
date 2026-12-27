/**
 * Pricing applies a `?plan=` that becomes readable after the page has mounted.
 *
 * Seen on the live site on 2026-12-27: `/billing/pro_monthly` ended at
 * `/pricing?plan=pro_monthly` with the Annual toggle on and the annual price
 * showing. During an in-app redirect the router hooks report the page being
 * left until the navigation resolves (src/lib/routerCommittedLocation.ts), so
 * Pricing can render once without the plan. The toggle was read only then.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { MemoryRouter, Outlet, useLocation, useNavigate } from "@/lib/react-router-compat";

const { openCheckout, trackPricingEvent } = vi.hoisted(() => ({
  openCheckout: vi.fn(),
  trackPricingEvent: vi.fn(),
}));

vi.mock("@/hooks/usePaddleCheckout", () => ({
  usePaddleCheckout: () => ({
    openCheckout,
    loading: false,
    environment: "live",
    unavailableMessage: null,
    blockedReason: null,
    blockedReasonCode: null,
    dismissBlocked: vi.fn(),
  }),
}));
vi.mock("@/config/checkoutProvider", () => ({ PRO_CHECKOUT_PROVIDER: "paddle" }));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => {} }));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent }));
vi.mock("@/lib/funnelAnalytics", () => ({ trackFunnelEvent: vi.fn() }));

import LegacyBillingRedirect from "@/pages/LegacyBillingRedirect";
import Pricing from "@/pages/Pricing";

/** One link per search string, plus the search string the page can read now. */
function TestLinks({ searches }: { searches: readonly string[] }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <div>
      <output data-testid="search">{search}</output>
      {searches.map((target) => (
        <button key={target} type="button" onClick={() => navigate(`/pricing${target}`)}>
          {`Go to ${target || "no plan"}`}
        </button>
      ))}
    </div>
  );
}

const SEARCHES = [
  "",
  "?plan=pro_monthly",
  "?plan=pro_annual",
  "?plan=craft_monthly",
  "?plan=founder_lifetime",
];

function renderPricing(initialSearch: string) {
  render(
    <MemoryRouter initialEntries={[`/pricing${initialSearch}`]}>
      <TestLinks searches={SEARCHES} />
      <Pricing />
    </MemoryRouter>,
  );
}

/** Navigate in the app and wait until the page can read the new search string. */
async function goTo(search: string) {
  fireEvent.click(screen.getByRole("button", { name: `Go to ${search || "no plan"}` }));
  await waitFor(() => expect(screen.getByTestId("search").textContent).toBe(search));
}

function expectBilling(period: "monthly" | "annual") {
  expect(screen.getByTestId("billing-toggle")).toHaveAttribute(
    "aria-checked",
    String(period === "annual"),
  );
  expect(screen.getByTestId(`pricing-cta-pro-${period}`)).toBeInTheDocument();
}

describe("Pricing with a plan that arrives after mount", () => {
  beforeEach(() => {
    openCheckout.mockClear();
    trackPricingEvent.mockClear();
  });
  afterEach(cleanup);

  it("shows Monthly after the real /billing/pro_monthly redirect", async () => {
    const rootRoute = createRootRoute({ component: Outlet });
    const router = createRouter({
      routeTree: rootRoute.addChildren([
        createRoute({
          getParentRoute: () => rootRoute,
          path: "/billing/$plan",
          component: LegacyBillingRedirect,
        }),
        createRoute({ getParentRoute: () => rootRoute, path: "/pricing", component: Pricing }),
      ]),
      history: createMemoryHistory({ initialEntries: ["/billing/pro_monthly"] }),
    });
    render(<RouterProvider router={router as never} />);

    await waitFor(() =>
      expect(document.querySelector("main")).toHaveAttribute(
        "data-preselected-plan",
        "pro_monthly",
      ),
    );
    expectBilling("monthly");
    expect(openCheckout).not.toHaveBeenCalled();
  });

  it.each(["?plan=pro_monthly", "?plan=craft_monthly"])(
    "switches to Monthly when %s arrives",
    async (search) => {
      renderPricing("");
      expectBilling("annual");
      await goTo(search);
      expectBilling("monthly");
    },
  );

  it("sends the late plan to checkout only when the grower clicks", async () => {
    renderPricing("");
    await goTo("?plan=pro_monthly");
    expect(openCheckout).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("pricing-cta-pro-monthly"));
    expect(openCheckout).toHaveBeenCalledTimes(1);
    expect(openCheckout.mock.calls[0][0]).toMatchObject({ priceId: "pro_monthly" });
  });

  it("does not record a plan link as a toggle click", async () => {
    renderPricing("");
    await goTo("?plan=pro_monthly");
    expectBilling("monthly");
    expect(trackPricingEvent.mock.calls.map(([name]) => name)).not.toContain(
      "pricing_billing_toggle",
    );
  });

  it("keeps the grower's own toggle after a late plan was applied", async () => {
    renderPricing("");
    await goTo("?plan=pro_monthly");
    expectBilling("monthly");
    fireEvent.click(screen.getByTestId("billing-toggle"));
    expectBilling("annual");
  });

  it("applies each new plan, and keeps the current one when the plan is dropped", async () => {
    renderPricing("?plan=pro_annual");
    expectBilling("annual");
    await goTo("?plan=pro_monthly");
    expectBilling("monthly");
    await goTo("");
    expectBilling("monthly");
    await goTo("?plan=pro_annual");
    expectBilling("annual");
  });

  it("stays on Annual for a plan that is not sold", async () => {
    renderPricing("");
    await goTo("?plan=founder_lifetime");
    expectBilling("annual");
  });
});
