import { createElement } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import { VERDANT_VALUE_DRIVERS } from "@/constants/verdantPositioningCopy";
import { VERDANT_LANDING_FAQ, VERDANT_SEO_LANDING_SECTIONS } from "@/constants/verdantSeoCopy";
import { PUBLIC_ONE_TENT_TOUR_STEPS } from "@/lib/publicOneTentTourRules";
import {
  HOMEPAGE_AI_PLANT_CHECK_SENTENCE,
  HOMEPAGE_PLANT_TRACKER_SENTENCE,
  HOMEPAGE_SOFTWARE_ONLY_FOOTER,
  HomepageMerchantCopy,
} from "@/lib/homepageMerchantCopyRules";

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));
vi.mock("@/hooks/usePageSeo", () => ({
  usePageSeo: () => undefined,
}));
vi.mock("@/lib/pricingAnalytics", () => ({
  trackPricingEvent: () => undefined,
}));

import Landing from "@/pages/Landing";

function homepageCopyParts(): string[] {
  return [
    ...VERDANT_VALUE_DRIVERS.map((card) => `${card.title}\n${card.body}`),
    ...VERDANT_SEO_LANDING_SECTIONS.map((section) => `${section.heading}\n${section.body}`),
    ...VERDANT_LANDING_FAQ.map((entry) => `${entry.question}\n${entry.answer}`),
    ...PUBLIC_ONE_TENT_TOUR_STEPS.flatMap((step) => [
      step.navLabel,
      step.title,
      step.body,
      step.safetyNote,
      ...step.journey,
      ...step.details.map((detail) => `${detail.label} ${detail.value}`),
    ]),
  ];
}

describe("homepage Paddle merchant-review copy", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("renders the plant-check and tracker sentences and the software-only footer", () => {
    render(createElement(MemoryRouter, null, createElement(Landing)));
    expect(screen.getByText(HOMEPAGE_SOFTWARE_ONLY_FOOTER)).toBeInTheDocument();
    expect(
      screen.getByText(HOMEPAGE_AI_PLANT_CHECK_SENTENCE, { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getByText(HOMEPAGE_PLANT_TRACKER_SENTENCE, { exact: false })).toBeInTheDocument();
  });

  it("leaves no visible AI Doctor display name on the homepage surface", () => {
    render(createElement(MemoryRouter, null, createElement(Landing)));
    const visible = [document.body.textContent ?? "", ...homepageCopyParts()];
    expect(HomepageMerchantCopy.visibleSurfaceHasRetiredDisplayName(visible)).toBe(false);
  });
});
