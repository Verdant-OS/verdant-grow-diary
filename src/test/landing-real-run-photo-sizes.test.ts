/**
 * Homepage hero real-run photo: the `sizes` hint.
 *
 * The photo ships as a 640w and a 1280w WebP. The browser picks between them
 * from `sizes`, so `sizes` must say how wide the photo is actually drawn, or a
 * phone downloads the 1280w file for a slot about 308 CSS px wide.
 *
 * The slot widths below follow from the layout the photo sits in (pinned by
 * `landing-real-run-photo-layout.test.tsx`): the hero section's `px-6`
 * (24px a side), the panel's `max-w-2xl` (672px), and the card's 1px border
 * plus `p-4` (16px a side) below 640px and `sm:p-6` (24px a side) from 640px.
 */
import { describe, expect, it } from "vitest";
import { LANDING_REAL_RUN_HERO } from "@/constants/landingRealRunHeroCopy";

/** Slot width in CSS px that a `sizes` value resolves to at a viewport width. */
function resolveSizes(sizes: string, viewportWidth: number): number {
  for (const rawEntry of sizes.split(/,\s*(?![^()]*\))/)) {
    const entry = rawEntry.trim();
    const media = /^\(min-width:\s*(\d+)px\)\s+(.+)$/.exec(entry);
    const length = media ? media[2] : entry;
    if (media && viewportWidth < Number(media[1])) continue;
    const fixed = /^(\d+)px$/.exec(length);
    if (fixed) return Number(fixed[1]);
    const calc = /^calc\(100vw - (\d+)px\)$/.exec(length);
    if (calc) return viewportWidth - Number(calc[1]);
    throw new Error(`Unsupported sizes length: ${length}`);
  }
  throw new Error(`No sizes entry matched ${viewportWidth}px`);
}

/** Width the layout draws the photo at, from the layout's own spacing. */
function drawnPhotoWidth(viewportWidth: number): number {
  const sectionPadding = 24 * 2;
  const panelMaxWidth = 672;
  const cardBorder = 1 * 2;
  const cardPadding = viewportWidth >= 640 ? 24 * 2 : 16 * 2;
  const panelWidth = Math.min(panelMaxWidth, viewportWidth - sectionPadding);
  return panelWidth - cardBorder - cardPadding;
}

describe("homepage real-run photo sizes", () => {
  const { photo } = LANDING_REAL_RUN_HERO;

  it("states the drawn width at every breakpoint of the panel", () => {
    expect(photo.sizes).toBe(
      "(min-width: 720px) 622px, (min-width: 640px) calc(100vw - 98px), calc(100vw - 82px)",
    );
  });

  it("matches the layout's drawn width from small phones to wide desktops", () => {
    for (const viewportWidth of [320, 360, 375, 390, 414, 430, 639, 640, 680, 719, 720, 1280]) {
      expect(resolveSizes(photo.sizes, viewportWidth)).toBe(drawnPhotoWidth(viewportWidth));
    }
  });

  it("lets a 390px phone at 2x density use the 640w file", () => {
    const slot = resolveSizes(photo.sizes, 390);
    expect(slot).toBe(308);
    expect(slot * 2).toBeLessThanOrEqual(640);
    expect(photo.srcSet).toContain("-640.webp 640w");
  });
});
