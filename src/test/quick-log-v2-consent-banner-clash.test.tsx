/**
 * VER-543 / GitHub #3203 (simulated phone audit FA-20261204-N3, Dec 4):
 * with the analytics consent banner unanswered, the plant Quick Log sheet
 * hid Save under the banner, and tapping the banner's Decline closed the
 * sheet and dropped the typed note while the banner stayed up.
 *
 * Contract pinned here (Cheek, 2026-12-05: "Build it, Quick Log only"):
 *  - a banner tap answers the banner and never closes the Quick Log sheet;
 *  - the typed note stays, and answering the banner saves nothing;
 *  - a backdrop tap still closes the sheet;
 *  - the sheet ends with a banner-height strip so Save scrolls above it;
 *  - only an open Quick Log sheet makes the banner reachable; any other
 *    dialog keeps today's behaviour.
 *
 * jsdom has no layout or hit-testing, so pointer events are fired on the
 * banner directly; the browser-side `pointer-events` value is pinned as the
 * resolved inline style the banner renders.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpcMock = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
    }),
  },
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
    loading: false,
  }),
}));

vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [{ id: "plant-1", name: "QA Test", tent_id: "tent-1", grow_id: "grow-1" }],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({
    data: [{ id: "tent-1", name: "QA Tent", grow_id: "grow-1" }],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/store/grows", () => ({
  useGrows: () => ({ grows: [{ id: "grow-1", name: "QA Grow", is_archived: false }] }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));

vi.mock("@/lib/writeFeedingTypedEvent", () => ({
  writeFeedingTypedEvent: vi.fn(),
}));

vi.mock("@/hooks/useRecentFeedingsForDefaults", () => ({
  useRecentFeedingsForDefaults: () => ({ data: [] }),
}));

vi.mock("@/hooks/useTemperatureUnitPreference", () => ({
  useTemperatureUnitPreference: () => "fahrenheit",
}));

const consent = vi.hoisted(() => ({
  decision: "unset" as "unset" | "granted" | "denied",
  listeners: new Set<() => void>(),
  accept: vi.fn(),
  decline: vi.fn(),
}));

function setDecision(next: "unset" | "granted" | "denied") {
  consent.decision = next;
  for (const listener of consent.listeners) listener();
}

// Reactive like the real hook: answering re-renders the banner (and unmounts it).
vi.mock("@/hooks/useAnalyticsConsent", async () => {
  const React = await import("react");
  return {
    useAnalyticsConsent: () => {
      const decision = React.useSyncExternalStore(
        (listener: () => void) => {
          consent.listeners.add(listener);
          return () => {
            consent.listeners.delete(listener);
          };
        },
        () => consent.decision,
      );
      return {
        decision,
        hydrated: true,
        paidSince: null,
        accept: consent.accept,
        decline: consent.decline,
      };
    },
  };
});

// Radix relies on pointer-capture APIs jsdom does not implement.
const elementPrototype = Element.prototype as Element & {
  hasPointerCapture?: () => boolean;
  setPointerCapture?: () => void;
  releasePointerCapture?: () => void;
  scrollIntoView?: () => void;
};
const PATCHED_ELEMENT_METHODS = [
  "hasPointerCapture",
  "setPointerCapture",
  "releasePointerCapture",
  "scrollIntoView",
] as const;
const originalElementMethods = PATCHED_ELEMENT_METHODS.map(
  (name) => [name, Object.getOwnPropertyDescriptor(Element.prototype, name)] as const,
);
elementPrototype.hasPointerCapture ??= () => false;
elementPrototype.setPointerCapture ??= () => {};
elementPrototype.releasePointerCapture ??= () => {};
elementPrototype.scrollIntoView ??= () => {};
afterAll(() => {
  for (const [name, descriptor] of originalElementMethods) {
    if (descriptor) Object.defineProperty(Element.prototype, name, descriptor);
    else Reflect.deleteProperty(Element.prototype, name);
  }
});

import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { AnalyticsConsentBanner } from "@/components/AnalyticsConsentBanner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ANALYTICS_CONSENT_BANNER_SPACER_CLASS } from "@/lib/analyticsConsentBannerLayout";

const TYPED_NOTE = "Lower fan leaves curling at the tips";

function sheetTree(open: boolean, onOpenChange: (next: boolean) => void) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return (
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet open={open} onOpenChange={onOpenChange} defaultTargetKey="plant:plant-1" />
      <AnalyticsConsentBanner />
    </QueryClientProvider>
  );
}

/** Radix arms its outside-pointer listener on the next tick after mount. */
async function flushOutsideListener() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function tap(element: Element) {
  fireEvent.pointerDown(element);
  fireEvent.mouseDown(element);
  fireEvent.pointerUp(element);
  fireEvent.mouseUp(element);
  fireEvent.click(element);
}

const noteValue = () => (screen.getByTestId("qlv2-note") as HTMLTextAreaElement).value;
const saveCalls = () => rpcMock.mock.calls.filter(([name]) => name === "quicklog_save_manual");
const bannerRoot = () => screen.getByTestId("analytics-consent-banner");
const OFFSET_PROPERTY = "--analytics-consent-banner-offset";
const publishedOffset = () => document.documentElement.style.getPropertyValue(OFFSET_PROPERTY);

beforeEach(() => {
  consent.decision = "unset";
  consent.listeners.clear();
  consent.accept.mockReset();
  consent.decline.mockReset();
  consent.accept.mockImplementation(() => setDecision("granted"));
  consent.decline.mockImplementation(() => setDecision("denied"));
  rpcMock.mockReset();
  rpcMock.mockResolvedValue({ data: null, error: null });
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("Quick Log sheet with the consent banner unanswered (VER-543)", () => {
  it("answers Decline without closing the sheet, dropping the note, or saving", async () => {
    const onOpenChange = vi.fn();
    render(sheetTree(true, onOpenChange));
    fireEvent.change(await screen.findByTestId("qlv2-note"), { target: { value: TYPED_NOTE } });
    await flushOutsideListener();

    tap(screen.getByTestId("analytics-consent-decline"));

    expect(screen.queryByTestId("analytics-consent-banner")).toBeNull();
    expect(publishedOffset()).toBe("");
    expect(screen.getByTestId("qlv2-note")).toBeInTheDocument();
    expect(consent.decline).toHaveBeenCalledTimes(1);
    expect(consent.accept).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(noteValue()).toBe(TYPED_NOTE);
    expect(saveCalls()).toHaveLength(0);
  });

  it("answers Accept without closing the sheet, dropping the note, or saving", async () => {
    const onOpenChange = vi.fn();
    render(sheetTree(true, onOpenChange));
    fireEvent.change(await screen.findByTestId("qlv2-note"), { target: { value: TYPED_NOTE } });
    await flushOutsideListener();

    tap(screen.getByTestId("analytics-consent-accept"));

    expect(screen.queryByTestId("analytics-consent-banner")).toBeNull();
    expect(publishedOffset()).toBe("");
    expect(screen.getByTestId("qlv2-note")).toBeInTheDocument();
    expect(consent.accept).toHaveBeenCalledTimes(1);
    expect(consent.decline).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(noteValue()).toBe(TYPED_NOTE);
    expect(saveCalls()).toHaveLength(0);
  });

  it("still closes on a backdrop tap", async () => {
    const onOpenChange = vi.fn();
    render(sheetTree(true, onOpenChange));
    await screen.findByTestId("qlv2-note");
    await flushOutsideListener();

    const overlay = document.querySelector('[data-state="open"][class*="bg-black"]');
    expect(overlay).not.toBeNull();
    tap(overlay as Element);

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("makes the banner reachable while the sheet is open and only then", async () => {
    const onOpenChange = vi.fn();
    const view = render(sheetTree(true, onOpenChange));
    await screen.findByTestId("qlv2-note");

    expect(bannerRoot()).toHaveAttribute("data-analytics-consent-banner");
    expect(bannerRoot().style.pointerEvents).toBe("auto");

    view.rerender(sheetTree(false, onOpenChange));
    expect(bannerRoot().style.pointerEvents).toBe("");
  });

  it("ends the sheet with a banner-height strip after Save, so Save scrolls above the banner", async () => {
    render(sheetTree(true, vi.fn()));
    await screen.findByTestId("qlv2-note");

    const spacer = screen.getByTestId("qlv2-consent-banner-spacer");
    expect(spacer).toHaveClass(...ANALYTICS_CONSENT_BANNER_SPACER_CLASS.split(" "));
    expect(spacer).toHaveAttribute("aria-hidden", "true");
    const save = screen.getByTestId("qlv2-save");
    expect(save.compareDocumentPosition(spacer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("sends one save for a double tap on Save while the banner shows", async () => {
    rpcMock.mockImplementation((name: string) =>
      name === "quicklog_save_manual"
        ? new Promise(() => {})
        : Promise.resolve({ data: null, error: null }),
    );
    render(sheetTree(true, vi.fn()));
    fireEvent.change(await screen.findByTestId("qlv2-note"), { target: { value: TYPED_NOTE } });

    const save = screen.getByTestId("qlv2-save");
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(saveCalls()).toHaveLength(1));
    fireEvent.click(save);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(saveCalls()).toHaveLength(1);
  });

  it("brings the typed note back after a reload while the banner is still unanswered", async () => {
    const first = render(sheetTree(true, vi.fn()));
    fireEvent.change(await screen.findByTestId("qlv2-note"), { target: { value: TYPED_NOTE } });
    first.unmount();

    render(sheetTree(true, vi.fn()));
    await screen.findByTestId("qlv2-note");
    expect(noteValue()).toBe(TYPED_NOTE);
    expect(bannerRoot()).toBeInTheDocument();
  });

  it("shows no banner and reserves no strip once consent is answered", async () => {
    consent.decision = "denied";
    render(sheetTree(true, vi.fn()));
    await screen.findByTestId("qlv2-note");

    expect(screen.queryByTestId("analytics-consent-banner")).toBeNull();
    expect(publishedOffset()).toBe("");
  });
});

describe("other dialogs keep today's banner behaviour", () => {
  it("releases the banner while another dialog is open above Quick Log", async () => {
    const quickLogOpenChange = vi.fn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const tree = (searchOpen: boolean) => (
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={quickLogOpenChange} defaultTargetKey="plant:plant-1" />
        <Dialog open={searchOpen} onOpenChange={() => {}}>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Search</DialogTitle>
          </DialogContent>
        </Dialog>
        <AnalyticsConsentBanner />
      </QueryClientProvider>
    );
    const view = render(tree(false));
    await screen.findByTestId("qlv2-note");
    await waitFor(() => expect(bannerRoot().style.pointerEvents).toBe("auto"));

    view.rerender(tree(true));
    await waitFor(() => expect(bannerRoot().style.pointerEvents).toBe(""));

    view.rerender(tree(false));
    await waitFor(() => expect(bannerRoot().style.pointerEvents).toBe("auto"));
    expect(quickLogOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("does not make the banner reachable or exempt banner taps", async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <Dialog open onOpenChange={onOpenChange}>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Some other dialog</DialogTitle>
          </DialogContent>
        </Dialog>
        <AnalyticsConsentBanner />
      </>,
    );
    await flushOutsideListener();

    expect(bannerRoot().style.pointerEvents).toBe("");
    tap(screen.getByTestId("analytics-consent-decline"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
