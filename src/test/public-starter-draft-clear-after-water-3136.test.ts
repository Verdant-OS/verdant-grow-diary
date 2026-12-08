import { describe, expect, it } from "vitest";
import { shouldClearPublicStarterDraftAfterWaterSave } from "@/lib/publicQuickLogHandoffRules";

const draft = {
  v: 1 as const,
  id: "draft-1",
  createdAt: "2026-11-29T00:00:00.000Z",
  updatedAt: "2026-11-29T00:00:00.000Z",
  plantNickname: "Plant",
  stage: "",
  logType: "watering" as const,
  note: "",
  wateringVolumeMl: 350,
  attribution: {},
};

describe("shouldClearPublicStarterDraftAfterWaterSave", () => {
  it("clears only a matching revision on a new water save", () => {
    expect(
      shouldClearPublicStarterDraftAfterWaterSave({
        priorWateringSubmission: false,
        storedDraft: draft,
        reviewedDraftId: draft.id,
        reviewedUpdatedAt: draft.updatedAt,
      }),
    ).toBe(true);
  });

  it("does not clear when the save is a watering submission locked earlier", () => {
    expect(
      shouldClearPublicStarterDraftAfterWaterSave({
        priorWateringSubmission: true,
        storedDraft: draft,
        reviewedDraftId: draft.id,
        reviewedUpdatedAt: draft.updatedAt,
      }),
    ).toBe(false);
  });

  it("does not clear a newer stored revision", () => {
    expect(
      shouldClearPublicStarterDraftAfterWaterSave({
        priorWateringSubmission: false,
        storedDraft: { ...draft, updatedAt: "2026-11-29T01:00:00.000Z" },
        reviewedDraftId: draft.id,
        reviewedUpdatedAt: draft.updatedAt,
      }),
    ).toBe(false);
  });
});
