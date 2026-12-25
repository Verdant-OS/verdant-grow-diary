import { act, render, within } from "@testing-library/react";
import { type ComponentType, type ReactNode, useEffect } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

// Exercise the two build targets. Vitest does not run the Start compiler.
vi.mock("@tanstack/react-start", () => ({
  createIsomorphicFn: () => ({
    server: (server: () => ComponentType) => ({
      client: (client: () => ComponentType) => () => (auth.browser ? client() : server()),
    }),
  }),
}));
const auth = vi.hoisted(() => ({
  browser: false,
  loading: false,
  user: null as { id: string } | null,
}));
vi.mock("@/store/auth", () => ({ useAuth: () => auth }));
vi.mock("@/components/AppShell", () => ({
  default: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/pages/Dashboard", () => ({ default: () => <h1>Private dashboard</h1> }));

const tracked = vi.fn();
function Landing({ trackPageView }: { trackPageView: boolean }) {
  useEffect(() => {
    if (trackPageView) tracked();
  }, [trackPageView]);
  return <h1>Public landing</h1>;
}

// The original document can differ from the current location after client navigation.
function documentStartedAt(path: string | null) {
  auth.browser = true;
  vi.stubGlobal("performance", {
    now: performance.now.bind(performance),
    getEntriesByType: (type: string) =>
      type === "navigation" && path !== null
        ? [{ name: path.startsWith("/") ? new URL(path, location.origin).href : path }]
        : [],
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock("@/pages/Landing");
  vi.resetModules();
  tracked.mockClear();
  auth.user = null;
  auth.browser = false;
  auth.loading = false;
});

it.each([
  { session: "signed out", cached: false },
  { session: "cached sign-in", cached: true },
])(
  "keeps the first page visible through a delayed Landing import ($session)",
  async ({ cached }) => {
    vi.doMock("@/pages/Landing", () => ({ default: Landing }));
    auth.loading = true;
    const { default: ServerEntry } = await import("@/components/RootEntry");
    const container = document.createElement("div");
    container.innerHTML = renderToString(<ServerEntry />);
    document.body.appendChild(container);
    const view = within(container);
    const heading = view.getByRole("heading", { name: "Public landing" });

    // Load a fresh copy of the route, just as the browser does. Delay the
    // public module itself, leaving the Suspense and hydration machinery real.
    vi.resetModules();
    documentStartedAt("/?source=search");
    auth.loading = false;
    auth.user = cached ? { id: "cached-grower" } : null;
    tracked.mockClear();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { Route } = await import("@/routes/index");
    const ClientEntry = Route.options.component!;
    const request = vi.fn(async () => {
      await pending;
      return { default: Landing };
    });
    vi.doMock("@/pages/Landing", request);
    const recoverable = vi.fn();
    let root: Root | undefined;
    try {
      const ready = ClientEntry.preload?.();
      let preloaded = false;
      const finished = Promise.resolve(ready).then(() => {
        preloaded = true;
      });
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      expect(preloaded).toBe(false);
      expect(view.getByRole("heading")).toBe(heading);
      expect(view.queryByRole("status")).toBeNull();
      expect(tracked).not.toHaveBeenCalled();

      await act(async () => {
        release();
        await finished;
        root = hydrateRoot(container, <ClientEntry />, { onRecoverableError: recoverable });
      });
      if (cached) {
        expect(await view.findByRole("heading", { name: "Private dashboard" })).toBeVisible();
        expect(view.queryByText("Public landing")).toBeNull();
        expect(tracked).not.toHaveBeenCalled();
      } else {
        expect(tracked).toHaveBeenCalledTimes(1);
        expect(view.getByRole("heading")).toBe(heading);
        expect(view.queryByText("Private dashboard")).toBeNull();
      }
      expect(recoverable).not.toHaveBeenCalled();
    } finally {
      release();
      await act(async () => root?.unmount());
      container.remove();
    }
  },
);

it("skips the Landing download on a signed-in navigation from onboarding", async () => {
  documentStartedAt("/onboarding");
  auth.user = { id: "returning-grower" };
  vi.doMock("@/pages/Landing", () => ({ default: Landing }));
  const { Route } = await import("@/routes/index");
  const ClientEntry = Route.options.component!;
  const request = vi.fn(() => ({ default: Landing }));
  vi.doMock("@/pages/Landing", request);
  await ClientEntry.preload?.();
  const view = render(<ClientEntry />);
  expect(await view.findByRole("heading", { name: "Private dashboard" })).toBeVisible();
  expect(request).not.toHaveBeenCalled();
  expect(tracked).not.toHaveBeenCalled();
});

it.each([null, "invalid navigation URL"])(
  "preloads safely with missing or invalid timing data (%s)",
  async (name) => {
    documentStartedAt(name);
    vi.doMock("@/pages/Landing", () => ({ default: Landing }));
    const { Route } = await import("@/routes/index");
    const request = vi.fn(() => ({ default: Landing }));
    vi.doMock("@/pages/Landing", request);
    await Route.options.component?.preload?.();
    expect(request).toHaveBeenCalledTimes(1);
  },
);
