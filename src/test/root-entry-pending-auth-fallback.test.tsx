import { act, render, screen } from "@testing-library/react";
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
const AUTH_TOKEN_KEY = "sb-knkwiiywfkbqznbxwqfh-auth-token";

function renderHome() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <RootEntry />
    </MemoryRouter>,
  );
}

function pendingFlag() {
  return document.documentElement.getAttribute(
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  authState.user = null;
  authState.loading = true;
  window.sessionStorage.clear();
  window.sessionStorage.setItem(
    AUTH_TOKEN_KEY,
    JSON.stringify({ access_token: "persisted-session-token", user: { id: "grower-1" } }),
  );
  document.documentElement.setAttribute(
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE,
  );
});

afterEach(() => {
  vi.useRealTimers();
  window.sessionStorage.clear();
  document.documentElement.removeAttribute(
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
  );
});

describe("pending homepage auth fallback", () => {
  it("keeps Loading until the bound, then shows the hero and releases the flag", () => {
    renderHome();

    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    expect(screen.queryByRole("heading", { name: HERO })).toBeNull();
    expect(pendingFlag()).toBe(RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE);

    act(() => {
      vi.advanceTimersByTime(RootEntrySignedInSessionMarkerRules.PENDING_AUTH_FALLBACK_MS - 1);
    });

    expect(screen.queryByRole("heading", { name: HERO })).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    expect(pendingFlag()).toBe(RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE);

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(screen.getByRole("heading", { name: HERO })).toHaveTextContent(HERO);
    expect(screen.getAllByRole("link", { name: START_FREE }).length).toBeGreaterThan(0);
    expect(pendingFlag()).toBeNull();
  });

  it("routes to the app when auth resolves signed in after the fallback", async () => {
    const view = renderHome();

    act(() => {
      vi.advanceTimersByTime(RootEntrySignedInSessionMarkerRules.PENDING_AUTH_FALLBACK_MS);
    });
    expect(screen.getByRole("heading", { name: HERO })).toHaveTextContent(HERO);

    vi.useRealTimers();
    authState.loading = false;
    authState.user = { id: "grower-1" };
    view.rerender(
      <MemoryRouter initialEntries={["/"]}>
        <RootEntry />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Private dashboard" })).toHaveTextContent(
      "Private dashboard",
    );
    expect(screen.queryByRole("heading", { name: HERO })).toBeNull();
  });

  it("does not release the pending flag while a signed-in user is present", async () => {
    vi.useRealTimers();
    authState.loading = false;
    authState.user = { id: "grower-1" };
    renderHome();

    expect(await screen.findByRole("heading", { name: "Private dashboard" })).toHaveTextContent(
      "Private dashboard",
    );
    expect(screen.queryByRole("heading", { name: HERO })).toBeNull();
    expect(pendingFlag()).toBe(RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE);

    await new Promise((resolve) => {
      window.setTimeout(resolve, RootEntrySignedInSessionMarkerRules.PENDING_AUTH_FALLBACK_MS);
    });

    expect(pendingFlag()).toBe(RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE);
    expect(screen.queryByRole("heading", { name: HERO })).toBeNull();
  });

  it("clears the fallback timer on unmount", () => {
    const view = renderHome();
    view.unmount();

    act(() => {
      vi.advanceTimersByTime(RootEntrySignedInSessionMarkerRules.PENDING_AUTH_FALLBACK_MS);
    });

    expect(pendingFlag()).toBe(RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE);
  });
});
