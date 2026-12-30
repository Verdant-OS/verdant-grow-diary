/**
 * Landing-page accessibility regression for the 2026-12-26 audit.
 * Mounts the real Landing page, lead form, and consent banner.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";

vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => undefined }));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent: vi.fn() }));
vi.mock("@/components/LandingAuthedOnboardingBridge", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: vi.fn(async () => ({ error: null })) }) },
}));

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

import Landing from "@/pages/Landing";
import { AnalyticsConsentBanner } from "@/components/AnalyticsConsentBanner";

const STYLES = readFileSync(resolve(__dirname, "../styles.css"), "utf8");
const LEAD_BORDER = "#576b60";
const LEAD_SURFACE = { r: 13, g: 18, b: 15 };

class LandingAccessibilityContrast {
  static channel(value: number): number {
    const scaled = value / 255;
    return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
  }

  static luminance(hex: string): number {
    const raw = hex.replace("#", "");
    const r = Number.parseInt(raw.slice(0, 2), 16);
    const g = Number.parseInt(raw.slice(2, 4), 16);
    const b = Number.parseInt(raw.slice(4, 6), 16);
    return (
      0.2126 * LandingAccessibilityContrast.channel(r) +
      0.7152 * LandingAccessibilityContrast.channel(g) +
      0.0722 * LandingAccessibilityContrast.channel(b)
    );
  }

  static ratio(foreground: string, background: { r: number; g: number; b: number }): number {
    const fg = LandingAccessibilityContrast.luminance(foreground);
    const bgHex = `#${[background.r, background.g, background.b]
      .map((channel) => channel.toString(16).padStart(2, "0"))
      .join("")}`;
    const bg = LandingAccessibilityContrast.luminance(bgHex);
    const lighter = Math.max(fg, bg);
    const darker = Math.min(fg, bg);
    return (lighter + 0.05) / (darker + 0.05);
  }
}

function renderLanding() {
  return render(
    <MemoryRouter>
      <Landing />
    </MemoryRouter>,
  );
}

function nestedInteractive(root: ParentNode): Element[] {
  return [...root.querySelectorAll("a button, button a")];
}

beforeEach(() => {
  consent.decision = "unset";
  document.documentElement.style.removeProperty("--analytics-consent-banner-offset");
});

afterEach(() => {
  cleanup();
});

describe("landing page accessibility 2026-12-26", () => {
  it("keeps every landing CTA as one control with no nested anchors or buttons", () => {
    const { container } = renderLanding();
    expect(nestedInteractive(container)).toHaveLength(0);

    for (const name of [
      "Pricing",
      "Sign in",
      "Start Free",
      "See Pro & Craft plans",
      "Take the 60-second tour",
      "Start your real grow free",
      "Check my context",
      "Hardware integrations",
      "Explore Verdant features",
    ]) {
      const matches = screen.getAllByRole("link", { name });
      expect(matches.length).toBeGreaterThan(0);
      for (const link of matches) {
        expect(link.querySelector("button")).toBeNull();
        expect(link.closest("button")).toBeNull();
      }
    }
  });

  it("places the skip link first, then banner header, main, and contentinfo footer", () => {
    const { container } = renderLanding();
    const skip = screen.getByRole("link", { name: "Skip to main content" });
    const header = container.querySelector("header");
    const main = container.querySelector("main");
    const footer = container.querySelector("footer");
    const primary = screen.getByRole("navigation", { name: "Primary" });

    expect(skip).toHaveAttribute("href", "#main");
    expect(main).toHaveAttribute("id", "main");
    expect(header).not.toBeNull();
    expect(footer).not.toBeNull();
    expect(header?.contains(primary)).toBe(true);
    expect(main?.contains(header as Node)).toBe(false);
    expect(main?.contains(footer as Node)).toBe(false);
    expect(header!.compareDocumentPosition(main!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(main!.compareDocumentPosition(footer!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const focusable = [
      ...container.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    ];
    expect(focusable[0]).toBe(skip);
  });

  it("names the lead-type select and raises the five lead control borders to at least 3:1", () => {
    renderLanding();
    const ids = ["lead-name", "lead-email", "lead-company", "lead-type", "lead-message"] as const;
    for (const id of ids) {
      const control = document.getElementById(id);
      expect(control, id).not.toBeNull();
      expect(control?.className).toContain(`border-[${LEAD_BORDER}]`);
    }
    expect(LandingAccessibilityContrast.ratio(LEAD_BORDER, LEAD_SURFACE)).toBeGreaterThanOrEqual(3);

    const named = document.querySelector('select[name="leadType"]');
    expect(named).not.toBeNull();
  });

  it("uses empty alt text on the two decorative landing logos beside the wordmark", () => {
    renderLanding();
    const logos = [...document.querySelectorAll("img")].filter((img) =>
      (img.getAttribute("src") ?? "").includes("/brand/verdant-logo"),
    );
    expect(logos).toHaveLength(2);
    for (const logo of logos) {
      expect(logo).toHaveAttribute("alt", "");
    }
    expect(screen.getAllByText("Verdant Grow Diary").length).toBeGreaterThan(0);
  });

  it("drops aria-live from the tour tabpanel", () => {
    renderLanding();
    const panel = screen.getByRole("tabpanel");
    expect(panel).not.toHaveAttribute("aria-live");
  });

  it("sizes footer legal links, Help, and the named CTAs to a 44px target", () => {
    renderLanding();
    for (const name of ["Terms of Service", "Privacy Policy", "Refund Policy"]) {
      expect(screen.getByRole("link", { name }).className).toMatch(/min-h-\[44px\]|min-h-11/);
    }
    expect(screen.getByRole("link", { name: "Help" }).className).toContain("min-w-[44px]");
    for (const name of [
      "Pricing",
      "Sign in",
      "Hardware integrations",
      "Explore Verdant features",
    ]) {
      const link = screen.getAllByRole("link", { name })[0];
      expect(link.className).toMatch(/min-h-11|min-h-\[44px\]/);
    }
  });

  it("renders the consent banner after main and footer, without aria-live", async () => {
    const { container } = render(
      <MemoryRouter>
        <Landing />
        <AnalyticsConsentBanner />
      </MemoryRouter>,
    );
    const banner = await screen.findByTestId("analytics-consent-banner");
    const main = container.querySelector("main");
    const footer = container.querySelector("footer");

    expect(banner).toHaveAttribute("aria-label", "Analytics consent");
    expect(banner).not.toHaveAttribute("aria-live");
    expect(main!.compareDocumentPosition(banner) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(footer!.compareDocumentPosition(banner) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(banner.parentElement).toBe(document.body);

    const focusable = [
      ...document.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    ];
    expect(focusable[0]).toHaveAccessibleName?.("Skip to main content");
    expect(focusable[0]?.textContent).toBe("Skip to main content");
    expect(within(banner).getByRole("button", { name: "Accept analytics" })).toBeTruthy();
  });

  it("declares dark color-scheme, anchor focus rings, and consent scroll padding", () => {
    expect(STYLES).toMatch(/:root\s*\{[^}]*color-scheme:\s*dark/);
    expect(STYLES).toMatch(/a:focus-visible\s*\{[^}]*outline:\s*2px solid/);
    expect(STYLES).toMatch(/outline:\s*2px solid transparent/);
    expect(STYLES).toMatch(
      /html:has\(\[data-analytics-consent-banner\]\)\s*\{[^}]*scroll-padding-bottom:\s*max\(112px/,
    );
    expect(STYLES).not.toMatch(/outline:\s*none/);
  });
});
