/**
 * One-word answers on the Dashboard TEMP, RH and VPD tiles.
 * The word must match what the alerts say about the same reading, and it must
 * be absent whenever Verdant cannot stand behind it.
 */
import { describe, expect, it } from "vitest";
import {
  buildDashboardReadingVerdicts,
  dashboardStageByTentId,
  type DashboardVerdictContext,
} from "@/lib/dashboardReadingVerdictRules";
import type { DashboardReadingTile } from "@/lib/dashboardRedesignRules";
import type { ReadingSlot } from "@/lib/fieldNotebookViewModel";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import { buildEnvironmentAlerts } from "@/lib/environmentAlerts";
import { compareSnapshotToTargets, type GrowTargets } from "@/lib/environmentTargetComparison";
import type { SensorSnapshot } from "@/lib/sensorSnapshot";

const NOW = Date.parse("2026-12-30T18:00:00.000Z");
const GROW = "grow-a";

type Metric = "TEMP" | "RH" | "VPD";
type Numbers = Partial<Record<Metric, number | undefined>>;

function slots(values: Numbers): ReadingSlot[] {
  return (Object.keys(values) as Metric[]).map((label) => ({
    label,
    value: "shown",
    source: "Live",
    ageLabel: "2m ago",
    capturedAtMs: NOW,
    ...(values[label] === undefined ? {} : { gradingValue: values[label] }),
  }));
}

function tiles(
  values: Numbers,
  word: DashboardReadingTile["word"] = "fresh",
): DashboardReadingTile[] {
  return (Object.keys(values) as Metric[]).map((label) => ({
    label,
    value: word === "missing" ? null : "shown",
    word,
    source: "Live",
    ageLabel: "2m ago",
  }));
}

function context(over: Partial<DashboardVerdictContext> = {}): DashboardVerdictContext {
  return {
    targetsGrowId: GROW,
    targets: null,
    stageByTentId: { "tent-a": "flower" },
    temperatureUnit: "celsius",
    ...over,
  };
}

function verdicts(
  values: Numbers,
  over: Partial<DashboardVerdictContext> = {},
  word: DashboardReadingTile["word"] = "fresh",
  tentGrowId: string | null = GROW,
) {
  return buildDashboardReadingVerdicts({
    tiles: tiles(values, word),
    slots: slots(values),
    tentId: "tent-a",
    tentGrowId,
    context: context(over),
  });
}

describe("dashboard reading verdicts: stage target", () => {
  it("says in range, high or low for each tile, with whose target it is", () => {
    const got = verdicts({ TEMP: 24, RH: 62, VPD: 0.7 });
    expect(got.TEMP).toEqual({
      word: DASHBOARD_REDESIGN_COPY.verdictInRange,
      target: "Flower target 20 to 26°C",
      note: null,
    });
    expect(got.RH).toEqual({
      word: DASHBOARD_REDESIGN_COPY.verdictHigh,
      target: "Flower target 40 to 55%",
      note: null,
    });
    expect(got.VPD).toEqual({
      word: DASHBOARD_REDESIGN_COPY.verdictLow,
      target: "Flower target 1 to 1.5 kPa",
      note: null,
    });
  });

  it("shows the temperature target in the grower's own unit", () => {
    expect(verdicts({ TEMP: 24 }, { temperatureUnit: "fahrenheit" }).TEMP?.target).toBe(
      "Flower target 68 to 78.8°F",
    );
  });

  it("keeps the alert tolerance at the edges and says so when it is used", () => {
    expect(verdicts({ RH: 55 }).RH?.word).toBe("In range");
    expect(verdicts({ RH: 55 }).RH?.note).toBeNull();
    expect(verdicts({ RH: 56.5 }).RH?.word).toBe("In range");
    expect(verdicts({ RH: 56.5 }).RH?.note).toBe(DASHBOARD_REDESIGN_COPY.verdictCloseEnough);
    expect(verdicts({ RH: 56.6 }).RH?.word).toBe("High");
    expect(verdicts({ TEMP: 26.3 }).TEMP?.word).toBe("In range");
    expect(verdicts({ TEMP: 26.4 }).TEMP?.word).toBe("High");
  });

  it("treats zero as a real reading", () => {
    expect(verdicts({ TEMP: 0 }).TEMP?.word).toBe("Low");
    expect(verdicts({ VPD: 0 }).VPD?.word).toBe("Low");
  });

  it("softens a low temperature that is normal with the lights off", () => {
    const night = verdicts({ TEMP: 18 }).TEMP;
    expect(night?.word).toBe(DASHBOARD_REDESIGN_COPY.verdictLowIfLightsOn);
    expect(night?.note).toBe("Fine with the lights off, when 17 to 20°C is the target.");
    expect(verdicts({ TEMP: 16.9 }).TEMP?.word).toBe("Low");
    // Seedlings have the same target day and night, so cool is just low.
    expect(verdicts({ TEMP: 20 }, { stageByTentId: { "tent-a": "seedling" } }).TEMP?.word).toBe(
      "Low",
    );
  });
});

describe("dashboard stage lookup", () => {
  it("keeps each tent's own stage, and null when it is not known", () => {
    expect(
      dashboardStageByTentId([
        { tent: { id: "tent-a" }, envStage: "flower" },
        { tent: { id: "tent-b" }, envStage: null },
      ]),
    ).toEqual({ "tent-a": "flower", "tent-b": null });
  });
});

describe("dashboard reading verdicts: the grower's own target", () => {
  const own: GrowTargets = { rh: { min: 45, max: 60 }, temp: { min: 21, max: null } };

  it("wins over the stage target and says it is theirs", () => {
    expect(verdicts({ RH: 58 }, { targets: own }).RH).toEqual({
      word: "In range",
      target: "Your target 45 to 60%",
      note: null,
    });
    expect(verdicts({ RH: 60.1 }, { targets: own }).RH?.word).toBe("High");
  });

  it("handles a one-sided target and keeps a plain Low under it", () => {
    expect(verdicts({ TEMP: 18 }, { targets: own }).TEMP).toEqual({
      word: "Low",
      target: "Your target at least 21°C",
      note: null,
    });
    expect(verdicts({ VPD: 1.4 }, { targets: { vpd: { min: null, max: 1.3 } } }).VPD).toMatchObject(
      { word: "High", target: "Your target up to 1.3 kPa" },
    );
  });

  it("gives no word to a metric the grower left out, as the alerts do", () => {
    expect(verdicts({ VPD: 3 }, { targets: own }).VPD).toBeUndefined();
  });

  it("works when the stage is not known", () => {
    expect(verdicts({ RH: 70 }, { targets: own, stageByTentId: { "tent-a": null } }).RH?.word).toBe(
      "High",
    );
  });
});

describe("dashboard reading verdicts: no word rather than a guess", () => {
  it.each(["stale", "missing", "not trusted"] as const)("gives no word to a %s reading", (word) => {
    expect(verdicts({ TEMP: 40, RH: 90, VPD: 3 }, {}, word)).toEqual({});
  });

  it("gives no word when the stage is unknown or has no target", () => {
    for (const stage of [null, "", "mystery", "harvest", "curing"]) {
      expect(
        verdicts({ TEMP: 40, RH: 90, VPD: 3 }, { stageByTentId: { "tent-a": stage } }),
      ).toEqual({});
    }
    expect(verdicts({ TEMP: 40 }, { stageByTentId: {} })).toEqual({});
  });

  it("gives no word without a gradable number", () => {
    expect(verdicts({ TEMP: undefined })).toEqual({});
    expect(verdicts({ TEMP: Number.NaN })).toEqual({});
  });

  it("gives no word until this tent's own grow targets have loaded", () => {
    const input = {
      tiles: tiles({ TEMP: 40 }),
      slots: slots({ TEMP: 40 }),
      tentId: "tent-a",
      tentGrowId: GROW,
    };
    expect(buildDashboardReadingVerdicts({ ...input, context: null })).toEqual({});
    expect(verdicts({ TEMP: 40 }, { targetsGrowId: "grow-b" })).toEqual({});
    expect(verdicts({ TEMP: 40 }, { targetsGrowId: null }, "fresh", null)).toEqual({});
  });

  it("never grades light", () => {
    const got = buildDashboardReadingVerdicts({
      tiles: [
        { label: "LIGHT", value: "640 µmol", word: "fresh", source: "live", ageLabel: "2m ago" },
      ],
      slots: [
        {
          label: "PPFD",
          value: "640 µmol",
          source: "live",
          ageLabel: "2m ago",
          capturedAtMs: NOW,
          gradingValue: 640,
        },
      ],
      tentId: "tent-a",
      tentGrowId: GROW,
      context: context(),
    });
    expect(got).toEqual({});
  });
});

describe("dashboard reading verdicts match the alerts for the same reading", () => {
  const KEY = { TEMP: "temp", RH: "rh", VPD: "vpd" } as const;
  const SWEEP: Record<Metric, number[]> = {
    TEMP: Array.from({ length: 251 }, (_, i) => 10 + i / 10),
    RH: Array.from({ length: 171 }, (_, i) => 10 + i / 2),
    VPD: Array.from({ length: 261 }, (_, i) => i / 100),
  };
  const OWN: Array<GrowTargets | null> = [
    null,
    { temp: { min: 21, max: 27 }, rh: { min: 45, max: 60 }, vpd: { min: 0.9, max: 1.4 } },
    { rh: { min: null, max: 60 } },
    { soil: { min: 20, max: 40 } },
  ];

  function alertState(metric: Metric, value: number, stage: string, targets: GrowTargets | null) {
    const snapshot: SensorSnapshot = {
      source: "live",
      ts: new Date(NOW).toISOString(),
      temp: null,
      rh: null,
      vpd: null,
      co2: null,
      soil: null,
      soil_ec: null,
      soil_temp: null,
      ppfd: null,
      [KEY[metric]]: value,
    };
    const hit = buildEnvironmentAlerts({
      snapshot,
      quality: { status: "ok", headline: "", reasons: [], suspiciousFields: [] } as never,
      targets: compareSnapshotToTargets(snapshot, targets),
      stage,
      now: NOW,
    }).find((alert) => alert.metric === KEY[metric]);
    if (!hit) return "quiet";
    return hit.id.endsWith(":low") ? "low" : "high";
  }

  it.each(["seedling", "veg", "preflower", "flower", "late_flower", "harvest"])("%s", (stage) => {
    let compared = 0;
    for (const targets of OWN) {
      for (const metric of ["TEMP", "RH", "VPD"] as const) {
        for (const value of SWEEP[metric]) {
          const word = verdicts(
            { [metric]: value },
            { targets, stageByTentId: { "tent-a": stage } },
          )[metric]?.word;
          const alert = alertState(metric, value, stage, targets);
          const expected =
            alert === "high"
              ? ["High"]
              : alert === "low"
                ? ["Low", "Low if lights are on"]
                : ["In range", undefined];
          expect(expected, `${metric} ${value}`).toContain(word);
          compared += 1;
        }
      }
    }
    expect(compared).toBe(4 * (251 + 171 + 261));
  });
});
