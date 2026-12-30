import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VERDANT_HERO } from "@/constants/verdantPositioningCopy";
import { RootEntrySignedInSessionMarkerRules } from "@/lib/rootEntrySignedInSessionMarkerRules";

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    HeadContent: () => null,
    Scripts: () => null,
  };
});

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
import { RootDocument } from "@/routes/__root";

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

function marketingCtas() {
  return {
    hero: screen.queryByRole("heading", { name: HERO }),
    startFree: screen.queryAllByRole("link", { name: START_FREE }),
    signIn: screen.queryByTestId("landing-signin-cta-header"),
  };
}

beforeEach(() => {
  authState.user = null;
  authState.loading = true;
  window.sessionStorage.clear();
});

afterEach(() => {
  window.sessionStorage.clear();
});

describe("signed-in homepage session marker", () => {
  it("shows a neutral loader and no marketing CTAs while a persisted session is unresolved", () => {
    window.sessionStorage.setItem(
      AUTH_TOKEN_KEY,
      JSON.stringify({ access_token: "persisted-session-token", user: { id: "grower-1" } }),
    );

    renderHome();

    const ctas = marketingCtas();
    expect(ctas.hero).toBeNull();
    expect(ctas.startFree).toHaveLength(0);
    expect(ctas.signIn).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
  });

  it("keeps the public hero when the tab has no persisted session", () => {
    renderHome();

    const ctas = marketingCtas();
    expect(ctas.hero).toHaveTextContent(HERO);
    expect(ctas.startFree.length).toBeGreaterThan(0);
    expect(ctas.signIn).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(document.querySelector("[data-root-entry-surface='landing']")).toBeTruthy();
  });

  it("keeps the hero H1 in the server HTML even when a session marker exists in the tab", () => {
    window.sessionStorage.setItem(
      AUTH_TOKEN_KEY,
      JSON.stringify({ access_token: "persisted-session-token", user: { id: "grower-1" } }),
    );

    const shell = renderToString(
      <MemoryRouter initialEntries={["/"]}>
        <RootEntry />
      </MemoryRouter>,
    );
    const doc = new DOMParser().parseFromString(shell, "text/html");

    expect(doc.querySelector("h1")?.textContent).toBe(HERO);
    expect(shell).toContain(START_FREE);
    expect(shell).not.toContain("Loading…");
  });

  it("keeps the hero in the root document and hides it only after the session guard runs", async () => {
    window.sessionStorage.setItem(
      AUTH_TOKEN_KEY,
      JSON.stringify({ access_token: "persisted-session-token", user: { id: "grower-1" } }),
    );
    window.history.replaceState({}, "", "/");

    const shell = renderToString(
      <RootDocument>
        <h1>{HERO}</h1>
        <div data-root-entry-surface="landing">
          <a href="/auth?mode=signup">{START_FREE}</a>
        </div>
      </RootDocument>,
    );
    const doc = new DOMParser().parseFromString(shell, "text/html");
    expect(doc.querySelector("h1")?.textContent).toBe(HERO);
    expect(shell).toContain(START_FREE);
    expect(
      doc.getElementById(RootEntrySignedInSessionMarkerRules.PENDING_ELEMENT_ID)?.textContent,
    ).toBe("");

    const guard = [...doc.querySelectorAll("script")].find((script) =>
      (script.textContent ?? "").includes("sessionStorage"),
    );
    const pendingScript = [...doc.querySelectorAll("script")].find((script) =>
      (script.textContent ?? "").includes("MutationObserver"),
    );
    expect(guard?.textContent).toBeTruthy();
    expect(pendingScript?.textContent).toBeTruthy();
    document.documentElement.removeAttribute(
      RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
    );
    document.getElementById(RootEntrySignedInSessionMarkerRules.PENDING_ELEMENT_ID)?.remove();
    const pendingHost = document.createElement("div");
    pendingHost.id = RootEntrySignedInSessionMarkerRules.PENDING_ELEMENT_ID;
    document.body.appendChild(pendingHost);
    const landing = document.createElement("div");
    landing.setAttribute("data-root-entry-surface", "landing");
    document.body.appendChild(landing);
    new Function(guard?.textContent ?? "")();
    new Function(pendingScript?.textContent ?? "")();
    expect(
      document.documentElement.getAttribute(
        RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
      ),
    ).toBe(RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE);
    expect(pendingHost.childNodes.length).toBe(0);
    expect(pendingHost.textContent).toBe("");
    expect(doc.querySelector("style")?.textContent ?? "").toContain(
      RootEntrySignedInSessionMarkerRules.PENDING_LABEL,
    );
    expect(doc.querySelector("style")?.textContent ?? "").toContain(
      RootEntrySignedInSessionMarkerRules.PENDING_ELEMENT_ID,
    );
    landing.remove();
    await Promise.resolve();
    expect(pendingHost.childNodes.length).toBe(0);
    expect(
      document.documentElement.getAttribute(
        RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
      ),
    ).toBeNull();
    pendingHost.remove();
  });

  it("flags a signed-in homepage visit before paint and leaves other paths alone", () => {
    window.sessionStorage.setItem(
      RootEntrySignedInSessionMarkerRules.IDENTITY_STORAGE_KEY,
      "grower-1",
    );
    const script = RootEntrySignedInSessionMarkerRules.earlyGuardScript();

    window.history.replaceState({}, "", "/");
    document.documentElement.removeAttribute(
      RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
    );
    // The guard is a blocking head script. Running it is the behavior under test.
    new Function(script)();
    expect(
      document.documentElement.getAttribute(
        RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
      ),
    ).toBe(RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE);

    window.history.replaceState({}, "", "/pricing");
    document.documentElement.removeAttribute(
      RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
    );
    new Function(script)();
    expect(
      document.documentElement.getAttribute(
        RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
      ),
    ).toBeNull();
  });
});
