// The "+" on a Tent page plant row borrows the app's one shared Quick Log. When
// that drawer closes (Cancel, or the close that follows a save), the next Quick
// Log on this tent opens on the whole tent again (Cheek, 2026-12-25).
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";

const TENT_ID = "30000000-0000-4000-8000-000000000001";
const PLANT_ID = "40000000-0000-4000-8000-000000000001";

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
vi.mock("@/hooks/usePlantProfilePhotoSource", () => ({
  usePlantProfilePhotoSource: () => ({ displayUrl: null, isLoading: false, isError: false }),
}));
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
// The real drawer has its own suites; only its scope and close matter here.
vi.mock("@/components/QuickLogV2Sheet", () => ({
  default: ({
    open,
    defaultTargetKey,
    defaultAction,
    onOpenChange,
  }: {
    open: boolean;
    defaultTargetKey: string | null;
    defaultAction?: string;
    onOpenChange: (open: boolean) => void;
  }) =>
    open ? (
      <div
        data-testid="drawer"
        data-target-key={defaultTargetKey ?? ""}
        data-action={defaultAction ?? ""}
      >
        <button type="button" onClick={() => onOpenChange(false)}>
          Close drawer
        </button>
      </div>
    ) : null,
}));

import AppShell from "@/components/AppShell";
import TentPlantGlanceRow from "@/components/TentPlantGlanceRow";
import { buildPlantQuickLogPrefill } from "@/lib/plantQuickLogPrefillRules";

function renderTentRow() {
  render(
    <MemoryRouter initialEntries={[`/tents/${TENT_ID}`]}>
      <Routes>
        <Route
          path="*"
          element={
            <AppShell>
              <TentPlantGlanceRow
                name="Alpha"
                href={`/plants/${PLANT_ID}`}
                status="No logs yet"
                diaryPhotoUrl={null}
                profilePhoto={null}
                quickLogPrefill={buildPlantQuickLogPrefill({
                  plantId: PLANT_ID,
                  plantName: "Alpha",
                  growId: "grow-1",
                  tentId: TENT_ID,
                  tentName: "Veg Alpha",
                })}
                testId="row"
              />
            </AppShell>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(cleanup);

describe("Tent plant row + and the shared Quick Log drawer", () => {
  it("opens on the plant, then goes back to the whole tent once it closes", () => {
    renderTentRow();
    expect(screen.queryByTestId("drawer")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Log for Alpha" }));
    expect(screen.getByTestId("drawer")).toHaveAttribute("data-target-key", `plant:${PLANT_ID}`);
    // It opens on an empty Note: nothing is chosen or saved for the grower.
    expect(screen.getByTestId("drawer")).toHaveAttribute("data-action", "note");

    fireEvent.click(screen.getByRole("button", { name: "Close drawer" }));
    expect(screen.queryByTestId("drawer")).toBeNull();

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));
    expect(screen.getByTestId("drawer")).toHaveAttribute("data-target-key", `tent:${TENT_ID}`);
  });

  it("opens on the same plant again after a close", () => {
    renderTentRow();
    const plus = screen.getByRole("button", { name: "Log for Alpha" });
    fireEvent.click(plus);
    fireEvent.click(screen.getByRole("button", { name: "Close drawer" }));
    fireEvent.click(plus);
    expect(screen.getByTestId("drawer")).toHaveAttribute("data-target-key", `plant:${PLANT_ID}`);
  });
});
