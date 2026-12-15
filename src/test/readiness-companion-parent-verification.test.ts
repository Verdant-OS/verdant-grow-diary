import { describe, expect, it } from "vitest";
import { verifiedReadinessDiaryPhotoCandidates } from "@/lib/aiDoctorReadinessEffectiveSensorRules";

const companion = {
  id: "c-1",
  plant_id: "plant-a",
  entry_at: "2026-06-14T12:00:00.000Z",
  details: { photo_url: "owner/leaf.jpg", linked_grow_event_id: "evt-1" },
};

describe("card companion parent verification", () => {
  it("counts a companion photo only when the parent exists for the same plant", () => {
    const parent = { id: "evt-1", plant_id: "plant-a", is_deleted: false };
    expect(verifiedReadinessDiaryPhotoCandidates([companion], [parent])).toHaveLength(1);
    expect(verifiedReadinessDiaryPhotoCandidates([companion], [])).toHaveLength(0);
    expect(
      verifiedReadinessDiaryPhotoCandidates([companion], [{ ...parent, is_deleted: true }]),
    ).toHaveLength(0);
    expect(
      verifiedReadinessDiaryPhotoCandidates([companion], [{ ...parent, plant_id: "plant-b" }]),
    ).toHaveLength(0);
  });
});
