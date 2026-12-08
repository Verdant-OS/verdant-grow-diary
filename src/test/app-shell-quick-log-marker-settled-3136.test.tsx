/**
 * #3136 review: after the client Link, wait until the marker-stripping
 * replace has committed. Vitest maps `@/lib/react-router-compat` to
 * src/test/helpers/reactRouterCompat.vitest.tsx, a TanStack memory router.
 */
import { type ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "@/lib/react-router-compat";
import { describe, expect, it, vi } from "vitest";

const PLANT_ID = "40000000-0000-4000-8000-000000000099";

vi.mock("@/store/auth", () => ({
  useAuth: () => ({
    user: { id: "user-1", email: "grower@example.com", email_confirmed_at: "2026-07-01" },
    loading: false,
  }),
}));
vi.mock("@/hooks/useRequireAuth", () => ({
  useRequireAuth: () => ({ status: "authenticated" }),
}));
vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => ({
    loading: false,
    entitlement: { isActive: true, effectivePlanId: "pro_monthly" },
  }),
}));
vi.mock("@/hooks/useAlertsList", () => ({ useAlertsList: () => ({ alerts: [] }) }));
vi.mock("@/components/ui/sidebar", () => ({
  SidebarProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  SidebarTrigger: () => null,
}));
vi.mock("@/components/AppSidebar", () => ({ default: () => null }));
vi.mock("@/components/MobileNav", () => ({ default: () => null }));
vi.mock("@/components/GlobalFastAddButton", () => ({ default: () => null }));
vi.mock("@/components/AuthStatusIndicator", () => ({ default: () => null }));
vi.mock("@/components/SignOutConfirmDialog", () => ({ default: () => null }));
vi.mock("@/components/VerificationPendingBanner", () => ({ default: () => null }));
vi.mock("@/components/SubscriptionPastDueBanner", () => ({
  SubscriptionPastDueBanner: () => null,
}));
vi.mock("@/components/GlobalSearchDialog", () => ({ default: () => null }));
vi.mock("@/components/LegalFooterLinks", () => ({ default: () => null }));
vi.mock("@/components/QuickLog", () => ({ default: () => null }));
vi.mock("@/components/QuickLogV2Sheet", () => ({
  default: function MockQuickLogV2Sheet({
    open,
    defaultTargetKey,
  }: {
    open: boolean;
    defaultTargetKey?: string | null;
  }) {
    return open ? (
      <div data-testid="scoped-quick-log" data-target-key={defaultTargetKey ?? ""} />
    ) : null;
  },
}));

import AppShell from "@/components/AppShell";

function Page() {
  const location = useLocation();
  return (
    <div>
      <span data-testid="current-search">{location.search}</span>
      <Link to={`/plants/${PLANT_ID}?open=quick-log`}>Open plant quick log</Link>
    </div>
  );
}

describe("marker strip has settled (#3136)", () => {
  it("leaves the sheet open on the stripped plant url", async () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="*"
            element={
              <AppShell>
                <Page />
              </AppShell>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("link", { name: "Open plant quick log" }));

    await waitFor(() => {
      expect(screen.getByTestId("current-search").textContent ?? "").not.toContain("open=quick-log");
      expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
        "data-target-key",
        `plant:${PLANT_ID}`,
      );
    });
  });
});
