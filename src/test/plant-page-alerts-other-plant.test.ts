/**
 * An alert can now name one plant. It must not show on another plant's page;
 * alerts that name no plant, every older one included, still show for every
 * plant in the tent.
 */
import { describe, expect, it } from "vitest";
import type { AlertRow } from "@/lib/alerts";
import { selectActiveTentAlerts } from "@/lib/plantAssignedTentAlertRules";

const alert = (id: string, over: Partial<AlertRow> = {}) =>
  ({
    id,
    grow_id: "g1",
    tent_id: "t1",
    plant_id: null,
    severity: "warning",
    status: "open",
    title: "Soil water below target",
    reason: "r",
    ...over,
  }) as AlertRow;

const legacy = alert("legacy");
delete (legacy as Partial<AlertRow>).plant_id;
const ROWS = [
  alert("mine", { plant_id: "p1" }),
  alert("other", { plant_id: "p2" }),
  alert("tent"),
  legacy,
];
const ids = (plantId?: string | null) =>
  selectActiveTentAlerts(ROWS, { tentId: "t1", growId: "g1", plantId }).map((r) => r.id);

describe("selectActiveTentAlerts on a plant page", () => {
  it("leaves out an alert that names another plant", () => {
    expect(ids("p1")).toEqual(["legacy", "mine", "tent"]);
    expect(ids("p2")).toEqual(["legacy", "other", "tent"]);
    expect(ids("p3")).toEqual(["legacy", "tent"]);
  });

  it("keeps every alert in a tent view", () => {
    expect(ids()).toEqual(["legacy", "mine", "other", "tent"]);
    expect(ids(null)).toEqual(["legacy", "mine", "other", "tent"]);
  });
});
