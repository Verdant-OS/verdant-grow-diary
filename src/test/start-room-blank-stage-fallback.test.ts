import { describe, expect, it } from "vitest";
import {
  buildStartRoomGrowPayload,
  buildStartRoomPlantPayload,
  buildStartRoomTentPayload,
  StartRoomCreatedStage,
  type StartYourRoomForm,
} from "@/lib/startYourRoomRules";

const IDS = { growId: "g1", tentId: "t1", plantId: null };

function form(plantStage: string): StartYourRoomForm {
  return {
    growName: "My grow",
    tentName: "Tent 1",
    plantName: "First plant",
    plantStage,
  };
}

describe("start-room blank stage fallback", () => {
  it("stores seedling when the plant stage is blank", () => {
    for (const blank of ["", "   ", null, undefined]) {
      expect(StartRoomCreatedStage.resolve(blank)).toBe("seedling");
    }

    const room = form("   ");
    expect(buildStartRoomGrowPayload(room)?.stage).toBe("seedling");
    expect(buildStartRoomTentPayload(room, IDS)?.stage).toBe("seedling");
    expect(buildStartRoomPlantPayload(room, IDS)?.stage).toBe("seedling");
  });
});
