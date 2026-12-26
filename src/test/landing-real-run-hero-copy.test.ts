/**
 * Homepage hero real-run panel: the fixed copy and its photo.
 *
 * The panel shows one photo and five recorded lines from one real grow run.
 * These tests pin the exact words the founder approved for the draft, and the
 * truth fences that keep the panel from reading as live data, as a diagnosis,
 * or as anything the grower did not record. The photo files are read from
 * disk to prove they carry no embedded metadata.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  LANDING_REAL_RUN_HERO,
  type LandingRealRunEntry,
} from "@/constants/landingRealRunHeroCopy";

const entries: ReadonlyArray<LandingRealRunEntry> = LANDING_REAL_RUN_HERO.entries;

/** Every string a visitor can read on the panel. */
const visibleCopy: ReadonlyArray<string> = [
  LANDING_REAL_RUN_HERO.heading,
  LANDING_REAL_RUN_HERO.subheading,
  LANDING_REAL_RUN_HERO.provenance,
  LANDING_REAL_RUN_HERO.photo.alt,
  LANDING_REAL_RUN_HERO.photo.caption,
  ...entries.flatMap((entry) => [
    entry.dateLabel,
    entry.detailLabel,
    entry.text,
    ...(entry.reading ? [entry.reading.text, entry.reading.sourceLabel] : []),
  ]),
];

/** Chunk ids of a WebP file, in file order (RIFF container walk). */
function webpChunkIds(bytes: Buffer): string[] {
  const ids: string[] = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const size = bytes.readUInt32LE(offset + 4);
    ids.push(bytes.toString("latin1", offset, offset + 4));
    offset += 8 + size + (size % 2);
  }
  return ids;
}

describe("homepage real-run hero copy", () => {
  it("names the run, its span and where it came from", () => {
    expect(LANDING_REAL_RUN_HERO.heading).toBe("Skunk Gas Run");
    expect(LANDING_REAL_RUN_HERO.subheading).toBe(
      "Pheno hunt · SG-1 to SG-10 · Sep 2 to Dec 7, 2026",
    );
    expect(LANDING_REAL_RUN_HERO.provenance).toBe(
      "From a real run in the founder's tent. Recorded, not live.",
    );
  });

  it("carries exactly the five approved lines, in order", () => {
    expect(entries.map((entry) => [entry.dateLabel, entry.detailLabel, entry.text])).toEqual([
      [
        "Sep 2",
        "SG-1 · Note",
        "Day 1 in Veg Tent. Ten phenos, SG-1 through SG-10, in 70/30 coco/perlite. Tent by manual reading: 71°F, 70% RH.",
      ],
      ["Oct 14", "Stage", "Flipped from veg to flower."],
      [
        "Oct 14",
        "SG-9 · Note",
        "Male selection candidate: strong vigor and nice structure. Kept in veg as a possible stud.",
      ],
      [
        "Nov 24",
        "Flower day 41",
        "Pistil hairs are retreating into the bracts, and buds are starting to bulk up.",
      ],
      [
        "Dec 7",
        "Harvest",
        "Harvested all of the tops that would fit in the Vcure. Plan: leave the bottoms for about another week.",
      ],
    ]);
  });

  it("keeps the lines in date order and inside the span the subheading states", () => {
    const isoDates = entries.map((entry) => entry.isoDate);
    expect(isoDates).toEqual([
      "2026-09-02",
      "2026-10-14",
      "2026-10-14",
      "2026-11-24",
      "2026-12-07",
    ]);
    expect([...isoDates].sort()).toEqual(isoDates);
    expect(entries[0].dateLabel).toBe("Sep 2");
    expect(entries[entries.length - 1].dateLabel).toBe("Dec 7");
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length);
  });

  it("labels its one climate chip as a manual reading, never as live", () => {
    const withReading = entries.filter((entry) => entry.reading !== undefined);
    expect(withReading.map((entry) => entry.id)).toEqual(["flower-day-41"]);
    expect(withReading[0].reading).toEqual({
      source: "manual",
      text: "76.1°F · 56% RH · VPD 1.36 kPa",
      sourceLabel: "manual reading",
    });
  });

  it("pairs the photo with the flower day 41 entry and reserves its space", () => {
    const { photo } = LANDING_REAL_RUN_HERO;
    const dayFortyOne = entries.find((entry) => entry.id === "flower-day-41");
    expect(photo.caption).toBe("Nov 24 · Flower day 41");
    expect(photo.caption).toBe(`${dayFortyOne?.dateLabel} · ${dayFortyOne?.detailLabel}`);
    expect(photo.alt).toBe("Flowering canopy under a trellis net in the grow tent.");
    expect(photo.src).toBe("/landing/skunk-gas-run-flower-day-41-1280.webp");
    expect(photo.srcSet.split(", ")).toEqual([
      "/landing/skunk-gas-run-flower-day-41-640.webp 640w",
      "/landing/skunk-gas-run-flower-day-41-1280.webp 1280w",
    ]);
    expect([photo.width, photo.height]).toEqual([1280, 720]);
  });

  it("ships photo files that are WebP with no embedded location or camera metadata", () => {
    const paths = LANDING_REAL_RUN_HERO.photo.srcSet
      .split(", ")
      .map((candidate) => candidate.split(" ")[0]);
    expect(paths).toHaveLength(2);
    for (const publicPath of paths) {
      const bytes = readFileSync(resolve(__dirname, "../../public", `.${publicPath}`));
      expect(bytes.toString("latin1", 0, 4)).toBe("RIFF");
      expect(bytes.toString("latin1", 8, 12)).toBe("WEBP");
      const chunkIds = webpChunkIds(bytes);
      expect(chunkIds.length).toBeGreaterThan(0);
      expect(chunkIds).not.toContain("EXIF");
      expect(chunkIds).not.toContain("XMP ");
    }
  });

  it("says the run is recorded and uses the word live only to deny it", () => {
    const copy = visibleCopy.join("\n");
    expect(LANDING_REAL_RUN_HERO.provenance).toMatch(/Recorded, not live\./);
    expect(copy.match(/\blive\b/gi) ?? []).toEqual(["live"]);
    expect(copy).not.toMatch(/real[-\s]?time|right now|\bcurrent(ly)?\b|\btoday\b/i);
  });

  it("leaves out the grower's name and the diary's attribution tags", () => {
    const copy = visibleCopy.join("\n");
    expect(copy).not.toMatch(/cheek/i);
    expect(copy).not.toMatch(/owner[-\s]?(reported|observed)/i);
    expect(copy).not.toMatch(/dictated/i);
    expect(copy).not.toMatch(/@|https?:\/\//i);
  });

  it("stays an observation: no diagnosis, feeding advice or equipment-control claim", () => {
    const copy = visibleCopy.join("\n");
    expect(copy).not.toMatch(/diagnos|deficien|toxicit|\bcure[sd]?\b|guarantee/i);
    expect(copy).not.toMatch(/\b(ml|tsp|ppm|EC)\b/);
    expect(copy).not.toMatch(/autopilot|automat|controls?\s+your/i);
    expect(copy).not.toMatch(/\b(demo|sample|example)\b/i);
    expect(copy).not.toMatch(/AI (Doctor|Plant Check|Coach)/i);
  });
});
