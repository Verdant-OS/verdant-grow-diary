/**
 * Quick Log Feed in ml, L or gal: conversion, limits, messages and drafts.
 * The saved amounts stay volume_ml and runoff_ml.
 */
import { describe, expect, it } from "vitest";

import {
  feedingFormReasonToUnitHelper,
  feedVolumeFieldLabel,
  feedVolumePlaceholder,
} from "@/constants/quickLogFeedingVolumeUnitCopy";
import {
  buildFeedingFormPayload,
  EMPTY_QUICKLOG_FEEDING_FORM,
  feedingFormReasonToHelper,
  isFeedingFormPristine,
  type QuickLogFeedingFormState,
} from "@/lib/quickLogFeedingFormViewModel";
import {
  DEFAULT_FEEDING_ENTRY_UNIT,
  feedingEntryDisplayText,
  feedingEntryToCanonicalMlText,
  feedingSavesAsMlAmount,
  maxFeedingEntryAmount,
} from "@/lib/quickLogFeedingVolumeUnitRules";
import {
  parseQuickLogObservationDraft,
  quickLogFeedingDraftFields,
} from "@/lib/quickLogObservationDraftRules";
import { WATER_ENTRY_UNITS, type WaterEntryUnit } from "@/lib/quickLogWaterVolumeUnitRules";

const FEED_FORM = {
  selectedKey: "plant:plant-1",
  action: "feed",
  volumeMl: "",
  note: "",
  temperatureC: "",
  humidityPct: "",
  vpdKpa: "",
};

function map(typed: { volume: string; runoff?: string }, unit: WaterEntryUnit) {
  const form: QuickLogFeedingFormState = {
    ...EMPTY_QUICKLOG_FEEDING_FORM,
    lineId: "veg-week-3",
    products: [{ name: "Base A", amount: "2", unit: "ml_per_l" }],
    volumeEntryUnit: unit,
    volumeEntryText: typed.volume,
    volumeMl: feedingEntryToCanonicalMlText(typed.volume, unit),
    runoffEntryText: typed.runoff ?? "",
    runoffMl: feedingEntryToCanonicalMlText(typed.runoff ?? "", unit),
  };
  return buildFeedingFormPayload({ growId: "g-1", idempotencyKey: "feed-units-1", form });
}

function savedAmounts(typed: { volume: string; runoff?: string }, unit: WaterEntryUnit) {
  const result = map(typed, unit);
  if (!result.ok) throw new Error(result.reason);
  return [result.payload.volume_ml, result.payload.runoff_ml];
}

function reasonFor(typed: { volume: string; runoff?: string }, unit: WaterEntryUnit) {
  const result = map(typed, unit);
  return result.ok ? "ok" : result.reason;
}

describe("feedingEntryToCanonicalMlText", () => {
  it.each([
    ["750", "ml", "750"],
    ["12.5", "ml", "12.5"],
    [" 1e3 ", "ml", " 1e3 "],
    ["1", "L", "1000"],
    ["0.75", "L", "750"],
    ["1.2345", "L", "1235"],
    ["1", "gal", "3785"],
    ["1.5", "gal", "5678"],
    [".5", "gal", "1893"],
    ["0", "L", "0"],
    ["", "gal", ""],
    ["  ", "L", ""],
  ] as const)("%j in %s is %j", (text, unit, expected) => {
    expect(feedingEntryToCanonicalMlText(text, unit)).toBe(expected);
  });

  it.each(["1e3", "0x10", "Infinity", "abc", "1,5", `0.5${"0".repeat(80)}`, `${"0".repeat(80)}1`])(
    "never passes unreadable %j on as if it were ml",
    (text) => {
      for (const unit of ["L", "gal"] as const) {
        expect(Number(feedingEntryToCanonicalMlText(text, unit))).toBeNaN();
      }
    },
  );
});

describe("the feeding payload stays in ml", () => {
  it("saves the converted amounts under the same two fields", () => {
    expect(savedAmounts({ volume: "750", runoff: "150" }, "ml")).toEqual([750, 150]);
    expect(savedAmounts({ volume: "1.5", runoff: "0.25" }, "L")).toEqual([1500, 250]);
    expect(savedAmounts({ volume: "1", runoff: "0.25" }, "gal")).toEqual([3785, 946]);
  });

  it("keeps a zero runoff and drops a blank one", () => {
    for (const unit of WATER_ENTRY_UNITS) {
      expect(savedAmounts({ volume: "1", runoff: "0" }, unit)[1]).toBe(0);
      expect(savedAmounts({ volume: "1", runoff: "" }, unit)[1]).toBeUndefined();
    }
  });

  it("gives blank, zero, negative, invalid and too-large amounts the same reasons in every unit", () => {
    const tooLarge = { ml: "1000001", L: "1000.001", gal: "264.2" } as const;
    for (const unit of WATER_ENTRY_UNITS) {
      expect(reasonFor({ volume: "" }, unit)).toBe("volume_ml:missing");
      expect(reasonFor({ volume: "0" }, unit)).toBe("volume_ml:invalid");
      expect(reasonFor({ volume: "-1" }, unit)).toBe("volume_ml:invalid");
      expect(reasonFor({ volume: "abc" }, unit)).toBe("volume_ml:invalid");
      expect(reasonFor({ volume: tooLarge[unit] }, unit)).toBe("volume_ml:invalid");
      expect(reasonFor({ volume: "1", runoff: "-1" }, unit)).toBe("runoff_ml:out_of_range");
      expect(reasonFor({ volume: "1", runoff: "abc" }, unit)).toBe("numeric:invalid");
      expect(reasonFor({ volume: "1", runoff: tooLarge[unit] }, unit)).toBe(
        "runoff_ml:out_of_range",
      );
    }
    expect(reasonFor({ volume: "1e3" }, "L")).toBe("volume_ml:invalid");
    expect(reasonFor({ volume: "1", runoff: "0x10" }, "gal")).toBe("numeric:invalid");
  });

  it("accepts the exact ceiling", () => {
    expect(savedAmounts({ volume: "1000", runoff: "1000" }, "L")).toEqual([1_000_000, 1_000_000]);
  });
});

describe("copy", () => {
  it("names the unit in labels, hints and amount messages", () => {
    expect(DEFAULT_FEEDING_ENTRY_UNIT).toBe("ml");
    expect(WATER_ENTRY_UNITS.map(feedVolumeFieldLabel)).toEqual([
      "Applied volume (ml)",
      "Applied volume (L)",
      "Applied volume (gal)",
    ]);
    expect(WATER_ENTRY_UNITS.map(feedVolumePlaceholder)).toEqual([
      "e.g. 750",
      "e.g. 1.5",
      "e.g. 0.5",
    ]);
    expect(WATER_ENTRY_UNITS.map(maxFeedingEntryAmount)).toEqual(["1,000,000", "1,000", "264.1"]);
    expect(feedingFormReasonToUnitHelper("volume_ml:invalid", "L")).toBe(
      "Applied volume must be a positive number of liters, up to 1,000 L.",
    );
    expect(feedingFormReasonToUnitHelper("volume_ml:invalid", "gal")).toBe(
      "Applied volume must be a positive number of gallons, up to 264.1 gal.",
    );
    expect(feedingFormReasonToUnitHelper("runoff_ml:out_of_range", "L")).toBe(
      "Runoff volume must be between 0 and 1,000 L.",
    );
  });

  it("leaves every ml message and every other message as it was", () => {
    for (const reason of [
      "volume_ml:invalid",
      "volume_ml:out_of_range",
      "runoff_ml:out_of_range",
    ]) {
      expect(feedingFormReasonToUnitHelper(reason, "ml")).toBe(feedingFormReasonToHelper(reason));
    }
    for (const reason of ["volume_ml:missing", "numeric:invalid", "line_id:missing", "ph:x"]) {
      expect(feedingFormReasonToUnitHelper(reason, "gal")).toBe(feedingFormReasonToHelper(reason));
    }
  });

  it("shows a saved ml only for an amount that would save", () => {
    expect(feedingSavesAsMlAmount("3785")).toBe("3,785");
    expect(feedingSavesAsMlAmount("750.5")).toBe("750.5");
    expect(feedingSavesAsMlAmount("1000000")).toBe("1,000,000");
    for (const text of ["", " ", "0", "-1", "1e3 L", "1000001"]) {
      expect(feedingSavesAsMlAmount(text)).toBeNull();
    }
  });

  it("shows typed text as typed, a stored ml in the unit, and never hides a stored amount", () => {
    expect(feedingEntryDisplayText("0.50", "1893", "gal")).toBe("0.50");
    expect(feedingEntryDisplayText("", "", "L")).toBe("");
    for (const [ml, shown] of [
      ["", ["", "", ""]],
      ["0", ["0", "0", "0"]],
      ["750", ["750", "0.75", "0.2"]],
      ["-1", ["-1", "-1", "-1"]],
      ["abc", ["abc", "abc", "abc"]],
    ] as const) {
      expect(WATER_ENTRY_UNITS.map((unit) => feedingEntryDisplayText(undefined, ml, unit))).toEqual(
        shown,
      );
    }
  });
});

describe("drafts", () => {
  const draftOf = (feeding: Record<string, unknown>) =>
    parseQuickLogObservationDraft({ form: FEED_FORM, feeding })?.feeding;

  it("brings back the unit and the text that were typed", () => {
    expect(
      draftOf({
        volumeMl: "5678",
        runoffMl: "946",
        volumeEntryUnit: "gal",
        volumeEntryText: "1.5",
        runoffEntryText: "0.25",
      }),
    ).toEqual({
      ...EMPTY_QUICKLOG_FEEDING_FORM,
      volumeMl: "5678",
      runoffMl: "946",
      volumeEntryUnit: "gal",
      volumeEntryText: "1.5",
      runoffEntryText: "0.25",
    });
  });

  it("reads an older draft's bare numbers as ml", () => {
    expect(draftOf({ volumeMl: "750", runoffMl: "150" })).toEqual({
      ...EMPTY_QUICKLOG_FEEDING_FORM,
      volumeMl: "750",
      runoffMl: "150",
    });
  });

  it("keeps the stored ml when typed text has no known unit or no longer matches it", () => {
    expect(draftOf({ volumeMl: "750", volumeEntryUnit: "quart", volumeEntryText: "3" })).toEqual({
      ...EMPTY_QUICKLOG_FEEDING_FORM,
      volumeMl: "750",
    });
    expect(draftOf({ volumeMl: "750", volumeEntryUnit: "L", volumeEntryText: "750" })).toEqual({
      ...EMPTY_QUICKLOG_FEEDING_FORM,
      volumeMl: "750",
      volumeEntryUnit: "L",
    });
  });

  it("does not treat a chosen unit on its own as an entry", () => {
    const unitOnly = { ...EMPTY_QUICKLOG_FEEDING_FORM, volumeEntryUnit: "gal" as const };
    expect(isFeedingFormPristine(unitOnly)).toBe(true);
    expect(quickLogFeedingDraftFields(unitOnly, null)).toBeNull();
    const defaults = { ...EMPTY_QUICKLOG_FEEDING_FORM, lineId: "line-1" };
    expect(quickLogFeedingDraftFields({ ...defaults, volumeEntryUnit: "L" }, defaults)).toBeNull();
  });
});
