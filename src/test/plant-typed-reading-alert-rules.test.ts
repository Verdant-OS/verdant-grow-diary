import { describe, expect, it } from "vitest";
import { buildEnvironmentAlerts } from "@/lib/environmentAlerts";
import { compareSnapshotToTargets, type GrowTargets } from "@/lib/environmentTargetComparison";
import { evaluateSensorQuality } from "@/lib/sensorQuality";
import { recommendedActionForAlert } from "@/lib/alertToActionQueueRules";
import {
  displayPlantName,
  hasTypedSubstrateTarget,
  isHeldByClearedAlert,
  plantAlertBaseTitle,
  plantAlertTitle,
  selectTypedReadingAlertCandidates,
  withPlantCheckNote,
  type ClearedAlertRow,
  type TypedReadingDiaryRow,
} from "@/lib/plantTypedReadingAlertRules";

const NOW = Date.parse("2027-01-01T12:00:00.000Z");
const MIN = 60_000;
const at = (minutesAgo: number) => new Date(NOW - minutesAgo * MIN).toISOString();
const SWAMP = { id: "plant-swamp", name: "Swamp Vapor" };
const KUSH = { id: "plant-kush", name: "Kush" };
const TARGETS: GrowTargets = { soil: { min: 30, max: 45 } };

function row(
  id: string,
  values: Record<string, unknown>,
  over: Partial<TypedReadingDiaryRow> = {},
): TypedReadingDiaryRow {
  return {
    id,
    tent_id: "tent-1",
    plant_id: SWAMP.id,
    entry_at: at(5),
    details: { manual_sensor_snapshot: { source: "manual", ...values } },
    ...over,
  };
}

function select(rows: TypedReadingDiaryRow[], plants = [SWAMP, KUSH]) {
  return selectTypedReadingAlertCandidates({ rows, tentIds: ["tent-1"], plants, now: NOW });
}

/** Breach ids the existing alert rules give for a candidate. */
function breaches(rows: TypedReadingDiaryRow[], targets = TARGETS): string[] {
  return select(rows).flatMap(({ snapshot }) =>
    buildEnvironmentAlerts({
      snapshot,
      quality: evaluateSensorQuality(snapshot, NOW),
      targets: compareSnapshotToTargets(snapshot, targets),
      now: NOW,
    }).map((a) => a.id),
  );
}

describe("selectTypedReadingAlertCandidates", () => {
  it("carries the plant, the tent and the diary row of a typed reading", () => {
    const [c, ...rest] = select([row("d1", { soil_moisture_pct: 19 })]);
    expect(rest).toEqual([]);
    expect(c).toMatchObject({
      key: "d1",
      plantId: SWAMP.id,
      plantName: "Swamp Vapor",
      tentId: "tent-1",
    });
    expect(c.snapshot).toMatchObject({
      source: "manual",
      ts: at(5),
      soil: 19,
      temp: null,
      tent_id: "tent-1",
      alert_persistence_eligible: true,
      quick_log_evidence_ref: { id: "d1", type: "diary_entry", occurred_at: at(5) },
    });
  });

  it.each([
    [29.9, ["target:soil:low"]],
    [30, []],
    [37, []],
    [45, []],
    [45.1, ["target:soil:high"]],
  ])("reads %s%% against a 30 to 45 range", (value, expected) => {
    expect(breaches([row("d1", { soil_moisture_pct: value })])).toEqual(expected);
  });

  it("keeps a typed zero EC as a real reading", () => {
    const rows = [row("d1", { soil_ec_ms_cm: 0 })];
    expect(select(rows)[0].snapshot.soil_ec).toBe(0);
    expect(breaches(rows, { soil_ec: { min: 1, max: 2 } })).toEqual(["target:soil_ec:low"]);
  });

  it.each([0, 100, -1, 101, Number.NaN, Infinity, "19", null, undefined, {}])(
    "gives nothing for a water value of %s",
    (value) => {
      expect(select([row("d1", { soil_moisture_pct: value })])).toEqual([]);
    },
  );

  it("gives nothing when the grower set no soil range", () => {
    expect(
      breaches([row("d1", { soil_moisture_pct: 19 })], { temp: { min: 18, max: 28 } }),
    ).toEqual([]);
    expect(hasTypedSubstrateTarget({ temp: { min: 18, max: 28 } })).toBe(false);
    expect(hasTypedSubstrateTarget({ soil: { min: null, max: null } })).toBe(false);
    expect(hasTypedSubstrateTarget(null)).toBe(false);
    expect(hasTypedSubstrateTarget({ soil_ec: { min: 0, max: null } })).toBe(true);
  });

  it("names only the tent when the reading has no plant", () => {
    const [c] = select([row("d1", { soil_moisture_pct: 19 }, { plant_id: null })]);
    expect(c).toMatchObject({ plantId: null, plantName: null, tentId: "tent-1" });
  });

  it("never names a plant that is not in the grower's own list", () => {
    const [c] = select([row("d1", { soil_moisture_pct: 19 }, { plant_id: "someone-elses" })]);
    expect(c).toMatchObject({ plantId: null, plantName: null, tentId: "tent-1" });
  });

  it("does not work out the plant from a tent that holds only one", () => {
    const [c] = select([row("d1", { soil_moisture_pct: 19 }, { plant_id: null })], [SWAMP]);
    expect(c.plantId).toBeNull();
  });

  it("keeps two plants in one tent apart", () => {
    const out = select([
      row("d1", { soil_moisture_pct: 19 }),
      row("d2", { soil_moisture_pct: 38 }, { plant_id: KUSH.id }),
    ]);
    expect(out.map((c) => [c.plantName, c.snapshot.soil])).toEqual([
      ["Swamp Vapor", 19],
      ["Kush", 38],
    ]);
  });

  it("lets the newest reading decide, whatever order the rows come in", () => {
    const older = row("d1", { soil_moisture_pct: 19 }, { entry_at: at(10) });
    const newer = row("d2", { soil_moisture_pct: 38 }, { entry_at: at(2) });
    for (const rows of [
      [older, newer],
      [newer, older],
    ]) {
      expect(select(rows).map((c) => [c.key, c.snapshot.soil])).toEqual([["d2", 38]]);
    }
  });

  it("never falls back to an older value when the newest is not trusted", () => {
    const older = row("d1", { soil_moisture_pct: 19 }, { entry_at: at(10) });
    for (const bad of [0, 100, 250]) {
      expect(select([older, row("d2", { soil_moisture_pct: bad }, { entry_at: at(2) })])).toEqual(
        [],
      );
    }
  });

  it("keeps an older EC beside a newer water reading, each from its own row", () => {
    const out = select([
      row("d1", { soil_ec_ms_cm: 3.4, soil_moisture_pct: 40 }, { entry_at: at(10) }),
      row("d2", { soil_moisture_pct: 19 }, { entry_at: at(2) }),
    ]);
    expect(out.map(({ key, snapshot }) => [key, snapshot.soil, snapshot.soil_ec])).toEqual([
      ["d1", null, 3.4],
      ["d2", 19, null],
    ]);
  });

  it("drops a stale reading, and a time well in the future", () => {
    expect(select([row("d1", { soil_moisture_pct: 19 }, { entry_at: at(14) })])).toHaveLength(1);
    expect(select([row("d1", { soil_moisture_pct: 19 }, { entry_at: at(16) })])).toEqual([]);
    expect(select([row("d1", { soil_moisture_pct: 19 }, { entry_at: at(-60) })])).toEqual([]);
  });

  it.each(["live", "csv", "demo", "sim", "stale", undefined])(
    "ignores a snapshot labelled %s",
    (source) => {
      const details = { manual_sensor_snapshot: { source, soil_moisture_pct: 19 } };
      expect(select([row("d1", {}, { details })])).toEqual([]);
    },
  );

  it("survives older and broken rows", () => {
    const rows = [
      null,
      undefined,
      {},
      row("d1", {}, { details: null }),
      row("d2", {}, { details: "text" }),
      row("d3", {}, { details: { manual_sensor_snapshot: [] } }),
      row("d4", { soil_moisture_pct: 19 }, { entry_at: null }),
      row("d5", { soil_moisture_pct: 19 }, { entry_at: "not a date" }),
      row("", { soil_moisture_pct: 19 }),
      row("d6", { soil_moisture_pct: 19 }, { tent_id: "another-grow" }),
      row("d7", { soil_moisture_pct: 19 }, { tent_id: null, plant_id: null }),
    ] as TypedReadingDiaryRow[];
    expect(select(rows)).toEqual([]);
    expect(
      selectTypedReadingAlertCandidates({ rows: null, tentIds: [], plants: [], now: NOW }),
    ).toEqual([]);
  });

  it("still names the plant when the row has no tent", () => {
    const [c] = select([row("d1", { soil_moisture_pct: 19 }, { tent_id: null })]);
    expect(c).toMatchObject({ plantId: SWAMP.id, tentId: null });
  });
});

describe("plant alert wording", () => {
  it("puts the plant's name in front of the title", () => {
    expect(plantAlertTitle("Swamp Vapor", "Soil water below target")).toBe(
      "Swamp Vapor: Soil water below target",
    );
  });

  it.each([null, undefined, "", "   ", "0b0e7c1a-1111-4222-8333-444444444444"])(
    "leaves the title plain for the name %s",
    (name) => {
      expect(plantAlertTitle(name, "Soil water below target")).toBe("Soil water below target");
    },
  );

  it("tidies and shortens a long name", () => {
    expect(displayPlantName("  Swamp \n Vapor ")).toBe("Swamp Vapor");
    expect(displayPlantName("x".repeat(80))).toHaveLength(60);
  });

  it.each(["Swamp Vapor", "Above target", "Pheno: 3"])(
    "finds the rule title again for a plant called %s",
    (name) => {
      const title = "Soil water below target";
      expect(plantAlertBaseTitle(plantAlertTitle(name, title))).toBe(title);
      expect(plantAlertBaseTitle(title)).toBe(title);
    },
  );

  it("asks for a look, never to water, and keeps the action's direction right", () => {
    const [noted] = withPlantCheckNote([{ reason: "Soil temp is above the configured maximum." }]);
    expect(noted.reason).toBe("Soil temp is above the configured maximum. Check the pot.");
    const alert = { metric: "soil_temp", title: "Low Rider: Soil temp above target", ...noted };
    expect(
      recommendedActionForAlert(alert as Parameters<typeof recommendedActionForAlert>[0]),
    ).toMatch(/heat load/);
  });
});

describe("isHeldByClearedAlert", () => {
  const REASON =
    "Soil water is below the configured minimum. Observed 19% (configured target 30–45%). Check the pot.";
  const alert = { metric: "soil", title: "Soil water below target", reason: REASON };
  const cleared: ClearedAlertRow = {
    plant_id: SWAMP.id,
    tent_id: "tent-1",
    metric: "soil",
    source: "environment_alerts",
    title: "Swamp Vapor: Soil water below target",
    reason: REASON,
    status: "dismissed",
    updated_at: at(60),
    originating_timeline_events: [{ id: "d0", type: "diary_entry", occurred_at: at(70) }],
  };
  const held = (
    rows: ClearedAlertRow[],
    over: Partial<Parameters<typeof isHeldByClearedAlert>[0]> = {},
  ) =>
    isHeldByClearedAlert({
      alert,
      observedAt: at(2),
      plantId: SWAMP.id,
      tentId: "tent-1",
      source: "environment_alerts",
      targets: compareSnapshotToTargets(
        select([row("d1", { soil_moisture_pct: 19 })])[0].snapshot,
        TARGETS,
      ),
      clearedRows: rows,
      history: [{ metric: "soil", value: 19, atMs: NOW - 2 * MIN }],
      ...over,
    });
  const point = (value: number, minutesAgo: number, metric: "soil" | "soil_ec" = "soil") => ({
    metric,
    value,
    atMs: NOW - minutesAgo * MIN,
  });

  it("holds while nothing typed since has been back in range", () => {
    expect(held([cleared])).toBe(true);
    expect(held([{ ...cleared, status: "resolved" }])).toBe(true);
    expect(
      held([cleared], { history: [point(19, 2), point(38, 90), point(1.5, 30, "soil_ec")] }),
    ).toBe(true);
  });

  it("lets go once a typed reading was back in range, bounds included", () => {
    for (const value of [30, 38, 45]) {
      expect(held([cleared], { history: [point(19, 2), point(value, 30)] })).toBe(false);
    }
    expect(held([cleared], { history: [point(19, 2), point(29.9, 30)] })).toBe(true);
  });

  it("lets go exactly 24 hours after the alert was cleared", () => {
    // Spelled out on purpose: built from the constant, a changed limit would still pass.
    const day = 24 * 60 * 60 * 1000;
    const clearedAt = (ms: number) => new Date(NOW - 2 * MIN - ms).toISOString();
    expect(held([{ ...cleared, updated_at: clearedAt(day) }])).toBe(false);
    expect(held([{ ...cleared, updated_at: clearedAt(day - 1) }])).toBe(true);
  });

  it.each<[string, Partial<ClearedAlertRow>]>([
    ["another plant", { plant_id: KUSH.id }],
    ["the whole tent", { plant_id: null }],
    ["another metric", { metric: "soil_ec" }],
    ["the other direction", { title: "Swamp Vapor: Soil water above target" }],
    ["another range", { reason: "Observed 19% (configured target 25–45%)." }],
    ["a sensor reading", { originating_timeline_events: [{ type: "sensor_snapshot" }] }],
    ["no evidence", { originating_timeline_events: null }],
    ["no time", { updated_at: null }],
    ["an alert still open", { status: "open" }],
    ["another source", { source: "manual" }],
  ])("is not held by %s", (_label, over) => {
    expect(held([{ ...cleared, ...over }])).toBe(false);
  });

  it("holds a tent alert only by that tent's own cleared alert", () => {
    const tentRow = { ...cleared, plant_id: null, title: "Soil water below target" };
    expect(held([tentRow], { plantId: null })).toBe(true);
    expect(held([{ ...tentRow, tent_id: "tent-2" }], { plantId: null })).toBe(false);
  });
});
