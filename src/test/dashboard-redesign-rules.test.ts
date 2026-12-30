import { describe, expect, it } from "vitest";
import {
  buildDashboardReadingTiles,
  dashboardRedesignLogBarBottom,
  DASHBOARD_REDESIGN_GAP_SEAL_CLASS,
  DASHBOARD_REDESIGN_LOG_BAR_BOTTOM,
  plantsInTent,
  resolveDashboardLogTarget,
  selectDashboardTent,
  visiblePlants,
  type DashboardPlantChoice,
  type DashboardTentChoice,
} from "@/lib/dashboardRedesignRules";
import type { ReadingSlot } from "@/lib/fieldNotebookViewModel";

const TENT_A: DashboardTentChoice = {
  id: "tent-a",
  name: "Tent A",
  growId: "grow-a",
  growName: "Grow A",
  stage: "veg",
};
const TENT_B: DashboardTentChoice = {
  id: "tent-b",
  name: "Tent B",
  growId: "grow-b",
  growName: "Grow B",
  stage: "flower",
};

const PLANTS: DashboardPlantChoice[] = [
  { id: "p1", name: "Checked", tentId: "tent-b", lastNote: "seen", stage: "veg" },
  { id: "p2", name: "Unchecked", tentId: "tent-b", lastNote: "", stage: "veg" },
  { id: "p3", name: "Other tent", tentId: "tent-a", lastNote: "", stage: "veg" },
  { id: "p4", name: "Also unchecked", tentId: "tent-b", lastNote: "  ", stage: "veg" },
  { id: "p5", name: "Third", tentId: "tent-b", lastNote: "ok", stage: "veg" },
];

describe("dashboard redesign rules", () => {
  it("selects the tent on screen and does not invent a tent", () => {
    expect(selectDashboardTent([TENT_A, TENT_B], "tent-b")?.id).toBe("tent-b");
    expect(selectDashboardTent([TENT_A, TENT_B], "missing")?.id).toBe("tent-a");
    expect(selectDashboardTent([], "tent-a")).toBeNull();
  });

  it("targets the tent on screen, not the first tent, and keeps a plant inside that tent", () => {
    const tent = selectDashboardTent([TENT_A, TENT_B], "tent-b");
    expect(resolveDashboardLogTarget({ tent, plantId: null, plants: PLANTS })).toEqual({
      tentId: "tent-b",
      tentName: "Tent B",
      growId: "grow-b",
      plantId: null,
      plantName: null,
    });
    expect(resolveDashboardLogTarget({ tent, plantId: "p2", plants: PLANTS })?.plantId).toBe("p2");
    expect(resolveDashboardLogTarget({ tent, plantId: "p3", plants: PLANTS })).toBeNull();
    expect(
      resolveDashboardLogTarget({
        tent: { ...TENT_B, growId: null },
        plantId: null,
        plants: PLANTS,
      }),
    ).toBeNull();
  });

  it("lists only this tent's plants, unchecked first, three until Show all", () => {
    const rows = plantsInTent(PLANTS, "tent-b");
    expect(rows.map((plant) => plant.id)).toEqual(["p4", "p2", "p1", "p5"]);
    expect(visiblePlants(rows, false)).toHaveLength(3);
    expect(visiblePlants(rows, true)).toHaveLength(4);
  });

  it("shows a real zero, hides a stuck humidity number, and derives VPD only from one capture", () => {
    const slots: ReadingSlot[] = [
      { label: "TEMP", value: "0°C", source: "Live", ageLabel: "1 min ago", capturedAtMs: 10 },
      { label: "RH", value: "0%", source: "Live", ageLabel: "1 min ago", capturedAtMs: 10 },
      {
        label: "VPD",
        value: "1.1 kPa",
        source: "Calculated",
        ageLabel: "1 min ago",
        capturedAtMs: 10,
      },
    ];
    const tiles = buildDashboardReadingTiles(slots);
    expect(tiles[0]?.value).toBe("0°C");
    expect(tiles[0]?.word).toBe("fresh");
    expect(tiles[1]?.word).toBe("not trusted");
    expect(tiles[1]?.value).toBeNull();
    expect(tiles[2]?.word).toBe("missing");
    expect(tiles[2]?.value).toBeNull();
  });

  it("pins the log bar to the MobileNav top and names the gap seal", () => {
    expect(dashboardRedesignLogBarBottom()).toBe(DASHBOARD_REDESIGN_LOG_BAR_BOTTOM);
    expect(DASHBOARD_REDESIGN_LOG_BAR_BOTTOM).toContain("4rem");
    expect(DASHBOARD_REDESIGN_LOG_BAR_BOTTOM).toContain("safe-area-inset-bottom");
    expect(DASHBOARD_REDESIGN_LOG_BAR_BOTTOM).toContain("--analytics-consent-banner-offset");
    expect(DASHBOARD_REDESIGN_GAP_SEAL_CLASS).toBe("dashboard-redesign-gap-seal");
  });
});
