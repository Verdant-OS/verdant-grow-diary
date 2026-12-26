import { describe, expect, it } from "vitest";
import { QuickLogRepeatLastWateringRules } from "@/lib/quickLogRepeatLastWateringRules";
import { QuickLogSheetSaveFooterRules } from "@/lib/quickLogSheetSaveFooterRules";

const PLANT = "33333333-3333-4333-8333-333333333333";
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

describe("QuickLogRepeatLastWateringRules", () => {
  it("offers the prior amount and recorded unit and never invents one", () => {
    const offer = QuickLogRepeatLastWateringRules.offer({
      rawEntries: [row({ details: { watering_amount_ml: 2000, volumeEntryUnit: "L" } })],
      targetType: "plant",
      targetId: PLANT,
    });
    expect(offer).toEqual({
      volumeMl: "2000",
      unit: "L",
      entryText: "2",
      sourceEntryId: "evt-1",
    });
    expect(
      QuickLogRepeatLastWateringRules.offer({
        rawEntries: [],
        targetType: "plant",
        targetId: PLANT,
      }),
    ).toBeNull();
    expect(
      QuickLogRepeatLastWateringRules.offer({
        rawEntries: [row({ details: {} })],
        targetType: "plant",
        targetId: PLANT,
      }),
    ).toBeNull();
  });

  it("keeps a whole-tent repeat on tent-only rows", () => {
    expect(
      QuickLogRepeatLastWateringRules.offer({
        rawEntries: [row()],
        targetType: "tent",
        targetId: TENT,
      }),
    ).toBeNull();
    expect(
      QuickLogRepeatLastWateringRules.offer({
        rawEntries: [row({ plantId: null, details: { watering_amount_ml: 750 } })],
        targetType: "tent",
        targetId: TENT,
      })?.volumeMl,
    ).toBe("750");
  });

  it("pins the save footer outside the scrolling sheet body", () => {
    expect(QuickLogSheetSaveFooterRules.scrollClassName()).toContain("overflow-y-auto");
    expect(QuickLogSheetSaveFooterRules.footerClassName()).toContain("env(safe-area-inset-bottom)");
    expect(QuickLogSheetSaveFooterRules.sheetClassName()).toContain("overflow-hidden");
    expect(QuickLogSheetSaveFooterRules.saveClearsFloatingAction()).toBe(true);
    expect(QuickLogSheetSaveFooterRules.keyboardOcclusionPx(800, 500, 0)).toBe(300);
    expect(QuickLogSheetSaveFooterRules.keyboardOcclusionPx(800, 800, 0)).toBe(0);
  });
});
