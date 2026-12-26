/**
 * growTargetRangeRules — humidity targets cannot be saved outside 0–100 %.
 *
 * Regression: a QA-SYNTH grow saved humidity targets -5 to
 * 99999999999999999999 with no warning (prod build 7d5c55f5, 2026-12-14),
 * because the editor only checked min ≤ max.
 */
import { describe, expect, it } from "vitest";
import {
  GROW_TARGET_ENTRY_BOUNDS,
  findGrowTargetRangeError,
  parseGrowTargetInput,
  type GrowTargetRangeField,
} from "@/lib/growTargetRangeRules";
import { FIELDS, rowToForm } from "@/components/GrowTargetsEditor";
import { RH_PCT_RANGE } from "@/constants/sensorTruthRanges";

const RH_ONLY: readonly GrowTargetRangeField[] = [{ key: "rh", label: "Humidity" }];

function rh(min: string, max: string) {
  return findGrowTargetRangeError({ rh_min: min, rh_max: max }, RH_ONLY);
}

describe("humidity entry bounds", () => {
  it("uses the shared physical RH range (0..100 %)", () => {
    expect(GROW_TARGET_ENTRY_BOUNDS.rh).toEqual({ min: 0, max: 100, unit: "%" });
    expect(GROW_TARGET_ENTRY_BOUNDS.rh?.min).toBe(RH_PCT_RANGE.min);
    expect(GROW_TARGET_ENTRY_BOUNDS.rh?.max).toBe(RH_PCT_RANGE.max);
  });

  it("blocks the reported values (-5 to 99999999999999999999)", () => {
    expect(rh("-5", "99999999999999999999")).toBe("Humidity min must be between 0 and 100%");
    expect(rh("40", "99999999999999999999")).toBe("Humidity max must be between 0 and 100%");
  });

  it("accepts the inclusive edges 0 and 100", () => {
    expect(rh("0", "100")).toBeNull();
    expect(rh("0", "0")).toBeNull();
    expect(rh("100", "100")).toBeNull();
  });

  it("rejects values just outside the edges", () => {
    expect(rh("-0.01", "60")).toBe("Humidity min must be between 0 and 100%");
    expect(rh("40", "100.01")).toBe("Humidity max must be between 0 and 100%");
    expect(rh("101", "")).toBe("Humidity min must be between 0 and 100%");
    expect(rh("", "-1")).toBe("Humidity max must be between 0 and 100%");
  });

  it("accepts a typical range and one-sided bounds", () => {
    expect(rh("40", "60")).toBeNull();
    expect(rh("55", "")).toBeNull();
    expect(rh("", "65")).toBeNull();
  });

  it("treats empty and whitespace as no target", () => {
    expect(rh("", "")).toBeNull();
    expect(rh("   ", "  ")).toBeNull();
  });

  it("is null-safe for missing keys", () => {
    expect(findGrowTargetRangeError({}, RH_ONLY)).toBeNull();
    expect(findGrowTargetRangeError({ rh_min: null, rh_max: undefined }, RH_ONLY)).toBeNull();
  });

  it("still blocks min above max inside the bounds", () => {
    expect(rh("70", "40")).toBe("Humidity min must be ≤ max");
  });

  it("reports the bound problem before the order problem", () => {
    expect(rh("150", "40")).toBe("Humidity min must be between 0 and 100%");
  });
});

describe("other fields keep their existing behavior", () => {
  it("only humidity has an entry bound", () => {
    expect(Object.keys(GROW_TARGET_ENTRY_BOUNDS)).toEqual(["rh"]);
  });

  it("min above max is still blocked for temperature, with the same message", () => {
    expect(findGrowTargetRangeError({ temp_min: "30", temp_max: "20" }, FIELDS)).toBe(
      "Temperature min must be ≤ max",
    );
  });

  it("values outside 0..100 on non-humidity fields are not newly blocked", () => {
    expect(findGrowTargetRangeError({ ppfd_min: "200", ppfd_max: "1200" }, FIELDS)).toBeNull();
    expect(findGrowTargetRangeError({ temp_min: "-5", temp_max: "200" }, FIELDS)).toBeNull();
  });

  it("checks fields in editor order and returns the first problem", () => {
    const form = { temp_min: "30", temp_max: "20", rh_min: "-5", rh_max: "60" };
    expect(findGrowTargetRangeError(form, FIELDS)).toBe("Temperature min must be ≤ max");
  });

  it("the editor field list still covers humidity", () => {
    expect(FIELDS.map((f) => f.key)).toContain("rh");
  });
});

describe("existing rows are read as stored, not rewritten", () => {
  it("loads an impossible stored humidity range unchanged and flags it", () => {
    const stored = { rh_min: -5, rh_max: 1e20 };
    const form = rowToForm(stored, "celsius");
    expect(form.rh_min).toBe("-5");
    expect(Number(form.rh_max)).toBe(1e20);
    expect(stored).toEqual({ rh_min: -5, rh_max: 1e20 });
    expect(findGrowTargetRangeError(form, FIELDS)).toBe("Humidity min must be between 0 and 100%");
  });

  it("loads a valid stored range with no error", () => {
    const form = rowToForm({ rh_min: 45, rh_max: 65 }, "fahrenheit");
    expect(findGrowTargetRangeError(form, FIELDS)).toBeNull();
  });

  it("loads a row with no humidity targets with no error", () => {
    const form = rowToForm({ rh_min: null, rh_max: null }, "celsius");
    expect(findGrowTargetRangeError(form, FIELDS)).toBeNull();
  });
});

describe("parseGrowTargetInput", () => {
  it("parses numbers and keeps blank as null", () => {
    expect(parseGrowTargetInput("42.5")).toBe(42.5);
    expect(parseGrowTargetInput("0")).toBe(0);
    expect(parseGrowTargetInput("")).toBeNull();
    expect(parseGrowTargetInput(" ")).toBeNull();
    expect(parseGrowTargetInput(undefined)).toBeNull();
    expect(parseGrowTargetInput(null)).toBeNull();
  });

  it("keeps the earlier non-finite behavior (null)", () => {
    expect(parseGrowTargetInput("abc")).toBeNull();
    expect(parseGrowTargetInput("Infinity")).toBeNull();
  });
});
