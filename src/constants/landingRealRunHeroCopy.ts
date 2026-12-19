/**
 * Fixed copy for the homepage hero's real-run panel.
 *
 * Every line is a recorded excerpt from one real grow run of the founder's
 * (Skunk Gas Run, Sep 2 to Dec 7, 2026). It is static public copy: the
 * homepage reads no account, diary or sensor table to render it.
 *
 * Truth rules for this file:
 *  - Nothing here is live. The climate figures were typed into diary notes
 *    by the grower; no stored sensor reading backs them. The one reading
 *    chip carries `source: "manual"` and the panel prints that label.
 *  - Lines are the grower's saved words. Attribution tags and the grower's
 *    name are removed; nothing is added, and no observation is reworded
 *    into a diagnosis.
 *  - The photo is the grower's own, taken on flower day 41 of this run. The
 *    files under `public/landing/` are re-encoded copies with no embedded
 *    metadata (no location, no camera data); a test reads them to keep it so.
 *  - Which run, which lines, the photo and the label are founder decisions.
 *    Do not change them without his approval of the exact image and words.
 */

/** Where a climate figure shown on the panel came from. */
export type LandingRealRunReadingSource = "manual";

export interface LandingRealRunReading {
  readonly source: LandingRealRunReadingSource;
  /** The figures as the grower recorded them. */
  readonly text: string;
  /** Printed beside the figures so they never read as a live feed. */
  readonly sourceLabel: string;
}

export interface LandingRealRunEntry {
  readonly id: string;
  /** Calendar day of the diary entry, in the grower's time zone. */
  readonly isoDate: string;
  readonly dateLabel: string;
  /** Plant tag and entry kind, as the timeline labels them. */
  readonly detailLabel: string;
  readonly text: string;
  readonly reading?: LandingRealRunReading;
}

export interface LandingRealRunPhoto {
  /** Default source, also the largest in `srcSet`. */
  readonly src: string;
  readonly srcSet: string;
  /**
   * How wide the photo is drawn, so a phone picks the 640w file. Follows the
   * homepage layout: the hero section's `px-6` (24px a side), the panel's
   * `max-w-2xl` (672px), and the card's 1px border with `p-4` (16px a side)
   * below 640px or `sm:p-6` (24px a side) from 640px.
   */
  readonly sizes: string;
  /** Intrinsic size of `src`, so the layout reserves the space. */
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  /** Which day of the run the photo is from. */
  readonly caption: string;
}

export interface LandingRealRunHeroCopy {
  readonly heading: string;
  readonly subheading: string;
  readonly provenance: string;
  readonly photo: LandingRealRunPhoto;
  readonly entries: ReadonlyArray<LandingRealRunEntry>;
}

export const LANDING_REAL_RUN_HERO: LandingRealRunHeroCopy = {
  heading: "Skunk Gas Run",
  subheading: "Pheno hunt · SG-1 to SG-10 · Sep 2 to Dec 7, 2026",
  provenance: "From a real run in the founder's tent. Recorded, not live.",
  photo: {
    src: "/landing/skunk-gas-run-flower-day-41-1280.webp",
    srcSet:
      "/landing/skunk-gas-run-flower-day-41-640.webp 640w, /landing/skunk-gas-run-flower-day-41-1280.webp 1280w",
    sizes: "(min-width: 720px) 622px, (min-width: 640px) calc(100vw - 98px), calc(100vw - 82px)",
    width: 1280,
    height: 720,
    alt: "Flowering canopy under a trellis net in the grow tent.",
    caption: "Nov 24 · Flower day 41",
  },
  entries: [
    {
      id: "day-1",
      isoDate: "2026-09-02",
      dateLabel: "Sep 2",
      detailLabel: "SG-1 · Note",
      text: "Day 1 in Veg Tent. Ten phenos, SG-1 through SG-10, in 70/30 coco/perlite. Tent by manual reading: 71°F, 70% RH.",
    },
    {
      id: "flip",
      isoDate: "2026-10-14",
      dateLabel: "Oct 14",
      detailLabel: "Stage",
      text: "Flipped from veg to flower.",
    },
    {
      id: "male-selection",
      isoDate: "2026-10-14",
      dateLabel: "Oct 14",
      detailLabel: "SG-9 · Note",
      text: "Male selection candidate: strong vigor and nice structure. Kept in veg as a possible stud.",
    },
    {
      id: "flower-day-41",
      isoDate: "2026-11-24",
      dateLabel: "Nov 24",
      detailLabel: "Flower day 41",
      text: "Pistil hairs are retreating into the bracts, and buds are starting to bulk up.",
      reading: {
        source: "manual",
        text: "76.1°F · 56% RH · VPD 1.36 kPa",
        sourceLabel: "manual reading",
      },
    },
    {
      id: "harvest",
      isoDate: "2026-12-07",
      dateLabel: "Dec 7",
      detailLabel: "Harvest",
      text: "Harvested all of the tops that would fit in the Vcure. Plan: leave the bottoms for about another week.",
    },
  ],
};
