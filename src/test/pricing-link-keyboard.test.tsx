import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import { trackPricingEvent } from "@/lib/pricingAnalytics";
import Pricing from "@/pages/Pricing";

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: null, session: null, loading: false, signOut: vi.fn() }),
}));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => {} }));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent: vi.fn() }));
vi.mock("@/lib/funnelAnalytics", () => ({ trackFunnelEvent: vi.fn() }));
vi.mock("@/hooks/usePaddleCheckout", () => ({
  usePaddleCheckout: () => ({ openCheckout: vi.fn(), loading: false, environment: "unavailable" }),
}));
vi.mock("@/hooks/useStripeCheckout", () => ({
  useStripeCheckout: () => ({ startStripeCheckout: vi.fn(), loading: false }),
}));

function renderPricing(path = "/pricing") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Pricing />
    </MemoryRouter>,
  );
  const home = screen.getByRole("link", { name: "Back to home" });
  const free = screen.getAllByRole("link", { name: "Start Free" });
  expect(free).toHaveLength(2);
  return { home, free };
}

describe("public Pricing navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(["Back to home", "plan card", "footer"])(
    "offers one keyboard stop for %s",
    async (label) => {
      const user = userEvent.setup();
      const { home, free } = renderPricing();
      expect(home).toHaveAttribute("href", "/");
      const link = label === "Back to home" ? home : free[label === "plan card" ? 0 : 1];
      expect(link).toBeInstanceOf(HTMLAnchorElement);
      expect(link.tabIndex).toBe(0);
      expect(link.querySelector("button, a")).toBeNull();
      link.focus();
      expect(link).toHaveFocus();
      await user.tab();
      expect(link.contains(document.activeElement)).toBe(false);
    },
  );

  it.each([
    ["/pricing", "pricing_page"],
    ["/pricing?utm_source=landing_page", "pricing_page"],
    ["/pricing?utm_source=landing_page&utm_medium=owned&utm_campaign=paid_launch", "landing_page"],
  ])("keeps both signup destinations for %s", (path, source) => {
    const query = "utm_source=" + source + "&utm_medium=owned&utm_campaign=paid_launch";
    const { free } = renderPricing(path);
    for (const link of free) {
      expect(link).toHaveAttribute("href", "/auth?mode=signup&" + query);
    }
  });

  it.each(["Enter", "click"])(
    "tracks one event with the original source for each %s",
    async (action) => {
      const user = userEvent.setup();
      const { free } = renderPricing();
      for (const [index, link] of free.entries()) {
        // Only Pricing is mounted. Let the in-memory router handle the click normally.
        vi.mocked(trackPricingEvent).mockClear();
        if (action === "Enter") {
          link.focus();
          await user.keyboard("{Enter}");
        } else {
          await user.click(link);
        }
        const freeClicks = vi
          .mocked(trackPricingEvent)
          .mock.calls.filter(([event]) => event === "pricing_cta_free_clicked");
        expect(freeClicks).toEqual([
          index === 0
            ? ["pricing_cta_free_clicked"]
            : ["pricing_cta_free_clicked", { source: "footer" }],
        ]);
      }
    },
  );
});
