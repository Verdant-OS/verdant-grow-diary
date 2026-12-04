/**
 * The phone Quick Log FAB rides above the analytics consent banner.
 *
 * Companion to mobile-shell-consent-banner-clearance.test.tsx: the bottom nav
 * rises by the banner's published height, so the FAB (which sits above the
 * nav) must rise by the same amount or the banner covers it.
 */
import { type ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import { describe, expect, it, vi } from "vitest";
import { ANALYTICS_CONSENT_BANNER_LIFT_CLASS } from "@/lib/analyticsConsentBannerLayout";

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
    entitlement: { isActive: true, effectivePlanId: "free" },
  }),
}));
vi.mock("@/hooks/useAlertsList", () => ({
  useAlertsList: () => ({ alerts: [] }),
}));
vi.mock("@/components/ui/sidebar", () => ({
  SidebarProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  SidebarTrigger: () => null,
}));
vi.mock("@/components/AppSidebar", () => ({ default: () => null }));
vi.mock("@/components/MobileNav", () => ({ default: () => null }));
vi.mock("@/components/AuthStatusIndicator", () => ({ default: () => null }));
vi.mock("@/components/SignOutConfirmDialog", () => ({ default: () => null }));
vi.mock("@/components/VerificationPendingBanner", () => ({ default: () => null }));
vi.mock("@/components/SubscriptionPastDueBanner", () => ({
  SubscriptionPastDueBanner: () => null,
}));
vi.mock("@/components/GlobalSearchDialog", () => ({ default: () => null }));
vi.mock("@/components/LegalFooterLinks", () => ({
  default: () => <div data-testid="legal-footer-links">Terms · Privacy · Refunds</div>,
}));
vi.mock("@/components/QuickLog", () => ({ default: () => null }));
vi.mock("@/components/QuickLogV2Sheet", () => ({ default: () => null }));

import AppShell from "@/components/AppShell";

describe("mobile Quick Log FAB with the consent banner showing", () => {
  it("keeps its 5rem bottom offset and adds the banner's published height", () => {
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Routes>
          <Route path="*" element={<AppShell>{<div>Settings content</div>}</AppShell>} />
        </Routes>
      </MemoryRouter>,
    );
    const fab = screen.getByTestId("mobile-quick-log-fab");
    expect(fab).toHaveClass(
      "fixed",
      "bottom-[calc(5rem+env(safe-area-inset-bottom))]",
      "md:hidden",
      ANALYTICS_CONSENT_BANNER_LIFT_CLASS,
    );
  });
});
