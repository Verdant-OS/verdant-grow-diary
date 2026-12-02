import { describe, expect, it } from "vitest";
import {
  buildStartRoomGrowPayload,
  buildStartRoomPlantPayload,
  buildStartRoomTentPayload,
  StartRoomCreatedStage,
  type StartYourRoomForm,
} from "@/lib/startYourRoomRules";
import { resolveTimelineHeaderStage } from "@/lib/timelineHeaderStageRules";

const IDS = { growId: "g1", tentId: "t1", plantId: null };

function form(plantStage: string): StartYourRoomForm {
  return {
    growName: "My grow",
    tentName: "Tent 1",
    plantName: "First plant",
    plantStage,
  };
}

describe("start-room created stage agreement", () => {
  it("stores Vegetative on the grow, tent, and Timeline when the plant is Vegetative", () => {
    const room = form("veg");
    const grow = buildStartRoomGrowPayload(room);
    const tent = buildStartRoomTentPayload(room, IDS);
    const plant = buildStartRoomPlantPayload(room, IDS);

    expect(StartRoomCreatedStage.resolve(room.plantStage)).toBe("veg");
    expect(plant?.stage).toBe("veg");
    expect(grow?.stage).toBe("veg");
    expect(tent?.stage).toBe("veg");

    const header = resolveTimelineHeaderStage(
      {
        plant: { stage: plant?.stage },
        tent: { stage: tent?.stage },
        grow: { stage: grow?.stage },
      },
      new Date("2026-12-01T12:00:00Z"),
    );
    expect(header.stage).toBe("veg");
    expect(header.stage).not.toBe("seedling");
  });
});
