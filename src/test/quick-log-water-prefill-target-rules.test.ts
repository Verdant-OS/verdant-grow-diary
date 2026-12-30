/** Pure rules: which water amount a target change clears. Synthetic values only. */
import { describe, expect, it } from "vitest";
import {
  clearQuickLogWaterAmount,
  decideQuickLogWaterPrefillForTarget,
  isQuickLogWaterPrefillUntouched,
  markQuickLogWaterPrefill,
  readQuickLogWaterPrefillAmount,
} from "@/lib/quickLogWaterPrefillTargetRules";
import {
  parseQuickLogObservationDraft,
  restorableQuickLogObservationDraft,
} from "@/lib/quickLogObservationDraftRules";
import { EMPTY_QUICKLOG_WATERING_FORM } from "@/lib/quickLogWateringFormViewModel";

const PLANT_1 = "plant:p1";
const PLANT_2 = "plant:p2";
const TENT = "tent:t1";
const filled = { ...EMPTY_QUICKLOG_WATERING_FORM, volumeMl: "1500" };
const mark = markQuickLogWaterPrefill(PLANT_1, filled);

describe("markQuickLogWaterPrefill", () => {
  it("remembers the amount and whose it was", () => {
    expect(mark).toEqual({ targetKey: PLANT_1, volumeMl: "1500" });
  });

  it("has nothing to remember for an empty box or no target", () => {
    expect(markQuickLogWaterPrefill(PLANT_1, EMPTY_QUICKLOG_WATERING_FORM)).toBeNull();
    expect(markQuickLogWaterPrefill(null, filled)).toBeNull();
    expect(markQuickLogWaterPrefill(" ", filled)).toBeNull();
  });
});

describe("decideQuickLogWaterPrefillForTarget", () => {
  const decide = (targetKey: string | null, form = filled, prefill = mark) =>
    decideQuickLogWaterPrefillForTarget({ prefill, targetKey, form });

  it("leaves everything alone on the same target or without a prefill", () => {
    expect(decide(PLANT_1)).toBe("none");
    expect(decide(PLANT_2, filled, null)).toBe("none");
  });

  it("clears an untouched amount on another plant, the whole tent, or no target", () => {
    expect(decide(PLANT_2)).toBe("clear");
    expect(decide(TENT)).toBe("clear");
    expect(decide(null)).toBe("clear");
  });

  it("keeps an amount the grower changed, emptied, or typed again", () => {
    expect(decide(PLANT_2, { ...filled, volumeMl: "1200", volumeEntryText: "1200" })).toBe("keep");
    expect(decide(PLANT_2, { ...filled, volumeMl: "", volumeEntryText: "" })).toBe("keep");
    expect(decide(PLANT_2, { ...filled, volumeEntryText: "1500" })).toBe("keep");
    expect(decide(PLANT_2, { ...filled, volumeMl: "0", volumeEntryText: "0" })).toBe("keep");
  });

  it("still clears when only the display unit or another reading changed", () => {
    expect(decide(PLANT_2, { ...filled, volumeEntryUnit: "gal" })).toBe("clear");
    expect(decide(PLANT_2, { ...filled, ph: "6.2", runoffMl: "0" })).toBe("clear");
  });

  it("matches a repeated amount by its stored ml and its text", () => {
    const repeated = {
      ...EMPTY_QUICKLOG_WATERING_FORM,
      volumeMl: "18927.05892",
      volumeEntryUnit: "gal" as const,
      volumeEntryText: "5",
    };
    const repeatedMark = markQuickLogWaterPrefill(TENT, repeated);
    expect(isQuickLogWaterPrefillUntouched(repeated, repeatedMark)).toBe(true);
    expect(decide(PLANT_1, repeated, repeatedMark)).toBe("clear");
    expect(decide(PLANT_1, { ...repeated, volumeEntryText: "5.0" }, repeatedMark)).toBe("keep");
  });
});

describe("clearQuickLogWaterAmount", () => {
  it("empties the amount only, without changing the form it was given", () => {
    const form = { ...filled, volumeEntryText: "1500", ph: "6.2", runoffMl: "0" };
    const next = clearQuickLogWaterAmount(form);
    expect(next).toMatchObject({ volumeMl: "", ph: "6.2", runoffMl: "0" });
    expect(next.volumeEntryText).toBeUndefined();
    expect(form.volumeMl).toBe("1500");
  });
});

describe("readQuickLogWaterPrefillAmount", () => {
  it("reads a stored amount and rejects anything malformed", () => {
    expect(readQuickLogWaterPrefillAmount({ volumeMl: "1500" })).toEqual({ volumeMl: "1500" });
    expect(readQuickLogWaterPrefillAmount({ volumeMl: "1500", volumeEntryText: "1.5" })).toEqual({
      volumeMl: "1500",
      volumeEntryText: "1.5",
    });
    for (const bad of [undefined, null, "1500", [], {}, { volumeMl: 1500 }, { volumeMl: " " }]) {
      expect(readQuickLogWaterPrefillAmount(bad)).toBeUndefined();
    }
  });
});

describe("a restored unsaved entry", () => {
  const stored = (extra: object) =>
    parseQuickLogObservationDraft({
      form: { selectedKey: PLANT_1, action: "water", note: "" },
      watering: { ...filled, ph: "6.2" },
      ...extra,
    });

  it("remembers which amount was filled in, for the target it was filled in for", () => {
    const draft = stored({ wateringPrefill: { volumeMl: "1500" } });
    expect(draft?.wateringPrefill).toEqual({ volumeMl: "1500" });
    expect(restorableQuickLogObservationDraft(draft, PLANT_1)).toBe(draft);
    expect(restorableQuickLogObservationDraft(draft, PLANT_2)).toBeNull();
  });

  it("drops only the filled-in amount when no target is chosen yet", () => {
    const draft = stored({ wateringPrefill: { volumeMl: "1500" } });
    const restored = restorableQuickLogObservationDraft(draft, null);
    expect(restored?.form.selectedKey).toBeNull();
    expect(restored?.watering).toMatchObject({ volumeMl: "", ph: "6.2" });
    expect(restored?.wateringPrefill).toBeUndefined();
  });

  it("keeps a typed or changed amount, and reads older entries", () => {
    const typed = restorableQuickLogObservationDraft(stored({}), null);
    expect(typed?.watering?.volumeMl).toBe("1500");
    const changed = stored({ wateringPrefill: { volumeMl: "900" } });
    expect(restorableQuickLogObservationDraft(changed, null)?.watering?.volumeMl).toBe("1500");
    expect(stored({ wateringPrefill: { volumeMl: 1500 } })?.wateringPrefill).toBeUndefined();
  });

  it("ignores a filled-in amount left beside another action", () => {
    const draft = parseQuickLogObservationDraft({
      form: { selectedKey: PLANT_1, action: "note", note: "A" },
      watering: filled,
      wateringPrefill: { volumeMl: "1500" },
    });
    expect(draft?.watering).toBeUndefined();
    expect(draft?.wateringPrefill).toBeUndefined();
  });
});
