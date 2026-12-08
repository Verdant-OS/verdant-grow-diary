/**
 * Reviewer C P2-3 on #3137 (b03c8649): the public starter's watering handoff
 * reaches Quick Log V2 with its volume and its exact draft revision. Without
 * the revision the sheet can never consume the starter after a save; without
 * the volume the grower re-types what they already entered.
 */
import { type ReactNode } from "react";
import { act, render, screen } from "@testing-library/react";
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
vi.mock("@/components/QuickLog", () => ({ default: () => null }));
vi.mock("@/components/QuickLogV2Sheet", () => ({
  default: function MockQuickLogV2Sheet(props: {
    open: boolean;
    defaultAction?: string;
    defaultTargetKey?: string | null;
    seedWaterVolumeMl?: number | null;
    starterDraftId?: string | null;
    starterDraftUpdatedAt?: string | null;
  }) {
    return props.open ? (
      <div
        data-testid="scoped-quick-log"
        data-action={props.defaultAction ?? ""}
        data-target={props.defaultTargetKey ?? ""}
        data-volume={String(props.seedWaterVolumeMl ?? "")}
        data-starter-id={props.starterDraftId ?? ""}
        data-starter-updated-at={props.starterDraftUpdatedAt ?? ""}
      />
    ) : null;
  },
}));

import AppShell from "@/components/AppShell";
import { mapDraftToQuickLogPrefill } from "@/lib/publicQuickLogHandoffRules";
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";

describe("public starter watering handoff into Quick Log V2", () => {
  it("passes the starter volume and the reviewed draft revision to the sheet", async () => {
    window.sessionStorage.clear();
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="*" element={<AppShell>{null}</AppShell>} />
        </Routes>
      </MemoryRouter>,
    );
    const prefill = mapDraftToQuickLogPrefill({
      draft: {
        v: 1,
        id: "starter-1",
        createdAt: "2026-11-29T00:00:00.000Z",
        updatedAt: "2026-11-29T00:30:00.000Z",
        plantNickname: "Plant",
        stage: "",
        logType: "watering",
        note: "",
        wateringVolumeMl: 350,
        attribution: {},
      },
      match: {
        kind: "only-plant",
        plant: { id: PLANT_ID, name: "Plant", growId: "grow-1", tentId: "tent-1" },
        eligibleCount: 1,
      },
    });
    act(() => {
      window.dispatchEvent(new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, { detail: prefill }));
    });
    const sheet = await screen.findByTestId("scoped-quick-log");
    expect(sheet).toHaveAttribute("data-action", "water");
    expect(sheet).toHaveAttribute("data-target", `plant:${PLANT_ID}`);
    expect(sheet).toHaveAttribute("data-volume", "350");
    expect(sheet).toHaveAttribute("data-starter-id", "starter-1");
    expect(sheet).toHaveAttribute("data-starter-updated-at", "2026-11-29T00:30:00.000Z");
  });
});
