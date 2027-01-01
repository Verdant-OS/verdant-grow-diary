/**
 * Display lines and pop-up frame for Action Queue decisions. Pure rules: no
 * rendering, network or clock.
 */
import { describe, expect, it } from "vitest";
import {
  buildActionDecisionSummary,
  type ActionDecisionNames,
  type ActionDecisionRow,
} from "@/lib/actionQueueDecisionSummaryRules";
import { actionDecisionFrameStyle } from "@/lib/actionDecisionDialogFrameRules";

const GROW_ID = "11111111-1111-4111-8111-111111111111";
const TENT_ID = "22222222-2222-4222-8222-222222222222";
const PLANT_ID = "33333333-3333-4333-8333-333333333333";
const ALERT_ID = "44444444-4444-4444-8444-444444444444";
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

const ROW: ActionDecisionRow = {
  grow_id: GROW_ID,
  tent_id: TENT_ID,
  plant_id: PLANT_ID,
  source: "ai_doctor",
  suggested_change: "Raise the light 2 inches",
  target_metric: "Light height",
  target_device: "relay_2",
  risk_level: "medium",
  reason: `Leaf edges are curling near the light [alert:${ALERT_ID}]`,
};

function names(overrides: Partial<ActionDecisionNames> = {}): ActionDecisionNames {
  return {
    tentNameById: new Map([[TENT_ID, "Flower 5x5"]]),
    plantNameById: new Map([[PLANT_ID, "Blue Dream 2"]]),
    tentStateById: new Map([[TENT_ID, "active"]]),
    plantStateById: new Map([[PLANT_ID, "active"]]),
    status: "ok",
    readComplete: true,
    ...overrides,
  };
}

const EMPTY_NAMES: Partial<ActionDecisionNames> = {
  tentNameById: new Map(),
  plantNameById: new Map(),
  tentStateById: new Map(),
  plantStateById: new Map(),
};

function values(
  row: ActionDecisionRow | null | undefined,
  read: ActionDecisionNames = names(),
  growName: string | null | undefined = "Winter run",
): Record<string, string> {
  return Object.fromEntries(
    buildActionDecisionSummary(row, { names: read, growName }).map((line) => [
      line.label,
      line.value,
    ]),
  );
}

describe("buildActionDecisionSummary", () => {
  it("shows every part of the decision in a fixed order", () => {
    expect(buildActionDecisionSummary(ROW, { names: names(), growName: "Winter run" })).toEqual([
      { key: "action", label: "Action", value: "Raise the light 2 inches" },
      {
        key: "subject",
        label: "For",
        value: "Plant: Blue Dream 2 · Tent: Flower 5x5 · Grow: Winter run",
      },
      { key: "target", label: "Target", value: "Light height" },
      { key: "risk", label: "Risk", value: "Medium risk" },
      { key: "reason", label: "Why", value: "Leaf edges are curling near the light" },
      { key: "source", label: "Source", value: "AI Doctor" },
    ]);
  });

  it.each([null, undefined, {}])("uses plain words when everything is missing (%o)", (row) => {
    expect(values(row)).toEqual({
      Action: "No change was written for this action",
      For: "No plant or tent recorded",
      Target: "Manual review target",
      Risk: "Unknown risk",
      Why: "No reason recorded",
      Source: "Unknown",
    });
  });

  it("treats blank text as missing", () => {
    const result = values({ ...ROW, suggested_change: "  ", reason: ` [alert:${ALERT_ID}] ` });
    expect(result.Action).toBe("No change was written for this action");
    expect(result.Why).toBe("No reason recorded");
  });

  it.each([null, "", "severe", "LOW"])("never turns the risk %o into Low risk", (risk_level) => {
    expect(values({ ...ROW, risk_level }).Risk).toBe("Unknown risk");
  });

  it("keeps the grow when no plant or tent is recorded", () => {
    expect(values({ ...ROW, tent_id: null, plant_id: null }).For).toBe(
      "No plant or tent recorded · Grow: Winter run",
    );
  });

  it("shows only the recorded half of a plant and tent pair", () => {
    expect(values({ ...ROW, plant_id: null }).For).toBe("Tent: Flower 5x5 · Grow: Winter run");
    expect(values({ ...ROW, tent_id: null }).For).toBe("Plant: Blue Dream 2 · Grow: Winter run");
  });

  it.each(["idle", "loading"] as const)("says names are loading while the read is %s", (status) => {
    expect(values(ROW, names({ ...EMPTY_NAMES, status, readComplete: false })).For).toBe(
      "Loading tent and plant names… · Grow: Winter run",
    );
  });

  it("says a name is unavailable after a failed or capped read, never that it was removed", () => {
    const expected = "Plant: Name unavailable · Tent: Name unavailable · Grow: Winter run";
    expect(
      values(ROW, names({ ...EMPTY_NAMES, status: "unavailable", readComplete: false })).For,
    ).toBe(expected);
    expect(values(ROW, names({ ...EMPTY_NAMES, readComplete: false })).For).toBe(expected);
  });

  it("names a plant or tent a complete read no longer returns as removed", () => {
    expect(values(ROW, names(EMPTY_NAMES)).For).toBe(
      "Plant removed · Tent removed · Grow: Winter run",
    );
  });

  it("marks archived plants and tents", () => {
    const archived = names({
      tentStateById: new Map([[TENT_ID, "archived"]]),
      plantStateById: new Map([[PLANT_ID, "archived"]]),
    });
    expect(values(ROW, archived).For).toBe(
      "Archived plant: Blue Dream 2 · Archived tent: Flower 5x5 · Grow: Winter run",
    );
  });

  it("never shows raw ids or device names", () => {
    const idNames = names({
      tentNameById: new Map([[TENT_ID, TENT_ID]]),
      plantNameById: new Map([[PLANT_ID, PLANT_ID]]),
    });
    const text = Object.values(values({ ...ROW, target_metric: null }, idNames, GROW_ID)).join(
      "\n",
    );
    expect(text).not.toMatch(UUID);
    expect(text).not.toContain("relay_2");
    expect(text).toContain("Grow-room equipment");
    expect(text).toContain("Grow: Name unavailable");
    expect(values({ ...ROW, target_metric: TENT_ID, target_device: null }).Target).toBe(
      "Manual review target",
    );
  });

  it("returns the whole reason and the same answer for the same input", () => {
    const reason = "Humidity stayed high after lights off. ".repeat(80).trim();
    expect(values({ ...ROW, reason }).Why).toBe(reason);
    expect(values(ROW)).toEqual(values(ROW));
  });
});

describe("actionDecisionFrameStyle", () => {
  const PHONE = { layoutHeight: 852, visualHeight: 852, visualOffsetTop: 0 };

  it("leaves the pop-up alone when nothing covers the screen", () => {
    expect(actionDecisionFrameStyle(PHONE)).toBeUndefined();
  });

  it("fits the pop-up in the space above the keyboard", () => {
    expect(actionDecisionFrameStyle({ ...PHONE, visualHeight: 460 })).toEqual({
      top: 230,
      maxHeight: 444,
    });
    expect(actionDecisionFrameStyle({ ...PHONE, visualHeight: 460, visualOffsetTop: 100 })).toEqual(
      { top: 330, maxHeight: 444 },
    );
  });

  it("ignores pinch zoom and unusable sizes", () => {
    expect(actionDecisionFrameStyle({ ...PHONE, visualHeight: 426, scale: 2 })).toBeUndefined();
    expect(actionDecisionFrameStyle({ ...PHONE, visualHeight: Number.NaN })).toBeUndefined();
    expect(actionDecisionFrameStyle({ ...PHONE, visualHeight: 10 })).toBeUndefined();
  });
});
