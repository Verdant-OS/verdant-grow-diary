import { act } from "@testing-library/react";
import type { ReactNode } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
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

const AUTH_TOKEN_KEY = "sb-knkwiiywfkbqznbxwqfh-auth-token";

function homeDocument() {
  return (
    <RootDocument>
      <MemoryRouter initialEntries={["/"]}>
        <RootEntry />
      </MemoryRouter>
    </RootDocument>
  );
}

function runInlineGuards() {
  for (const script of [...document.querySelectorAll("script")]) {
    const source = script.textContent ?? "";
    if (source.includes("sessionStorage") || source.includes("MutationObserver")) {
      new Function(source)();
    }
  }
}

beforeEach(() => {
  authState.user = null;
  authState.loading = true;
  window.sessionStorage.clear();
  window.history.replaceState({}, "", "/");
});

afterEach(() => {
  window.sessionStorage.clear();
  document.documentElement.removeAttribute(
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
  );
});

describe("signed-in homepage hydration", () => {
  it("hydrates the server document with a session marker and does not replace the root", async () => {
    window.sessionStorage.setItem(
      AUTH_TOKEN_KEY,
      JSON.stringify({ access_token: "persisted-session-token", user: { id: "grower-1" } }),
    );

    const html = renderToString(homeDocument());
    const parsed = new DOMParser().parseFromString(html, "text/html");
    document.documentElement.replaceWith(document.importNode(parsed.documentElement, true));
    runInlineGuards();

    const htmlRoot = document.documentElement;
    const body = document.body;
    const pending = document.getElementById(RootEntrySignedInSessionMarkerRules.PENDING_ELEMENT_ID);
    const heading = document.querySelector("h1");
    expect(pending).toBeTruthy();
    expect(pending?.childNodes.length).toBe(0);
    expect(heading?.textContent).toBe(VERDANT_HERO.headline);
    expect(
      document.documentElement.getAttribute(
        RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
      ),
    ).toBe(RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_VALUE);

    const recoverable = vi.fn();
    const errors: string[] = [];
    const consoleError = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
    });
    let root: Root | undefined;
    await act(async () => {
      root = hydrateRoot(document, homeDocument(), { onRecoverableError: recoverable });
    });

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors.join("\n")).not.toMatch(/418|hydrat/i);
    expect(document.documentElement).toBe(htmlRoot);
    expect(document.body).toBe(body);
    expect(document.getElementById(RootEntrySignedInSessionMarkerRules.PENDING_ELEMENT_ID)).toBe(
      pending,
    );
    expect(pending?.childNodes.length).toBe(0);

    await act(async () => {
      root?.unmount();
    });
    consoleError.mockRestore();
  });
});
