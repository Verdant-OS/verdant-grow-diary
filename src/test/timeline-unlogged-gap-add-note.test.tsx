/**
 * "Add note" on a Timeline "N days unlogged" line, inside the real app shell:
 * it opens the existing Quick Log sheet on a plain note, on the plant the list
 * is limited to, and brings no text. The sheet itself is a stand-in here; its
 * own tests cover the Reading time field and the save. All rows are synthetic.
 */
import { type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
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
vi.mock("@/components/QuickLog", () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="legacy-quick-log" /> : null),
}));
vi.mock("@/components/QuickLogV2Sheet", () => ({
  default: (props: {
    open: boolean;
    defaultAction?: string;
    defaultTargetKey?: string | null;
    seedNote?: string | null;
  }) =>
    props.open ? (
      <div
        data-testid="quick-log-sheet"
        data-action={props.defaultAction}
        data-target={props.defaultTargetKey ?? "none"}
        data-seed-note={props.seedNote ?? "none"}
      />
    ) : null,
}));

import AppShell from "@/components/AppShell";
import TimelineUnloggedGap from "@/components/TimelineUnloggedGap";

function renderLine(plantId: string | null) {
  render(
    <MemoryRouter initialEntries={["/timeline"]}>
      <Routes>
        <Route
          path="*"
          element={
            <AppShell>
              <ul>
                <TimelineUnloggedGap
                  gap={{ days: 4, label: "4 days unlogged" }}
                  plantId={plantId}
                />
              </ul>
            </AppShell>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Add note on an unlogged-gap line", () => {
  it.each([
    ["the whole diary", null, "none"],
    ["one plant", PLANT_ID, `plant:${PLANT_ID}`],
  ])("opens Quick Log on an empty note from %s", async (_name, plantId, target) => {
    renderLine(plantId);
    expect(screen.queryByTestId("quick-log-sheet")).not.toBeInTheDocument();

    fireEvent.click(await screen.findByRole("button", { name: "Add note, 4 days unlogged" }));

    const sheet = await screen.findByTestId("quick-log-sheet");
    expect(sheet).toHaveAttribute("data-action", "note");
    expect(sheet).toHaveAttribute("data-target", target);
    expect(sheet).toHaveAttribute("data-seed-note", "none");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });
});
