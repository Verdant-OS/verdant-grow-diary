/**
 * Pins the two discovery links for /guides/ac-infinity-app-vs-grow-diary (#3168):
 * the back-link from the AC Infinity data logging guide, and its public/llms.txt entry.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { findGuideBySlug } from "@/constants/verdantSeoContent";

const ROOT = resolve(__dirname, "../..");
const SLUG = "ac-infinity-app-vs-grow-diary";

describe("AC Infinity app vs grow diary guide links", () => {
  it("is linked from the AC Infinity data logging guide", () => {
    const guide = findGuideBySlug("ac-infinity-data-logging");
    expect(guide).not.toBeNull();
    expect(guide?.related).toContain(SLUG);
  });

  it("is listed in public/llms.txt", () => {
    const text = readFileSync(resolve(ROOT, "public/llms.txt"), "utf8");
    expect(text).toContain(`(/guides/${SLUG})`);
  });
});
