/**
 * Edit Plant's tent rules: a tent list that has not loaded must never read as
 * "this plant has no tent".
 */
import { describe, expect, it } from "vitest";
import { buildPlantEditTentUpdate, nextPlantEditTentSelectValue } from "@/lib/plantEditSaveRules";

describe("buildPlantEditTentUpdate", () => {
  it("leaves the tent out of the save until the tent list has loaded", () => {
    expect(buildPlantEditTentUpdate({ tentsLoaded: false, selectedTentId: null })).toEqual({});
    expect(buildPlantEditTentUpdate({ tentsLoaded: false, selectedTentId: "tent-a" })).toEqual({});
  });

  it("writes the picked tent, or no tent, once the list is known", () => {
    expect(buildPlantEditTentUpdate({ tentsLoaded: true, selectedTentId: "tent-b" })).toEqual({
      tent_id: "tent-b",
    });
    expect(buildPlantEditTentUpdate({ tentsLoaded: true, selectedTentId: null })).toEqual({
      tent_id: null,
    });
  });
});

describe("nextPlantEditTentSelectValue", () => {
  const base = { storedTentId: "tent-a", availableTentIds: ["tent-a", "tent-b"] };

  it("follows the stored tent when the list arrives", () => {
    expect(nextPlantEditTentSelectValue({ ...base, current: "none", changedByGrower: false })).toBe(
      "tent-a",
    );
  });

  it("keeps the grower's own choice, including No tent", () => {
    expect(
      nextPlantEditTentSelectValue({ ...base, current: "tent-b", changedByGrower: true }),
    ).toBe("tent-b");
    expect(nextPlantEditTentSelectValue({ ...base, current: "none", changedByGrower: true })).toBe(
      "none",
    );
  });

  it("drops a choice that is no longer offered", () => {
    expect(
      nextPlantEditTentSelectValue({ ...base, current: "tent-gone", changedByGrower: true }),
    ).toBe("tent-a");
  });

  it("still clears a stored tent that a loaded list does not contain", () => {
    expect(
      nextPlantEditTentSelectValue({
        current: "tent-gone",
        changedByGrower: false,
        storedTentId: "tent-gone",
        availableTentIds: ["tent-b"],
      }),
    ).toBe("none");
    expect(
      nextPlantEditTentSelectValue({
        current: "none",
        changedByGrower: false,
        storedTentId: null,
        availableTentIds: [],
      }),
    ).toBe("none");
  });
});
