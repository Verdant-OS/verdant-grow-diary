import { act, render, within } from "@testing-library/react";
import type { ComponentType, ReactNode } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

// Vitest does not run the Start compiler. Select each build target while
// retaining the real route, AuthProvider, Landing and React hydration.
const fixture = vi.hoisted(() => ({
  browser: false,
  getSession: vi.fn(),
  track: vi.fn(),
  onboarding: vi.fn(() => null),
}));
vi.mock("@tanstack/react-start", () => ({
  createIsomorphicFn: () => ({
    server: (server: () => ComponentType) => ({
      client: (client: () => ComponentType) => () => (fixture.browser ? client() : server()),
    }),
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: fixture.getSession,
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
  },
}));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent: fixture.track }));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => undefined }));
vi.mock("@/components/LeadCaptureForm", () => ({ default: () => null }));
vi.mock("@/components/LandingAuthedOnboardingBridge", () => ({ default: fixture.onboarding }));
vi.mock("@/components/AppShell", () => ({
  default: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/pages/Dashboard", () => ({ default: () => <h1>Private dashboard</h1> }));

const cachedSession = { access_token: "fixture-cached-session", user: { id: "cached-grower" } };

function barrier() {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { pending, release };
}

// The original document can differ from the current location after client navigation.
function documentStartedAt(path: string | null) {
  fixture.browser = true;
  vi.stubGlobal("performance", {
    now: performance.now.bind(performance),
    getEntriesByType: (type: string) =>
      type === "navigation" && path !== null
        ? [{ name: path.startsWith("/") ? new URL(path, location.origin).href : path }]
        : [],
  });
}

async function page() {
  const { AuthProvider } = await import("@/store/auth");
  const { MemoryRouter } = await import("@/lib/react-router-compat");
  const { Route } = await import("@/routes/index");
  const Entry = Route.options.component!;
  return {
    preload: Entry.preload,
    element: (
      <MemoryRouter initialEntries={["/"]}>
        <AuthProvider>
          <Entry />
        </AuthProvider>
      </MemoryRouter>
    ),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock("@/pages/Landing");
  vi.resetModules();
  vi.restoreAllMocks();
  fixture.getSession.mockReset();
  fixture.onboarding.mockClear();
  fixture.track.mockClear();
  fixture.browser = false;
  window.sessionStorage.removeItem("verdant:auth:last-resolved-identity:v1");
});

it.each([
  { session: "signed out", cached: false, immediate: false },
  { session: "delayed cached sign-in", cached: true, immediate: false },
  { session: "immediate cached sign-in", cached: true, immediate: true },
])(
  "preserves the server page across a slow Landing import and session restore ($session)",
  async ({ cached, immediate }) => {
    const container = document.createElement("div");
    container.innerHTML = renderToString((await page()).element);
    document.body.appendChild(container);
    const view = within(container);
    const heading = view.getByRole("heading", { level: 1 });
    const signIn = view.getByTestId("landing-signin-cta-header");
    const assertPublic = () => {
      expect(view.getByRole("heading", { level: 1 })).toBe(heading);
      expect(view.getByTestId("landing-signin-cta-header")).toBe(signIn);
      expect(signIn).toHaveAttribute("href", "/auth");
      expect(view.queryByText("Open dashboard")).toBeNull();
      expect(view.queryByRole("status")).toBeNull();
      for (const href of ["/quick-log", "/guides", "/help"]) {
        expect(container.querySelector(`a[href="${href}"]`)).toBeVisible();
      }
    };

    // A fresh browser route must await the actual public module. The
    // provider starts with a null session and restores it after mount.
    vi.resetModules();
    documentStartedAt("/?source=search");
    const client = await page();
    const download = barrier();
    const restore = barrier();
    const request = vi.fn(async () => {
      await download.pending;
      return vi.importActual<typeof import("@/pages/Landing")>("@/pages/Landing");
    });
    vi.doMock("@/pages/Landing", request);
    fixture.getSession.mockImplementation(async () => {
      if (!immediate) await restore.pending;
      return { data: { session: cached ? cachedSession : null }, error: null };
    });
    const recoverable = vi.fn();
    const errors = vi.spyOn(console, "error");
    let root: Root | undefined;
    try {
      let ready = false;
      const preload = Promise.resolve(client.preload?.()).then(() => {
        ready = true;
      });
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      expect(ready).toBe(false);
      assertPublic();
      expect(fixture.getSession).not.toHaveBeenCalled();
      expect(fixture.track).not.toHaveBeenCalled();

      await act(async () => {
        download.release();
        await preload;
        root = hydrateRoot(container, client.element, { onRecoverableError: recoverable });
      });
      expect(fixture.getSession).toHaveBeenCalledTimes(1);
      if (!immediate) {
        assertPublic();
        expect(fixture.track).not.toHaveBeenCalled();
        await act(async () => restore.release());
      }
      if (cached) {
        expect(await view.findByRole("heading", { name: "Private dashboard" })).toBeVisible();
        expect(signIn).not.toBeInTheDocument();
        expect(fixture.track).not.toHaveBeenCalled();
      } else {
        assertPublic();
        expect(fixture.track).toHaveBeenCalledTimes(1);
        expect(fixture.track).toHaveBeenCalledWith("landing_page_view", expect.anything());
        expect(view.queryByText("Private dashboard")).toBeNull();
      }
      expect(fixture.onboarding).not.toHaveBeenCalled();
      expect(recoverable).not.toHaveBeenCalled();
      expect(errors.mock.calls.flat().join(" ")).not.toMatch(/hydrat|did not match/i);
    } finally {
      download.release();
      restore.release();
      await act(async () => root?.unmount());
      container.remove();
    }
  },
);

it("skips the Landing download on a signed-in navigation from onboarding", async () => {
  documentStartedAt("/onboarding");
  fixture.getSession.mockResolvedValue({ data: { session: cachedSession }, error: null });
  const { AuthProvider, useAuth } = await import("@/store/auth");
  const { Route } = await import("@/routes/index");
  const Entry = Route.options.component!;
  const request = vi.fn(() => vi.importActual("@/pages/Landing"));
  vi.doMock("@/pages/Landing", request);
  function AfterOnboarding() {
    return useAuth().user ? <Entry /> : null;
  }
  await Entry.preload?.();
  const view = render(
    <AuthProvider>
      <AfterOnboarding />
    </AuthProvider>,
  );
  expect(await view.findByRole("heading", { name: "Private dashboard" })).toBeVisible();
  expect(request).not.toHaveBeenCalled();
  expect(fixture.track).not.toHaveBeenCalled();
});

it.each([null, "invalid navigation URL"])(
  "preloads safely with missing or invalid timing data (%s)",
  async (name) => {
    documentStartedAt(name);
    const { preload } = await page();
    const request = vi.fn(() => vi.importActual("@/pages/Landing"));
    vi.doMock("@/pages/Landing", request);
    await preload?.();
    expect(request).toHaveBeenCalledTimes(1);
  },
);
