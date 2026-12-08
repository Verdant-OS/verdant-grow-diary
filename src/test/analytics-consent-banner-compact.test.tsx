/**
 * Compact phone layout for the analytics consent banner (Cheek, 2026-12-05:
 * "Smaller banner").
 *
 * On a phone the copy sits beside the two stacked actions instead of above
 * them, at a smaller type size, so the fixed bar covers less of the screen.
 * The copy, both labels, the 44px tap targets and the published height that
 * #3172 and VER-543 clear the menu, the + button and Quick Log by all stay.
 * Consent storage and the analytics loader are not exercised here.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

const state = vi.hoisted(() => ({
  decision: "unset" as "unset" | "granted" | "denied",
  accept: vi.fn(),
  decline: vi.fn(),
}));

vi.mock("@/hooks/useAnalyticsConsent", () => ({
  useAnalyticsConsent: () => ({
    decision: state.decision,
    hydrated: true,
    accept: state.accept,
    decline: state.decline,
  }),
}));

import { AnalyticsConsentBanner } from "@/components/AnalyticsConsentBanner";

const OFFSET = "--analytics-consent-banner-offset";

let bannerHeight = 0;
let resizeCallbacks: Array<() => void> = [];

class ResizeObserverStub {
  private readonly callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
  }
  observe() {
    resizeCallbacks.push(this.callback);
  }
  unobserve() {}
  disconnect() {
    resizeCallbacks = resizeCallbacks.filter((cb) => cb !== this.callback);
  }
}

function classesOf(element: Element): string[] {
  return (element.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);
}

beforeEach(() => {
  state.decision = "unset";
  bannerHeight = 151;
  resizeCallbacks = [];
  document.documentElement.style.removeProperty(OFFSET);
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () =>
      ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 393,
        bottom: bannerHeight,
        width: 393,
        height: bannerHeight,
        toJSON() {
          return {};
        },
      }) as DOMRect,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AnalyticsConsentBanner compact phone layout", () => {
  it("puts the copy beside the actions on a phone, in smaller type", () => {
    render(<AnalyticsConsentBanner />);
    const copy = screen.getByText(/We use Google Analytics/);
    const row = copy.parentElement as HTMLElement;

    // Phone: one row (copy left, actions right). No phone-only column.
    expect(classesOf(row)).toContain("flex-row");
    expect(classesOf(row)).not.toContain("flex-col");
    expect(classesOf(copy)).toContain("text-[11px]");
    expect(classesOf(copy)).toContain("leading-tight");
    expect(classesOf(copy)).toContain("flex-1");
  });

  it("stacks the two actions at the same width, each still a 44px target", () => {
    render(<AnalyticsConsentBanner />);
    const decline = screen.getByRole("button", { name: "Decline" });
    const accept = screen.getByRole("button", { name: "Accept analytics" });
    const actions = decline.parentElement as HTMLElement;

    expect(accept.parentElement).toBe(actions);
    expect(classesOf(actions)).toContain("flex-col");
    expect(classesOf(actions)).toContain("sm:flex-row");
    for (const button of [decline, accept]) {
      expect(classesOf(button)).toContain("min-h-11");
      expect(classesOf(button)).toContain("w-full");
    }
  });

  it("keeps the trimmed padding on the fixed bar", () => {
    render(<AnalyticsConsentBanner />);
    const bar = screen.getByTestId("analytics-consent-banner");
    expect(classesOf(bar)).toContain("py-1.5");
    expect(classesOf(bar)).not.toContain("py-2");
  });

  it("republishes the offset when the banner's height changes", () => {
    render(<AnalyticsConsentBanner />);
    expect(document.documentElement.style.getPropertyValue(OFFSET)).toBe("151px");
    expect(resizeCallbacks.length).toBeGreaterThan(0);

    bannerHeight = 108.4;
    act(() => {
      for (const cb of resizeCallbacks) cb();
    });
    expect(document.documentElement.style.getPropertyValue(OFFSET)).toBe("109px");
  });
});
