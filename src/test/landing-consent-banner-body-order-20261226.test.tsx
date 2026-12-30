/**
 * Consent banner body order for the 2026-12-26 landing accessibility slice.
 * Mounts the real banner, then appends a later page root the way the app shell
 * mounts page content after the banner.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const consent = vi.hoisted(() => ({
  decision: "unset" as "unset" | "granted" | "denied",
}));

vi.mock("@/hooks/useAnalyticsConsent", () => ({
  useAnalyticsConsent: () => ({
    decision: consent.decision,
    hydrated: true,
    accept: vi.fn(),
    decline: vi.fn(),
  }),
}));

import { AnalyticsConsentBanner } from "@/components/AnalyticsConsentBanner";
import Landing from "@/pages/Landing";
import { MemoryRouter } from "@/lib/react-router-compat";

vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => undefined }));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent: vi.fn() }));
vi.mock("@/components/LandingAuthedOnboardingBridge", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: vi.fn(async () => ({ error: null })) }) },
}));

beforeEach(() => {
  consent.decision = "unset";
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe("consent banner body order 2026-12-26", () => {
  it("moves the banner after a page root that mounts later, so the skip link stays first", async () => {
    render(<AnalyticsConsentBanner />);
    const banner = await screen.findByTestId("analytics-consent-banner");

    const pageRoot = document.createElement("div");
    pageRoot.innerHTML =
      '<a href="#main">Skip to main content</a><main id="main" tabindex="-1"></main>';
    document.body.appendChild(pageRoot);

    await waitFor(() => {
      expect(document.body.lastElementChild).toBe(banner);
    });

    const focusable = [
      ...document.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    ];
    expect(focusable[0]?.textContent).toBe("Skip to main content");
    expect(banner).toHaveAttribute("role", "dialog");
    expect(banner).toHaveAttribute("aria-label", "Analytics consent");
    expect(banner).not.toHaveAttribute("aria-live");
  });

  it("lets the skip-link target receive focus", () => {
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    );
    const main = document.getElementById("main");
    expect(main).toHaveAttribute("tabindex", "-1");
    main?.focus();
    expect(document.activeElement).toBe(main);
  });
});
