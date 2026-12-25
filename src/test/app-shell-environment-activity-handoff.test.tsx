/**
 * Environment Check handoffs keep the legacy environment editor and its
 * snapshot fields instead of falling through to Quick Log V2's plain Note.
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
    prefill?: { activityId?: string | null; suggestSnapshot?: boolean | null } | null;
  }) {
    return open ? (
      <div
        data-testid="legacy-quick-log"
        data-activity={prefill?.activityId ?? ""}
        data-suggest-snapshot={String(prefill?.suggestSnapshot ?? false)}
      />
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
    <Link to={`/plants/${PLANT_ID}?open=quick-log&type=environment`}>Environment handoff</Link>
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

describe("Environment activity handoffs", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("opens the environment form for Fast Add and AI Doctor snapshot prefills", async () => {
    renderDashboard();
    fireEvent(
      window,
      new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
        detail: {
          plantId: PLANT_ID,
          eventType: "environment",
          activityId: "environment_check",
          suggestSnapshot: true,
        },
      }),
    );
    const legacy = await screen.findByTestId("legacy-quick-log");
    expect(legacy).toHaveAttribute("data-activity", "environment_check");
    expect(legacy).toHaveAttribute("data-suggest-snapshot", "true");
    expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();
  });

  it("opens the environment form for environment-only prefills", async () => {
    renderDashboard();
    fireEvent(
      window,
      new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
        detail: {
          plantId: PLANT_ID,
          eventType: "environment",
          suggestSnapshot: true,
        },
      }),
    );
    const legacy = await screen.findByTestId("legacy-quick-log");
    expect(legacy).toHaveAttribute("data-activity", "environment_check");
    expect(legacy).toHaveAttribute("data-suggest-snapshot", "true");
    expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();
  });

  it("opens the environment form for an environment start marker", async () => {
    renderDashboard();
    fireEvent.click(screen.getByRole("link", { name: "Environment handoff" }));
    const legacy = await screen.findByTestId("legacy-quick-log");
    expect(legacy).toHaveAttribute("data-activity", "environment_check");
    expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();
  });
});
