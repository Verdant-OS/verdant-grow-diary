/**
 * Each of five public pages must carry exactly one in-text body link to
 * /tools/blueprint-targets, in both server-rendered HTML and the hydrated DOM.
 * Nav, header, and footer anchors do not count.
 */
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";

vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => {} }));
vi.mock("@/lib/pricingAnalytics", () => ({ trackPricingEvent: vi.fn() }));

import GuidePage from "@/pages/GuidePage";
import GrowStageCareGuide from "@/pages/GrowStageCareGuide";
import PublicVpdCalculator from "@/pages/PublicVpdCalculator";
import PublicVpdChart from "@/pages/PublicVpdChart";
import { getRoutesByAccess } from "@/lib/appRouteManifest";

const TARGET = "/tools/blueprint-targets";

const CASES: ReadonlyArray<{
  path: string;
  element: () => ReactElement;
  label: string;
}> = [
  {
    path: "/vpd-chart",
    element: () => <PublicVpdChart />,
    label: "stage-by-stage target bands for temp, RH, EC, pH and PPFD",
  },
  {
    path: "/tools/vpd-calculator",
    element: () => <PublicVpdCalculator />,
    label: "stage-by-stage target bands for temperature, RH, EC, pH and PPFD",
  },
  {
    path: "/guides/grow-stage-care-guide",
    element: () => <GrowStageCareGuide />,
    label: "stage-by-stage target bands for temp, RH, EC, pH, and PPFD",
  },
  {
    path: "/guides/cannabis-plant-care",
    element: () => (
      <Routes>
        <Route path="/guides/:slug" element={<GuidePage />} />
      </Routes>
    ),
    label: "stage-by-stage target bands for temp, RH, EC, pH and PPFD",
  },
  {
    path: "/guides/grow-room-vpd-tracker",
    element: () => (
      <Routes>
        <Route path="/guides/:slug" element={<GuidePage />} />
      </Routes>
    ),
    label: "stage-by-stage grow target bands for temp, RH, EC, pH and PPFD",
  },
];

function withRouter(path: string, element: ReactElement) {
  return <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>;
}

function bodyBlueprintAnchors(root: ParentNode): HTMLAnchorElement[] {
  return [...root.querySelectorAll(`a[href="${TARGET}"]`)].filter((anchor) => {
    if (anchor.closest("header, nav, footer")) return false;
    return Boolean(anchor.closest("main, article"));
  }) as HTMLAnchorElement[];
}

afterEach(() => cleanup());

describe("contextual in-text links to /tools/blueprint-targets", () => {
  it.each(CASES)(
    "$path renders exactly one body link in server-rendered HTML",
    ({ path, element, label }) => {
      const html = renderToString(withRouter(path, element()));
      const doc = new DOMParser().parseFromString(html, "text/html");
      const anchors = bodyBlueprintAnchors(doc);
      expect(anchors).toHaveLength(1);
      expect(anchors[0].textContent?.trim()).toBe(label);
      expect(anchors[0].closest("p")).not.toBeNull();
      expect(anchors[0].getAttribute("rel")).toBeNull();
    },
  );

  it.each(CASES)(
    "$path renders exactly one body link after hydration",
    ({ path, element, label }) => {
      const { container } = render(withRouter(path, element()));
      const anchors = bodyBlueprintAnchors(container);
      expect(anchors).toHaveLength(1);
      expect(anchors[0].textContent?.trim()).toBe(label);
      expect(anchors[0].closest("p")).not.toBeNull();
      expect(anchors[0].getAttribute("rel")).toBeNull();
    },
  );

  it("links only to a public destination", () => {
    const publicPaths = getRoutesByAccess("public").map((route) => route.path);
    expect(publicPaths).toContain(TARGET);
  });
});
