import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: null, loading: true }) }));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => undefined }));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent: vi.fn() }));
vi.mock("@/components/LeadCaptureForm", () => ({ default: () => null }));
vi.mock("@/components/LandingAuthedOnboardingBridge", () => ({ default: () => null }));

import { MemoryRouter } from "@/lib/react-router-compat";

afterEach(() => {
  vi.unstubAllEnvs();
});

it("puts the homepage heading and discovery links in the cold server shell", async () => {
  vi.stubEnv("SSR", true);
  const { default: RootEntry } = await import("@/components/RootEntry");
  // A full stream can contain the right anchors inside a hidden segment that
  // needs a script to reveal it. A synchronous first render catches that case.
  const shell = renderToString(
    <MemoryRouter initialEntries={["/"]}>
      <RootEntry />
    </MemoryRouter>,
  );

  const doc = new DOMParser().parseFromString(shell, "text/html");
  expect(doc.querySelectorAll("h1")).toHaveLength(1);
  expect(doc.querySelector("h1")?.closest("[hidden], template")).toBeNull();
  expect(shell).not.toContain("Loading…");
  for (const path of ["/quick-log", "/guides", "/help"]) {
    const links = doc.querySelectorAll(`a[href="${path}"]`);
    expect(links).toHaveLength(1);
    expect(links[0].closest("[hidden], template")).toBeNull();
  }
});
