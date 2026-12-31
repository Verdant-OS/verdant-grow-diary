import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VERDANT_HERO } from "@/constants/verdantPositioningCopy";
import { RootEntrySignedInSessionMarkerRules } from "@/lib/rootEntrySignedInSessionMarkerRules";

const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  loading: true,
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: authState.user, loading: authState.loading }),
}));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => undefined }));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent: vi.fn() }));
vi.mock("@/components/LeadCaptureForm", () => ({ default: () => null }));
vi.mock("@/components/LandingAuthedOnboardingBridge", () => ({ default: () => null }));
vi.mock("@/components/AppShell", () => ({
  default: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/pages/Dashboard", () => ({ default: () => <h1>Private dashboard</h1> }));

import RootEntry from "@/components/RootEntry";
import { MemoryRouter } from "@/lib/react-router-compat";

const HERO = VERDANT_HERO.headline;
const START_FREE = VERDANT_HERO.primaryCtaLabel;

function renderHome() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <RootEntry />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  authState.user = null;
  authState.loading = true;
  window.sessionStorage.clear();
  document.documentElement.setAttribute(
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE,
  );
});

afterEach(() => {
  window.sessionStorage.clear();
  document.documentElement.removeAttribute(
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
  );
});

describe("stale homepage session marker", () => {
  it("shows the hero and clears the pending flag when auth resolves signed out", () => {
    window.sessionStorage.setItem(
      RootEntrySignedInSessionMarkerRules.IDENTITY_STORAGE_KEY,
      "stale-grower",
    );

    const view = renderHome();
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    expect(screen.queryByRole("heading", { name: HERO })).toBeNull();

    authState.loading = false;
    authState.user = null;
    view.rerender(
      <MemoryRouter initialEntries={["/"]}>
        <RootEntry />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: HERO })).toHaveTextContent(HERO);
    expect(screen.getAllByRole("link", { name: START_FREE }).length).toBeGreaterThan(0);
    expect(
      document.documentElement.getAttribute(
        RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
      ),
    ).toBeNull();
  });
});
