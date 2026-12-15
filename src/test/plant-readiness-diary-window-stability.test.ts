import { describe, expect, it } from "vitest";
import { readinessDiaryWindowSinceIso } from "@/hooks/usePlantReadinessDiaryWindow";

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const SKEW_MS = 2 * 60 * 1000;

describe("readiness diary window start", () => {
  it("stays the same across a re-render inside one minute", () => {
    const now = Date.parse("2026-06-15T12:00:30.000Z");
    const first = readinessDiaryWindowSinceIso(now, WINDOW_MS, SKEW_MS);
    const second = readinessDiaryWindowSinceIso(now + 1000, WINDOW_MS, SKEW_MS);
    expect(second).toBe(first);
    const later = readinessDiaryWindowSinceIso(now + 61_000, WINDOW_MS, SKEW_MS);
    expect(later).not.toBe(first);
  });
});
