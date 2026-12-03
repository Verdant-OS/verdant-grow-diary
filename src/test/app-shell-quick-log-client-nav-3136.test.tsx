/**
 * #3136 P1: a client navigation into ?open=quick-log must leave Quick Log V2
 * open, and a prefill open must still close on the next unrelated navigation.
 */
import { type ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import { beforeEach, describe, expect, it, vi } from "vitest";

const PLANT_ID = "40000000-0000-4000-8000-000000000099";
const TENT_ID = "30000000-0000-4000-8000-000000000099";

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
    defaultAction,
  }: {
    open: boolean;
    defaultTargetKey?: string | null;
    defaultAction?: string;
  }) {
    return open ? (
      <div
        data-testid="scoped-quick-log"
        data-target-key={defaultTargetKey ?? ""}
        data-action={defaultAction ?? "note"}
      />
    ) : null;
  },
}));

import AppShell from "@/components/AppShell";
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";

function Page() {
  return (
    <div>
      <Link to={`/plants/${PLANT_ID}?open=quick-log`}>Open plant quick log</Link>
      <Link to="/settings">Leave tent</Link>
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

describe("AppShell client navigation into ?open=quick-log (#3136)", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("keeps Quick Log V2 open after a Link to a marked plant url", async () => {
    renderDashboard();
    expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Open plant quick log" }));

    const sheet = await screen.findByTestId("scoped-quick-log");
    expect(sheet).toHaveAttribute("data-target-key", `plant:${PLANT_ID}`);
    expect(screen.queryByTestId("scoped-quick-log")).toBeInTheDocument();
  });

  it("closes the sheet on the next navigation after a prefill open", async () => {
    renderDashboard();
    fireEvent(
      window,
      new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
        detail: { plantId: PLANT_ID, note: "Check the leaves." },
      }),
    );
    expect(await screen.findByTestId("scoped-quick-log")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Leave tent" }));

    await waitFor(() => {
      expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();
    });
  });

  it("keeps a tent-only prefill on a tent target", async () => {
    renderDashboard();
    fireEvent(
      window,
      new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
        detail: { tentId: TENT_ID, eventType: "watering" },
      }),
    );
    const sheet = await screen.findByTestId("scoped-quick-log");
    expect(sheet).toHaveAttribute("data-target-key", `tent:${TENT_ID}`);
    expect(sheet).toHaveAttribute("data-action", "water");
  });
});
