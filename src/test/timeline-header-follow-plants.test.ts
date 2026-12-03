/**
 * With no plant picked, the Timeline header follows the plants in view when
 * they all share a stage. Regression (#3155): Fixture Tent A's Flower plant
 * read "Vegetative · day 104" on the unscoped Timeline because the grow row
 * was still marked Veg.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  resolveTimelineHeaderStage,
  resolveTimelineInViewPlantsStage,
} from "@/lib/timelineHeaderStageRules";

const previousTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "America/Chicago";
});
afterAll(() => {
  if (previousTz === undefined) delete process.env.TZ;
  else process.env.TZ = previousTz;
});

const GROW = "grow-a";
const OTHER_GROW = "grow-b";
const TENT = "tent-a";
const OTHER_TENT = "tent-b";
const tentGrowIds = new Map<string, unknown>([
  [TENT, GROW],
  [OTHER_TENT, GROW],
  ["tent-other-grow", OTHER_GROW],
]);

describe("resolveTimelineInViewPlantsStage", () => {
  it("returns the stage when every plant in the grow is Flowering", () => {
    const plants = [
      { stage: "flower", grow_id: GROW, tent_id: TENT, is_archived: false },
      { stage: "flower", grow_id: GROW, tent_id: OTHER_TENT, is_archived: false },
    ];
    expect(resolveTimelineInViewPlantsStage(plants, tentGrowIds, GROW, null)).toBe("flower");
  });

  it("returns null for mixed stages", () => {
    const plants = [
      { stage: "flower", grow_id: GROW, tent_id: TENT },
      { stage: "veg", grow_id: GROW, tent_id: OTHER_TENT },
    ];
    expect(resolveTimelineInViewPlantsStage(plants, tentGrowIds, GROW, null)).toBeNull();
  });

  it("returns null when there are no plants in view", () => {
    expect(resolveTimelineInViewPlantsStage([], tentGrowIds, GROW, null)).toBeNull();
    expect(resolveTimelineInViewPlantsStage(null, tentGrowIds, GROW, null)).toBeNull();
    const elsewhere = [{ stage: "flower", grow_id: OTHER_GROW, tent_id: "tent-other-grow" }];
    expect(resolveTimelineInViewPlantsStage(elsewhere, tentGrowIds, GROW, null)).toBeNull();
  });

  it("returns null when a plant in view has no stage", () => {
    const plants = [
      { stage: "flower", grow_id: GROW, tent_id: TENT },
      { stage: "  ", grow_id: GROW, tent_id: TENT },
    ];
    expect(resolveTimelineInViewPlantsStage(plants, tentGrowIds, GROW, null)).toBeNull();
  });

  it("counts only the picked tent's plants when a tent is picked", () => {
    const plants = [
      { stage: "flower", grow_id: GROW, tent_id: TENT },
      { stage: "veg", grow_id: GROW, tent_id: OTHER_TENT },
    ];
    expect(resolveTimelineInViewPlantsStage(plants, tentGrowIds, GROW, TENT)).toBe("flower");
    expect(resolveTimelineInViewPlantsStage(plants, tentGrowIds, GROW, OTHER_TENT)).toBe("veg");
  });

  it("skips archived plants and other grows, and places a legacy null-grow plant by its tent", () => {
    const plants = [
      { stage: "flower", grow_id: null, tent_id: TENT },
      { stage: "veg", grow_id: GROW, tent_id: TENT, is_archived: true },
      { stage: "veg", grow_id: OTHER_GROW, tent_id: "tent-other-grow" },
      { stage: "veg", grow_id: null, tent_id: "tent-other-grow" },
    ];
    expect(resolveTimelineInViewPlantsStage(plants, tentGrowIds, GROW, null)).toBe("flower");
  });

  it("matches stages case-insensitively and ignores malformed rows", () => {
    const plants = [
      { stage: " Flower ", grow_id: GROW, tent_id: TENT },
      { stage: "flower", grow_id: GROW, tent_id: TENT },
      null,
      "not a row",
    ];
    expect(resolveTimelineInViewPlantsStage(plants, tentGrowIds, GROW, null)).toBe("flower");
    expect(resolveTimelineInViewPlantsStage([...plants].reverse(), tentGrowIds, GROW, null)).toBe(
      "flower",
    );
  });
});

describe("resolveTimelineHeaderStage with plants in view", () => {
  const now = () => new Date(2026, 11, 2, 23, 0, 0);
  const vegGrow = { stage: "veg", started_at: "2026-08-20T15:00:00Z" };

  it("shows the plants' shared stage over a Veg tent and grow, keeping the grow's day", () => {
    const header = resolveTimelineHeaderStage(
      { plantsInView: { stage: "flower" }, tent: { stage: "veg" }, grow: vegGrow },
      now(),
    );
    expect(header.stage).toBe("flower");
    expect(header.stageSource).toBe("plants");
    expect(header.startedAtSource).toBe("grow");
  });

  it("lets a picked plant win over the plants in view", () => {
    const header = resolveTimelineHeaderStage(
      {
        plant: { stage: "veg", started_at: "2026-10-01" },
        plantsInView: { stage: "flower" },
        grow: vegGrow,
      },
      now(),
    );
    expect(header.stage).toBe("veg");
    expect(header.stageSource).toBe("plant");
  });

  it("falls back to the tent, then the grow, when the plants share no stage", () => {
    expect(
      resolveTimelineHeaderStage(
        { plantsInView: null, tent: { stage: "flush" }, grow: vegGrow },
        now(),
      ).stageSource,
    ).toBe("tent");
    expect(
      resolveTimelineHeaderStage({ plantsInView: { stage: " " }, grow: vegGrow }, now())
        .stageSource,
    ).toBe("grow");
  });
});
