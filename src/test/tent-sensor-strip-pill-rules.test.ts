// The status pill on the Grow → Tent sensor strip (Cheek, 2026-12-25): one
// honest word for the reading's state, and never "Live" for anything that is
// not a verified live reading.
import { describe, expect, it } from "vitest";
import { LIVE_CURRENT_STATE_STALE_MS } from "@/lib/sensorTruthCanon";
import { SENSOR_TRUTH_FUTURE_SKEW_MS } from "@/constants/sensorTruthRanges";
import {
  buildTentSensorStripPill,
  formatTentSensorStripAge,
  resolveTentSensorReadState,
  tentSensorStripClimateQuality,
  tentSensorStripEmptyCopy,
  tentSensorStripPillStatesAge,
} from "@/lib/tentSensorStripPillRules";
import type { TentSensorStripFreshness } from "@/lib/tentSensorStripRules";

const NOW = Date.parse("2026-12-25T15:00:00.000Z");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const ago = (ms: number) => new Date(NOW - ms).toISOString();

function single(ageMs: number, stale = false): TentSensorStripFreshness {
  return { kind: "single", sourceLabel: "Sensor", capturedAt: ago(ageMs), stale };
}

type Input = Parameters<typeof buildTentSensorStripPill>[0];
function pill(over: Partial<Input> = {}) {
  return buildTentSensorStripPill({
    read: "ready",
    manualRead: "ready",
    freshness: single(4 * MINUTE),
    source: "live",
    sensorCapturedAt: ago(4 * MINUTE),
    quality: "ok",
    hasStoredReadings: true,
    nowMs: NOW,
    ...over,
  });
}

describe("resolveTentSensorReadState", () => {
  it("separates loading, ready, failed and timed out", () => {
    expect(resolveTentSensorReadState({ isPending: true, isError: false, timedOut: false })).toBe(
      "loading",
    );
    expect(resolveTentSensorReadState({ isPending: true, isError: false, timedOut: true })).toBe(
      "failed",
    );
    expect(resolveTentSensorReadState({ isPending: false, isError: true, timedOut: false })).toBe(
      "failed",
    );
    expect(resolveTentSensorReadState({ isPending: false, isError: false, timedOut: false })).toBe(
      "ready",
    );
  });
});

describe("formatTentSensorStripAge", () => {
  it.each([
    [-2 * MINUTE, "just now"],
    [0, "just now"],
    [59_999, "just now"],
    [MINUTE, "1m ago"],
    [59 * MINUTE + 59_999, "59m ago"],
    [HOUR, "1h ago"],
    [24 * HOUR - 1, "23h ago"],
    // Days only past 24 hours: a manual reading is still current at exactly 24.
    [24 * HOUR, "24h ago"],
    [24 * HOUR + 1, "1d ago"],
    [75 * HOUR, "3d ago"],
  ])("formats %i ms as %s", (ageMs, label) => {
    expect(formatTentSensorStripAge(ageMs)).toBe(label);
  });
});

describe("buildTentSensorStripPill", () => {
  it("says Live only for a verified live reading", () => {
    expect(pill()).toEqual({ kind: "live", label: "Live · 4m ago" });
    expect(pill({ source: "pi_bridge" })).toEqual({ kind: "live", label: "Live · 4m ago" });
  });

  it.each([
    ["manual", "Manual · 4m ago"],
    ["diary", "Diary · 4m ago"],
    ["csv", "CSV · 4m ago"],
    ["sim", "Simulated · 4m ago"],
    ["demo", "Demo · 4m ago"],
    ["unverified", "Unverified · 4m ago"],
    ["unavailable", "Unverified · 4m ago"],
    ["constructor", "Unverified · 4m ago"],
    [null, "Unverified · 4m ago"],
  ])("never calls source %s live", (source, label) => {
    expect(pill({ source })).toEqual({ kind: "other", label });
  });

  it("shows a stale reading's age in minutes, hours or days", () => {
    const aged = (ageMs: number) => pill({ freshness: single(ageMs, true) });
    expect(aged(LIVE_CURRENT_STATE_STALE_MS + MINUTE)).toEqual({
      kind: "stale",
      label: "Stale · 16m ago",
    });
    expect(aged(6 * HOUR).label).toBe("Stale · 6h ago");
    expect(aged(75 * HOUR).label).toBe("Stale · 3d ago");
  });

  it("follows the page's stale flag instead of a threshold of its own", () => {
    expect(pill({ freshness: single(6 * HOUR, false), source: "manual" }).label).toBe(
      "Manual · 6h ago",
    );
    expect(pill({ source: "stale" })).toEqual({ kind: "stale", label: "Stale · 4m ago" });
  });

  it("keeps a hand-typed value's own label over a failed sensor read, and says so (Seat A P1)", () => {
    const note = "Couldn't load sensor readings.";
    const shown = { read: "failed", freshness: single(30 * MINUTE) } as const;
    expect(pill({ ...shown, source: "manual" })).toEqual({
      kind: "other",
      label: "Manual · 30m ago",
      note,
    });
    expect(pill({ ...shown, source: "diary" })).toEqual({
      kind: "other",
      label: "Diary · 30m ago",
      note,
    });
    expect(pill({ read: "failed", source: "manual", freshness: single(25 * HOUR, true) })).toEqual({
      kind: "stale",
      label: "Stale · 1d ago",
      note,
    });
    // The sensor still supplies part of a mixed reading.
    const mixed = { kind: "mixed", sensorSourceLabel: "Sensor", stale: false } as const;
    expect(pill({ read: "failed", source: "manual", freshness: mixed }).label).toBe(
      "Sensor offline",
    );
    expect(pill({ source: "manual" }).note).toBeUndefined();
  });

  it("says nothing is missing until the hand-typed read answered too (Seat A P2)", () => {
    const none = { kind: "none" } as const;
    for (const hasStoredReadings of [false, true]) {
      const empty = { freshness: none, hasStoredReadings };
      expect(pill({ ...empty, manualRead: "loading" })).toEqual({
        kind: "loading",
        label: "Checking…",
      });
      expect(pill({ ...empty, manualRead: "failed" })).toEqual({
        kind: "unchecked",
        label: "Couldn't check",
      });
      expect(pill({ ...empty, manualRead: "failed", read: "failed" }).label).toBe("Sensor offline");
    }
  });

  it("says Sensor offline when the read failed, even over a kept reading", () => {
    expect(pill({ read: "failed" })).toEqual({ kind: "offline", label: "Sensor offline" });
    expect(pill({ read: "failed", freshness: { kind: "none" } }).label).toBe("Sensor offline");
  });

  it("separates still checking, no sensor linked and no usable reading", () => {
    const none = { kind: "none" } as const;
    expect(pill({ freshness: none, read: "loading", hasStoredReadings: false })).toEqual({
      kind: "loading",
      label: "Checking…",
    });
    expect(pill({ freshness: none, hasStoredReadings: false })).toEqual({
      kind: "not-linked",
      label: "No sensor linked",
    });
    expect(pill({ freshness: none, hasStoredReadings: true })).toEqual({
      kind: "no-reading",
      label: "No reading",
    });
  });

  it("flags a missing or future capture time instead of guessing an age", () => {
    const at = (capturedAt: string | null) =>
      pill({ freshness: { kind: "single", sourceLabel: "Sensor", capturedAt, stale: false } });
    expect(at(null)).toEqual({ kind: "untimed", label: "Time unknown" });
    expect(at("not a time")).toEqual({ kind: "untimed", label: "Time unknown" });
    expect(at(ago(-SENSOR_TRUTH_FUTURE_SKEW_MS)).label).toBe("Live · just now");
    expect(at(ago(-SENSOR_TRUTH_FUTURE_SKEW_MS - 1))).toEqual({
      kind: "invalid",
      label: "Invalid time",
    });
  });

  it("keeps an invalid reading apart from stale and live", () => {
    expect(pill({ source: "invalid" })).toEqual({ kind: "invalid", label: "Invalid · 4m ago" });
    expect(pill({ source: "invalid", freshness: single(6 * HOUR, true) }).kind).toBe("invalid");
  });

  it("never calls a value the truth checks doubt live", () => {
    expect(pill({ quality: "rejected" })).toEqual({ kind: "invalid", label: "Invalid · 4m ago" });
    expect(pill({ quality: "suspicious" })).toEqual({
      kind: "other",
      label: "Unverified · 4m ago",
    });
  });

  it("ages a mixed reading by its sensor half and never calls it live", () => {
    const mixed = (stale: boolean): Partial<Input> => ({
      freshness: { kind: "mixed", sensorSourceLabel: "Sensor", stale },
      source: "manual",
      sensorCapturedAt: ago(2 * HOUR),
    });
    expect(pill(mixed(false))).toEqual({ kind: "other", label: "Mixed · 2h ago" });
    expect(pill(mixed(true))).toEqual({ kind: "stale", label: "Stale · 2h ago" });
  });
});

describe("tentSensorStripClimateQuality", () => {
  const sensorOnly = { temp: false, rh: false };
  it("judges only the values the sensor still supplies", () => {
    const badTemp = { invalidFields: ["temp" as const], suspiciousFields: [] };
    expect(tentSensorStripClimateQuality(badTemp, sensorOnly)).toBe("rejected");
    expect(tentSensorStripClimateQuality(badTemp, { temp: true, rh: false })).toBe("ok");
    const stuckRh = { invalidFields: [], suspiciousFields: ["rh" as const] };
    expect(tentSensorStripClimateQuality(stuckRh, sensorOnly)).toBe("suspicious");
    expect(tentSensorStripClimateQuality(stuckRh, { temp: false, rh: true })).toBe("ok");
  });

  it("ignores metrics the strip does not show, and a missing check", () => {
    const badSoil = { invalidFields: ["soil" as const], suspiciousFields: [] };
    expect(tentSensorStripClimateQuality(badSoil, sensorOnly)).toBe("ok");
    expect(tentSensorStripClimateQuality(null, sensorOnly)).toBe("ok");
  });
});

describe("strip copy around the pill", () => {
  it("says none yet only after every read came back empty", () => {
    expect(tentSensorStripEmptyCopy(["loading", "ready"])).toBe("Loading readings…");
    expect(tentSensorStripEmptyCopy(["ready", "loading"])).toBe("Loading readings…");
    expect(tentSensorStripEmptyCopy(["failed", "loading"])).toBe("Loading readings…");
    expect(tentSensorStripEmptyCopy(["failed", "ready"])).toBe("Couldn't load readings.");
    expect(tentSensorStripEmptyCopy(["ready", "failed"])).toBe("Couldn't load readings.");
    expect(tentSensorStripEmptyCopy(["ready", "ready"])).toBe("No readings yet.");
  });

  it("drops the second age only when the pill already states one", () => {
    expect(tentSensorStripPillStatesAge(pill())).toBe(true);
    expect(tentSensorStripPillStatesAge(pill({ freshness: single(6 * HOUR, true) }))).toBe(true);
    expect(tentSensorStripPillStatesAge(pill({ read: "failed" }))).toBe(false);
    expect(tentSensorStripPillStatesAge(pill({ freshness: single(-HOUR) }))).toBe(false);
  });
});
