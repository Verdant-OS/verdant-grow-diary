/**
 * Friction item 1 (field-notebook walk, 2026-11-19): a reading from one tent
 * is judged by that tent's stage and its plants, never by plants in another
 * tent of the same grow. Pure; resolves through the real precedence helper.
 */
import { describe, expect, it } from "vitest";
import { buildEnvironmentAlerts } from "@/lib/environmentAlerts";
import { compareSnapshotToTargets } from "@/lib/environmentTargetComparison";
import { evaluateSensorQuality } from "@/lib/sensorQuality";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import {
  resolveSnapshotAlertStage,
  resolveSnapshotStageScope,
} from "@/lib/alertSnapshotStageScopeRules";
import { resolveAlertContextStage } from "@/lib/alertStageResolution";
import {
  resolveGrowStagePlants,
  resolveSelectedTentPlantStages,
  resolveSelectedTentStagePlants,
} from "@/lib/alertPlantStageScopeRules";

const TENTS = [
  { id: "tent-a", stage: "seedling" },
  { id: "tent-b", stage: "seedling" },
];

function resolvedFor(
  snapshotTentId: string | null,
  plants: Parameters<typeof resolveGrowStagePlants>[0],
) {
  const scope = resolveSnapshotStageScope({
    snapshotTentId,
    tents: TENTS,
    plants: resolveGrowStagePlants(plants, "g1", TENTS),
  });
  return resolveAlertContextStage({
    growStage: "seedling",
    tentStages: scope.tentStages,
    plantStages: scope.plantStages ?? null,
  }).normalizedStage;
}

describe("resolveSnapshotStageScope", () => {
  const MIXED = [
    { grow_id: "g1", tent_id: "tent-a", stage: "flower" },
    { grow_id: "g1", tent_id: "tent-b", stage: "veg" },
  ];

  it("walk repro: a Flower plant's tent reading is judged as Flower, not seedling", () => {
    // Grow-wide, the two plants disagree, abstain, and seedling governs.
    expect(resolvedFor(null, MIXED)).toBe("seedling");
    expect(resolvedFor("tent-a", MIXED)).toBe("flower");
    expect(resolvedFor("tent-b", MIXED)).toBe("veg");
  });

  it("a plant in another tent never votes", () => {
    const scope = resolveSnapshotStageScope({
      snapshotTentId: "tent-b",
      tents: TENTS,
      plants: [{ tent_id: "tent-a", stage: "flower" }],
    });
    expect(scope).toEqual({ tentStages: ["seedling"], plantStages: [], scope: "tent" });
  });

  it("a grow plant with no tent keeps its vote", () => {
    const scope = resolveSnapshotStageScope({
      snapshotTentId: "tent-a",
      tents: TENTS,
      plants: [{ tent_id: null, stage: "flower" }],
    });
    expect(scope.plantStages).toEqual(["flower"]);
  });

  it("no tent on the snapshot, or a tent outside the grow, stays grow-wide", () => {
    const plants = [{ tent_id: "tent-a", stage: "flower" }];
    for (const id of [null, undefined, "", "tent-z"]) {
      expect(resolveSnapshotStageScope({ snapshotTentId: id, tents: TENTS, plants })).toEqual({
        tentStages: ["seedling", "seedling"],
        plantStages: ["flower"],
        scope: "grow",
      });
    }
  });

  it("passes a pending (null) or absent (undefined) plant read through", () => {
    expect(
      resolveSnapshotStageScope({ snapshotTentId: "tent-a", tents: TENTS, plants: null })
        .plantStages,
    ).toBeNull();
    expect(
      resolveSnapshotStageScope({ snapshotTentId: "tent-a", tents: TENTS, plants: undefined })
        .plantStages,
    ).toBeUndefined();
  });
});

describe("Dashboard and Alerts persist with the same stage (Codex on #3021)", () => {
  // Codex's case: a seedling grow, two seedling tents, a Flower plant in tent
  // A and a Veg plant in tent B, and one reading from tent A. Both pages
  // persist through usePersistEnvironmentAlerts; they must agree on the stage
  // or the same reading opens an above-range alert on one page and a
  // below-range alert on the other.
  const DASHBOARD_PLANTS = [
    { growId: "g1", tentId: "tent-a", stage: "flower", isArchived: false },
    { growId: "g1", tentId: "tent-b", stage: "veg", isArchived: false },
  ];
  const ALERTS_PLANTS = DASHBOARD_PLANTS.map((p) => ({
    grow_id: p.growId,
    tent_id: p.tentId,
    stage: p.stage,
  }));

  function alertsPageStage(snapshotTentId: string | null) {
    const scope = resolveSnapshotStageScope({
      snapshotTentId,
      tents: TENTS,
      plants: resolveGrowStagePlants(ALERTS_PLANTS, "g1", TENTS),
    });
    return resolveAlertContextStage({
      growStage: "seedling",
      tentStages: scope.tentStages,
      plantStages: scope.plantStages ?? null,
    }).normalizedStage;
  }

  // Mirrors Dashboard.tsx: the "all" selection is every grow tent.
  function dashboardStage(snapshotTentId: string | null, selectedTentIds: string[]) {
    const stageContextTents = TENTS.filter((t) => selectedTentIds.includes(t.id));
    const scope = resolveSnapshotStageScope({
      snapshotTentId,
      tents: stageContextTents,
      plants: resolveSelectedTentStagePlants(DASHBOARD_PLANTS, "g1", TENTS, selectedTentIds),
    });
    return resolveAlertContextStage({
      growStage: "seedling",
      tentStages: scope.tentStages,
      plantStages: scope.plantStages,
    }).normalizedStage;
  }

  it("a tent-A reading resolves to Flower on both pages, with all tents selected", () => {
    expect(alertsPageStage("tent-a")).toBe("flower");
    expect(dashboardStage("tent-a", ["tent-a", "tent-b"])).toBe("flower");
  });

  it("a tent-B reading resolves to Veg on both pages", () => {
    expect(alertsPageStage("tent-b")).toBe("veg");
    expect(dashboardStage("tent-b", ["tent-a", "tent-b"])).toBe("veg");
  });

  it("a reading that spans tents keeps the selection-wide stage on both pages", () => {
    expect(alertsPageStage(null)).toBe("seedling");
    expect(dashboardStage(null, ["tent-a", "tent-b"])).toBe("seedling");
  });

  it("a single-tent selection is unchanged: its tent and plants decide", () => {
    expect(dashboardStage("tent-a", ["tent-a"])).toBe("flower");
    expect(dashboardStage(null, ["tent-b"])).toBe("veg");
  });

  it("resolveSelectedTentStagePlants keeps the stages resolveSelectedTentPlantStages returns", () => {
    const ids = ["tent-a", "tent-b"];
    expect(
      resolveSelectedTentStagePlants(DASHBOARD_PLANTS, "g1", TENTS, ids).map((p) => p.stage),
    ).toEqual(resolveSelectedTentPlantStages(DASHBOARD_PLANTS, "g1", TENTS, ids));
  });
});

describe("resolveSnapshotAlertStage: one path for the Alerts header and saved alerts (Sour Diesel on #3021)", () => {
  const PLANTS = [
    { grow_id: "g1", tent_id: "tent-a", stage: "flower" },
    { grow_id: "g1", tent_id: "tent-b", stage: "veg" },
  ];
  const base = { growId: "g1", growStage: "seedling", tents: TENTS, plants: PLANTS };

  it("matches the scoped composition for every reading tent", () => {
    for (const snapshotTentId of ["tent-a", "tent-b", null, "tent-elsewhere"]) {
      const stage = resolveSnapshotAlertStage({ ...base, snapshotTentId });
      const scope = resolveSnapshotStageScope({
        snapshotTentId,
        tents: TENTS,
        plants: resolveGrowStagePlants(PLANTS, "g1", TENTS),
      });
      expect(stage).toBe(
        resolveAlertContextStage({
          growStage: "seedling",
          tentStages: scope.tentStages,
          plantStages: scope.plantStages ?? null,
        }).stage,
      );
    }
  });

  it("a Flower plant's tent reading is judged as flower, not the grow-wide seedling", () => {
    expect(resolveSnapshotAlertStage({ ...base, snapshotTentId: "tent-a" })).toBe("flower");
    expect(resolveSnapshotAlertStage({ ...base, snapshotTentId: null })).toBe("seedling");
  });

  it("ignores plants of another grow and passes a pending plant read through", () => {
    expect(
      resolveSnapshotAlertStage({
        ...base,
        plants: [{ grow_id: "g2", tent_id: "tent-a", stage: "flower" }],
        snapshotTentId: "tent-a",
      }),
    ).toBe("seedling");
    expect(resolveSnapshotAlertStage({ ...base, plants: null, snapshotTentId: "tent-a" })).toBe(
      "seedling",
    );
  });

  it("with no grow id, the plants vote as given", () => {
    expect(
      resolveSnapshotAlertStage({
        growId: null,
        growStage: "seedling",
        tents: TENTS,
        plants: [{ tent_id: "tent-a", stage: "flower" }],
        snapshotTentId: "tent-a",
      }),
    ).toBe("flower");
  });
});

describe("Vegetation Alpha: a reading with no single tent in a mixed-stage grow (2026-12-07)", () => {
  // A live Veg tent, a Seedling isolation tent, and a grow row still holding
  // the "seedling" creation default. A snapshot that names no tent (two
  // tents' rows, or a Quick Log reading from another tent) used to resolve to
  // the grow row, so 55% RH saved as "Humidity below stage range ... seedling
  // range 65%–75%". The Seedling tent keeps its vote, so a tent-less reading
  // has no single stage and uses the default band, not Veg.
  const tents = [
    { id: "alpha", stage: "Veg" },
    { id: "iso", stage: "Seedling" },
    { id: "bravo", stage: null },
  ];
  const plants = [
    { grow_id: "g1", tent_id: "alpha", stage: "veg" },
    { grow_id: "g1", tent_id: "iso", stage: "seedling" },
  ];
  const base = { growId: "g1", growStage: "seedling", tents, plants };

  it("a reading from Alpha is still judged by Veg", () => {
    expect(resolveSnapshotAlertStage({ ...base, snapshotTentId: "alpha" })).toBe("Veg");
  });

  it("a deliberate Seedling tent beside Veg resolves no stage, not Veg", () => {
    for (const snapshotTentId of [null, undefined, "", "tent-outside-grow"]) {
      expect(resolveSnapshotAlertStage({ ...base, snapshotTentId })).toBeNull();
    }
  });

  it("a mixed-stage grow with no targets still alerts on extremes, and not on a seedling band", () => {
    const stage = resolveAlertContextStage({
      growStage: "seedling",
      tentStages: ["veg", "flower"],
    }).stage;
    expect(stage).toBeNull();
    const now = new Date("2026-12-08T12:00:00Z").getTime();
    const alertsFor = (partial: Partial<SensorSnapshot>) => {
      const snapshot: SensorSnapshot = {
        ...EMPTY_SNAPSHOT,
        source: "live",
        ts: new Date(now).toISOString(),
        ...partial,
      };
      return buildEnvironmentAlerts({
        snapshot,
        quality: evaluateSensorQuality(snapshot, now),
        targets: compareSnapshotToTargets(snapshot, null),
        now,
        stage,
      }).filter((alert) => alert.source === "default_thresholds");
    };
    for (const reading of [
      { temp: 40, rh: 5, vpd: 3.5 },
      { temp: 2, rh: 99, vpd: 0.05 },
    ]) {
      const alerts = alertsFor(reading);
      expect(alerts.map((alert) => alert.metric).sort()).toEqual(["rh", "temp", "vpd"]);
      for (const alert of alerts) {
        expect(alert.reason.toLowerCase()).not.toContain("seedling");
      }
    }
    const calm = alertsFor({ temp: 24, rh: 55, vpd: 1.0 });
    expect(calm).toEqual([]);
    // Default VPD min is 0.6. 0.5 is below it. A mutant that lowers the min
    // to 0.4 puts 0.5 inside the band and this alert disappears.
    const lowVpd = alertsFor({ temp: 24, rh: 50, vpd: 0.5 });
    expect(lowVpd.map((alert) => alert.metric)).toEqual(["vpd"]);
    expect(lowVpd[0]?.reason).toContain("0.6");
  });

  it("a flower grow with a seedling tent and a flower tent uses the default band", () => {
    const stage = resolveAlertContextStage({
      growStage: "flower",
      tentStages: ["seedling", "flower"],
    }).stage;
    expect(stage).toBeNull();
    const now = new Date("2026-12-08T12:00:00Z").getTime();
    const snapshot: SensorSnapshot = {
      ...EMPTY_SNAPSHOT,
      source: "live",
      ts: new Date(now).toISOString(),
      temp: 40,
      rh: 5,
      vpd: 3.5,
    };
    const alerts = buildEnvironmentAlerts({
      snapshot,
      quality: evaluateSensorQuality(snapshot, now),
      targets: compareSnapshotToTargets(snapshot, null),
      now,
      stage,
    }).filter((alert) => alert.source === "default_thresholds");
    expect(alerts.map((alert) => alert.metric).sort()).toEqual(["rh", "temp", "vpd"]);
    for (const alert of alerts) {
      expect(alert.reason.toLowerCase()).not.toContain("seedling");
      expect(alert.reason.toLowerCase()).not.toContain("flower");
    }
  });

  it("a blank stage is not an explicit stage, so the default band still applies", () => {
    const now = new Date("2026-12-08T12:00:00Z").getTime();
    const snapshot: SensorSnapshot = {
      ...EMPTY_SNAPSHOT,
      source: "live",
      ts: new Date(now).toISOString(),
      temp: 40,
      rh: 5,
      vpd: 3.5,
    };
    const alerts = buildEnvironmentAlerts({
      snapshot,
      quality: evaluateSensorQuality(snapshot, now),
      targets: compareSnapshotToTargets(snapshot, null),
      now,
      stage: "   ",
    }).filter((alert) => alert.source === "default_thresholds");
    expect(alerts.map((alert) => alert.metric).sort()).toEqual(["rh", "temp", "vpd"]);
  });

  it("tents that agree still resolve, so a one-stage grow keeps its alerts", () => {
    const agreeing = [
      { id: "alpha", stage: "Veg" },
      { id: "bravo", stage: "vegetative" },
    ];
    expect(resolveSnapshotAlertStage({ ...base, tents: agreeing, snapshotTentId: null })).toBe(
      "Veg",
    );
  });
});
