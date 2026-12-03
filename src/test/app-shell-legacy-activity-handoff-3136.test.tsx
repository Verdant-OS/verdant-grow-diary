/**
 * Harvest, Photo, and training handoffs open the legacy Quick Log with their
 * activity. Water, note, and feed stay on Quick Log V2.
 */
import { type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("@/components/QuickLog", () => ({
  default: function MockLegacyQuickLog({
    open,
    prefill,
  }: {
    open: boolean;
    prefill?: { activityId?: string | null } | null;
  }) {
    return open ? (
      <div data-testid="legacy-quick-log" data-activity={prefill?.activityId ?? ""} />
    ) : null;
  },
}));
vi.mock("@/components/QuickLogV2Sheet", () => ({
  default: function MockQuickLogV2Sheet({
    open,
    defaultAction,
  }: {
    open: boolean;
    defaultAction?: string;
  }) {
    return open ? (
      <div data-testid="scoped-quick-log" data-action={defaultAction ?? "note"} />
    ) : null;
  },
}));

import AppShell from "@/components/AppShell";
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";

function Page() {
  return (
    <div>
      <Link to={`/plants/${PLANT_ID}?open=quick-log&type=harvest`}>Harvest handoff</Link>
      <Link to={`/plants/${PLANT_ID}?open=quick-log&type=watering`}>Water handoff</Link>
      <Link to={`/plants/${PLANT_ID}?open=quick-log&type=feeding`}>Feed handoff</Link>
      <Link to={`/plants/${PLANT_ID}?open=quick-log&type=observation`}>Note handoff</Link>
    </div>
  );
}

function renderDashboard() {
  return render(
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
}

describe("legacy activity handoffs (#3136)", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it.each(["harvest", "photo", "training"] as const)(
    "opens legacy Quick Log for a %s prefill",
    async (activityId) => {
      renderDashboard();
      fireEvent(
        window,
        new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
          detail: { plantId: PLANT_ID, activityId },
        }),
      );
      const legacy = await screen.findByTestId("legacy-quick-log");
      expect(legacy).toHaveAttribute("data-activity", activityId);
      expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();
    },
  );

  it("opens legacy Quick Log for a harvest start marker", async () => {
    renderDashboard();
    fireEvent.click(screen.getByRole("link", { name: "Harvest handoff" }));
    const legacy = await screen.findByTestId("legacy-quick-log");
    expect(legacy).toHaveAttribute("data-activity", "harvest");
    expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();
  });

  it.each([
    ["Water handoff", "water"],
    ["Feed handoff", "feed"],
    ["Note handoff", "note"],
  ] as const)("keeps %s on Quick Log V2", async (linkName, action) => {
    renderDashboard();
    fireEvent.click(screen.getByRole("link", { name: linkName }));
    const sheet = await screen.findByTestId("scoped-quick-log");
    expect(sheet).toHaveAttribute("data-action", action);
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });
});
