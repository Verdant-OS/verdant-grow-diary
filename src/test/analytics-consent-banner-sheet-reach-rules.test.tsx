/**
 * VER-543 / #3203 helpers: telling a consent-banner tap apart from a backdrop
 * tap, and keeping the banner reachable only while a Quick Log sheet holds it.
 */
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  ANALYTICS_CONSENT_BANNER_ATTRIBUTE,
  isInsideAnalyticsConsentBanner,
} from "@/lib/analyticsConsentBannerLayout";
import {
  isTopmostModalLayer,
  useAnalyticsConsentBannerReachable,
  useKeepAnalyticsConsentBannerReachable,
} from "@/hooks/useAnalyticsConsentBannerReachable";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("isInsideAnalyticsConsentBanner", () => {
  it("is true for the banner root and anything inside it", () => {
    const banner = document.createElement("div");
    banner.setAttribute(ANALYTICS_CONSENT_BANNER_ATTRIBUTE, "");
    const button = document.createElement("button");
    banner.appendChild(button);
    document.body.appendChild(banner);

    expect(ANALYTICS_CONSENT_BANNER_ATTRIBUTE).toBe("data-analytics-consent-banner");
    expect(isInsideAnalyticsConsentBanner(banner)).toBe(true);
    expect(isInsideAnalyticsConsentBanner(button)).toBe(true);
  });

  it("is false for elements outside the banner and for non-elements", () => {
    const overlay = document.createElement("div");
    document.body.appendChild(overlay);

    expect(isInsideAnalyticsConsentBanner(overlay)).toBe(false);
    expect(isInsideAnalyticsConsentBanner(null)).toBe(false);
    expect(isInsideAnalyticsConsentBanner(undefined)).toBe(false);
    expect(isInsideAnalyticsConsentBanner(document)).toBe(false);
    expect(isInsideAnalyticsConsentBanner(window)).toBe(false);
    expect(isInsideAnalyticsConsentBanner(document.createTextNode("x"))).toBe(false);
  });
});

describe("Quick Log banner reach", () => {
  it("is off until a sheet holds it and off again after the last holder lets go", () => {
    const reader = renderHook(() => useAnalyticsConsentBannerReachable());
    expect(reader.result.current).toBe(false);

    const first = renderHook(({ active }) => useKeepAnalyticsConsentBannerReachable(active), {
      initialProps: { active: true },
    });
    const second = renderHook(({ active }) => useKeepAnalyticsConsentBannerReachable(active), {
      initialProps: { active: true },
    });
    expect(reader.result.current).toBe(true);

    act(() => first.rerender({ active: false }));
    expect(reader.result.current).toBe(true);

    act(() => second.unmount());
    expect(reader.result.current).toBe(false);

    first.unmount();
    reader.unmount();
  });

  it("stays off for a closed sheet", () => {
    const reader = renderHook(() => useAnalyticsConsentBannerReachable());
    const closed = renderHook(() => useKeepAnalyticsConsentBannerReachable(false));
    expect(reader.result.current).toBe(false);
    closed.unmount();
    reader.unmount();
  });
});

describe("isTopmostModalLayer", () => {
  it("is false only when Radix has disabled the layer under a newer modal", () => {
    expect(isTopmostModalLayer("none")).toBe(false);
    expect(isTopmostModalLayer("auto")).toBe(true);
    expect(isTopmostModalLayer("")).toBe(true);
    expect(isTopmostModalLayer(null)).toBe(true);
    expect(isTopmostModalLayer(undefined)).toBe(true);
  });
});

describe("Quick Log banner reach with a covered layer", () => {
  it("lets go while the sheet's layer is marked pointer-events none and holds again after", async () => {
    const layer = document.createElement("div");
    document.body.appendChild(layer);
    const reader = renderHook(() => useAnalyticsConsentBannerReachable());
    const holder = renderHook(() => useKeepAnalyticsConsentBannerReachable(true, layer));
    expect(reader.result.current).toBe(true);

    await act(async () => {
      layer.style.pointerEvents = "none";
      await Promise.resolve();
    });
    expect(reader.result.current).toBe(false);

    await act(async () => {
      layer.style.pointerEvents = "auto";
      await Promise.resolve();
    });
    expect(reader.result.current).toBe(true);

    holder.unmount();
    expect(reader.result.current).toBe(false);
    reader.unmount();
  });
});
