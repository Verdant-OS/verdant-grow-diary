import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { VERDANT_VALUE_DRIVERS } from "@/constants/verdantPositioningCopy";
import { VERDANT_LANDING_FAQ, VERDANT_SEO_LANDING_SECTIONS } from "@/constants/verdantSeoCopy";
import {
  HOMEPAGE_AI_PLANT_CHECK_SENTENCE,
  HOMEPAGE_PLANT_TRACKER_SENTENCE,
  HOMEPAGE_SOFTWARE_ONLY_FOOTER,
  HomepageMerchantCopy,
} from "@/lib/homepageMerchantCopyRules";

const LANDING = readFileSync(resolve(__dirname, "../pages/Landing.tsx"), "utf8");

function renderedHomepageParts(): string[] {
  return [
    ...VERDANT_VALUE_DRIVERS.map((card) => `${card.title}\n${card.body}`),
    ...VERDANT_SEO_LANDING_SECTIONS.map((section) => `${section.heading}\n${section.body}`),
    ...VERDANT_LANDING_FAQ.map((entry) => `${entry.question}\n${entry.answer}`),
    HOMEPAGE_SOFTWARE_ONLY_FOOTER,
    LANDING,
  ];
}

describe("homepage Paddle merchant-review copy", () => {
  it("renders the plant-check and tracker sentences and the software-only footer", () => {
    const parts = renderedHomepageParts();
    const joined = parts.join("\n");
    expect(joined).toContain(HOMEPAGE_AI_PLANT_CHECK_SENTENCE);
    expect(joined).toContain(HOMEPAGE_PLANT_TRACKER_SENTENCE);
    expect(joined).toContain(HOMEPAGE_SOFTWARE_ONLY_FOOTER);
    expect(LANDING).toContain("HOMEPAGE_SOFTWARE_ONLY_FOOTER");
  });

  it("leaves no visible AI Doctor display name on the homepage surface", () => {
    expect(HomepageMerchantCopy.visibleSurfaceHasRetiredDisplayName(renderedHomepageParts())).toBe(
      false,
    );
  });
});
