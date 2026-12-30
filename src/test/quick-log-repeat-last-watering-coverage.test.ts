import { describe, expect, it } from "vitest";
import { QuickLogRepeatLastWateringRules } from "@/lib/quickLogRepeatLastWateringRules";
import { QuickLogSheetSaveFooterRules } from "@/lib/quickLogSheetSaveFooterRules";
import { QUICK_LOG_WATER_VOLUME_MAX_ML } from "@/lib/quickLogWateringFormViewModel";

const PLANT = "33333333-3333-4333-8333-333333333333";
const OTHER = "44444444-4444-4444-8444-444444444444";
const TENT = "55555555-5555-4555-8555-555555555555";

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: "evt-1",
    plantId: PLANT,
    tentId: TENT,
    eventType: "watering",
    entryAt: "2026-12-12T12:00:00.000Z",
    details: { watering_amount_ml: 2000 },
    ...overrides,
  };
}

describe("repeat last watering coverage", () => {
  it("matches the selected plant and ignores another plant", () => {
    const offer = QuickLogRepeatLastWateringRules.offer({
      rawEntries: [row(), row({ id: "evt-2", plantId: OTHER, details: { watering_amount_ml: 900 } })],
      targetType: "plant",
      targetId: PLANT,
    });
    expect(offer?.sourceEntryId).toBe("evt-1");
    expect(
      QuickLogRepeatLastWateringRules.offer({
        rawEntries: [row({ plantId: OTHER })],
        targetType: "plant",
        targetId: PLANT,
      }),
    ).toBeNull();
  });

  it("rejects untrusted and unknown sources and feeding rows", () => {
    for (const source of ["demo", "unknown"]) {
      expect(
        QuickLogRepeatLastWateringRules.offer({
          rawEntries: [row({ details: { watering_amount_ml: 2000, source } })],
          targetType: "plant",
          targetId: PLANT,
        }),
      ).toBeNull();
    }
    expect(
      QuickLogRepeatLastWateringRules.offer({
        rawEntries: [row({ eventType: "feeding" })],
        targetType: "plant",
        targetId: PLANT,
      }),
    ).toBeNull();
  });

  it("rejects amounts outside the watering bounds and keeps one just inside", () => {
    for (const amount of [0, -5, Number.NaN, QUICK_LOG_WATER_VOLUME_MAX_ML + 1]) {
      expect(
        QuickLogRepeatLastWateringRules.offer({
          rawEntries: [row({ details: { watering_amount_ml: amount } })],
          targetType: "plant",
          targetId: PLANT,
        }),
      ).toBeNull();
    }
    const inside = QuickLogRepeatLastWateringRules.offer({
      rawEntries: [row({ details: { watering_amount_ml: QUICK_LOG_WATER_VOLUME_MAX_ML } })],
      targetType: "plant",
      targetId: PLANT,
    });
    expect(inside?.volumeMl).toBe(String(QUICK_LOG_WATER_VOLUME_MAX_ML));
  });

  it("labels gallons, liters, and millilitres without a four-digit ml dump", () => {
    const gallons = QuickLogRepeatLastWateringRules.offer({
      rawEntries: [row({ details: { watering_amount_ml: 3785.411784 } })],
      targetType: "plant",
      targetId: PLANT,
    });
    expect(gallons?.volumeMl).toBe("3785.411784");
    expect(QuickLogRepeatLastWateringRules.buttonLabel(gallons!, "gal")).toBe(
      "Repeat last watering, 1 gal",
    );

    const liters = QuickLogRepeatLastWateringRules.offer({
      rawEntries: [row({ details: { watering_amount_ml: 3800, volumeEntryUnit: "L" } })],
      targetType: "plant",
      targetId: PLANT,
    });
    expect(liters?.unit).toBe("L");
    expect(QuickLogRepeatLastWateringRules.buttonLabel(liters!, "gal")).toBe(
      "Repeat last watering, 3.8 L",
    );

    const millilitres = QuickLogRepeatLastWateringRules.offer({
      rawEntries: [row({ details: { watering_amount_ml: 250 } })],
      targetType: "plant",
      targetId: PLANT,
    });
    expect(QuickLogRepeatLastWateringRules.buttonLabel(millilitres!, "ml")).toBe(
      "Repeat last watering, 250 ml",
    );
    expect(QuickLogRepeatLastWateringRules.applyToWateringForm(gallons!).volumeMl).toBe(
      "3785.411784",
    );
  });

  it("caps the sheet to the visual viewport while the keyboard is up", () => {
    expect(QuickLogSheetSaveFooterRules.sheetFrameStyle(380, 420)).toEqual({
      bottom: 380,
      maxHeight: 420,
    });
    expect(QuickLogSheetSaveFooterRules.sheetFrameStyle(0, 420)).toBeUndefined();
  });
});
