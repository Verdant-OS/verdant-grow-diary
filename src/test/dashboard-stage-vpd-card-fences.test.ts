/**
 * Copilot on #3135 at d98cc5f1: the Dashboard Stage VPD card showed a VPD
 * calculated from temperature and RH that Tonight withholds (a rejected VPD
 * row in the capture, a live temperature beside a manual RH) and dated it by
 * the snapshot's newest timestamp, so an old pair beside a fresh CO2 reading
 * read as current. These pin the card's own fences.
 */
import { describe, expect, it } from "vitest";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import {
  DASHBOARD_STAGE_VPD_INVALID_TEXT,
  DASHBOARD_STAGE_VPD_OUT_OF_RANGE_TEXT,
  dashboardStageCardVpd,
  dashboardStageVpdInvalidText,
} from "@/lib/dashboardStageVpdCardRules";
import { LatestSnapshotQuickLogMerge } from "@/lib/latestSnapshotQuickLogMerge";
import type { SensorReading } from "@/mock";
import { classifyVpdAgainstStage } from "@/lib/vpdStageTargetRules";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";

const INPUTS_INVALID = { value: null, stale: false, invalid: true, invalidReason: "inputs" };

const NOW_MS = Date.parse("2026-12-02T03:00:00.000Z");
const FRESH_AT = new Date(NOW_MS - 2 * 60_000).toISOString();
const TWO_DAYS_AGO = new Date(NOW_MS - 2 * 24 * 60 * 60_000).toISOString();

type CardSnapshot = Parameters<typeof dashboardStageCardVpd>[0];

function card(snapshot: CardSnapshot) {
  return dashboardStageCardVpd(snapshot, withCaptureDerivedVpd(snapshot as SensorSnapshot), NOW_MS);
}

const livePair = {
  ...EMPTY_SNAPSHOT,
  source: "live",
  ts: FRESH_AT,
  temp: 25,
  rh: 65,
  metric_refs: {
    temp: { id: "t", captured_at: FRESH_AT, source: "live" },
    rh: { id: "r", captured_at: FRESH_AT, source: "live" },
  },
} as CardSnapshot;

describe("Dashboard Stage VPD card fences (Copilot on #3135)", () => {
  it("shows the calculated VPD for one fresh capture", () => {
    const shown = card(livePair);
    expect(shown.value).toBeCloseTo(1.11, 2);
    expect(shown.stale).toBe(false);
  });

  it("keeps a stored VPD as before", () => {
    expect(card({ ...livePair!, vpd: 1.2 } as CardSnapshot)).toEqual({ value: 1.2, stale: false });
  });

  it("withholds the value when the capture's VPD row was rejected", () => {
    const shown = card({
      ...livePair!,
      rejected_quality_rows: [
        {
          metric: "vpd_kpa",
          value: 9.9,
          captured_at: FRESH_AT,
          source: "live",
          quality: "invalid",
        },
      ],
    } as CardSnapshot);
    expect(shown.value).toBeNull();
    expect(
      classifyVpdAgainstStage({ value: shown.value, stage: "veg", stale: shown.stale })
        .classification,
    ).not.toBe("in_target");
  });

  it("withholds the value for a live temperature beside a manual RH", () => {
    const shown = card({
      ...livePair!,
      source: "manual",
      metric_refs: { temp: { id: "t", captured_at: FRESH_AT, source: "live" } },
      manual_metric_refs: { rh: { captured_at: FRESH_AT } },
    } as CardSnapshot);
    expect(shown.value).toBeNull();
  });

  it("withholds the value for two devices at one instant", () => {
    const shown = card({
      ...livePair!,
      metric_device_ids: { temp: "dev-a", rh: "dev-b" },
    } as CardSnapshot);
    expect(shown.value).toBeNull();
  });

  it("dates the value by the pair's capture, not a newer CO2 reading", () => {
    const shown = card({
      ...EMPTY_SNAPSHOT,
      source: "manual",
      ts: FRESH_AT,
      temp: 25,
      rh: 65,
      co2: 800,
      metric_refs: { co2: { id: "c", captured_at: FRESH_AT, source: "live" } },
      manual_metric_refs: {
        temp: { captured_at: TWO_DAYS_AGO },
        rh: { captured_at: TWO_DAYS_AGO },
      },
    } as CardSnapshot);
    expect(shown.value).toBeCloseTo(1.11, 2);
    expect(shown.stale).toBe(true);
  });
});

describe("Dashboard Stage VPD card with a stuck or unrealistic pair (#3135)", () => {
  function manualPair(tempC: number | null, rh: number | null) {
    return card({
      ...EMPTY_SNAPSHOT,
      source: "manual",
      ts: FRESH_AT,
      temp: tempC,
      rh,
    } as CardSnapshot);
  }

  it("shows 5°C and 0% RH as invalid, with no VPD and no in-range grade", () => {
    const shown = manualPair(5, 0);
    expect(shown).toEqual(INPUTS_INVALID);
    const graded = classifyVpdAgainstStage({
      value: shown.value,
      stage: "veg",
      stale: shown.stale,
    });
    expect(graded.classification).not.toBe("in_target");
    expect(DASHBOARD_STAGE_VPD_INVALID_TEXT).toMatch(/^Invalid reading/);
  });

  // RH at 100% calculates to 0 kPa, which the VPD range rule also rejects; the
  // reason ("inputs", not "vpd_range") is what pins isHumidityStuckExtreme.
  it("shows RH at 100% as invalid because the RH is stuck", () => {
    expect(manualPair(25, 100)).toEqual(INPUTS_INVALID);
  });

  it("still shows 2.39 kPa for 84°F and 40% RH", () => {
    const shown = manualPair(((84 - 32) * 5) / 9, 40);
    expect(shown.value?.toFixed(2)).toBe("2.39");
    expect(shown.invalid).toBeUndefined();
  });

  it("shows a present but impossible RH (101%) as invalid, not as missing", () => {
    expect(manualPair(25, 101)).toEqual(INPUTS_INVALID);
  });

  it("shows an out-of-range temperature as invalid, not as missing", () => {
    expect(manualPair(70, 50)).toEqual(INPUTS_INVALID);
  });

  it("keeps missing apart from invalid: no RH is no VPD, not an invalid reading", () => {
    expect(manualPair(25, null)).toEqual({ value: null, stale: false });
  });
});

describe("Dashboard Stage VPD card, Seat C on #3135 at 974572b2", () => {
  function storedBeside(tempC: number, rh: number) {
    return card({
      ...EMPTY_SNAPSHOT,
      source: "manual",
      ts: FRESH_AT,
      temp: tempC,
      rh,
      vpd: 1.1,
    } as CardSnapshot);
  }

  // P2-1: the fences run before a stored VPD is trusted, as Tonight's do.
  it.each([
    ["25°C / 0% RH", 25, 0],
    ["25°C / 100% RH", 25, 100],
    ["25°C / 101% RH", 25, 101],
    ["25°C / -1% RH", 25, -1],
    ["5°C / 0% RH", 5, 0],
    ["70°C / 50% RH", 70, 50],
    ["44°C / 50% RH", 44, 50],
  ])("shows a stored 1.10 kPa beside %s as invalid", (_label, tempC, rh) => {
    expect(storedBeside(tempC, rh)).toEqual(INPUTS_INVALID);
  });

  it("still shows a stored 1.10 kPa beside a realistic 25°C / 65% RH", () => {
    expect(storedBeside(25, 65)).toEqual({ value: 1.1, stale: false });
  });

  // P2-2: only a climate sibling from the pair's own capture withholds it.
  const rejectedRow = (metric: string, deviceId?: string) => ({
    metric,
    value: 1,
    captured_at: FRESH_AT,
    source: "live",
    quality: "invalid",
    ...(deviceId ? { device_id: deviceId } : {}),
  });
  const sameDevicePair = {
    ...livePair!,
    metric_device_ids: { temp: "dev-a", rh: "dev-a" },
  } as CardSnapshot;

  it("keeps a live 25°C / 65% when only a CO2 row at the same instant was rejected", () => {
    const shown = card({
      ...livePair!,
      rejected_quality_rows: [rejectedRow("co2_ppm")],
    } as CardSnapshot);
    expect(shown.value).toBeCloseTo(1.11, 2);
  });

  it("keeps a live 25°C / 65% when another device's temperature at that instant was rejected", () => {
    const shown = card({
      ...sameDevicePair!,
      rejected_quality_rows: [rejectedRow("temperature_c", "dev-b")],
    } as CardSnapshot);
    expect(shown.value).toBeCloseTo(1.11, 2);
  });

  it("withholds it when the same device's temperature at that instant was rejected", () => {
    const shown = card({
      ...sameDevicePair!,
      rejected_quality_rows: [rejectedRow("temperature_c", "dev-a")],
    } as CardSnapshot);
    expect(shown.value).toBeNull();
  });

  // P2-3 (the #3134 case): a fresh manual pair never inherits the base
  // snapshot's two sensor devices.
  it("shows the VPD for a fresh manual 25°C / 65% over a base with temp on dev-a and RH on dev-b", () => {
    const OLD_AT = new Date(NOW_MS - 30 * 60_000).toISOString();
    const base = {
      ...EMPTY_SNAPSHOT,
      source: "live",
      ts: OLD_AT,
      temp: 22,
      rh: 55,
      tent_id: "tent-a",
      metric_refs: {
        temp: { id: "t", captured_at: OLD_AT, source: "live" },
        rh: { id: "r", captured_at: OLD_AT, source: "live" },
      },
      metric_device_ids: { temp: "dev-a", rh: "dev-b" },
    } as CardSnapshot;
    const reading = {
      ts: FRESH_AT,
      capturedAt: FRESH_AT,
      tentId: "tent-a",
      temp: 25,
      rh: 65,
      vpd: null,
      co2: 0,
      soil: 0,
      source: "manual",
      status: "ok",
      observedMetrics: ["temp", "rh"],
    } as unknown as SensorReading;
    // The merge keeps the base's capture evidence; the card type carries it.
    const merged = LatestSnapshotQuickLogMerge.merge(
      base!,
      [reading],
      ["tent-a"],
      NOW_MS,
    ) as CardSnapshot;
    expect(merged!.metric_device_ids).toEqual({ temp: "dev-a", rh: "dev-b" });
    const shown = card(merged);
    expect(shown.value).toBeCloseTo(1.11, 2);
    expect(shown.stale).toBe(false);
  });

  // Optional P3: a realistic pair whose VPD is out of range says so.
  it("names the range, not a stuck sensor, for 25°C / 95% RH (0.16 kPa, a clone dome)", () => {
    const shown = card({
      ...EMPTY_SNAPSHOT,
      source: "manual",
      ts: FRESH_AT,
      temp: 25,
      rh: 95,
    } as CardSnapshot);
    expect(shown).toEqual({ value: null, stale: false, invalid: true, invalidReason: "vpd_range" });
    expect(dashboardStageVpdInvalidText("vpd_range")).toBe(DASHBOARD_STAGE_VPD_OUT_OF_RANGE_TEXT);
    expect(DASHBOARD_STAGE_VPD_OUT_OF_RANGE_TEXT).toContain("0.2–3.0 kPa");
    expect(DASHBOARD_STAGE_VPD_OUT_OF_RANGE_TEXT).toMatch(/clone dome/);
    expect(dashboardStageVpdInvalidText("inputs")).toBe(DASHBOARD_STAGE_VPD_INVALID_TEXT);
  });
});

describe("Dashboard Stage VPD card, Seat C on #3135 at cbde028f", () => {
  const OLD_AT = new Date(NOW_MS - 30 * 60_000).toISOString();
  const liveBase = {
    ...EMPTY_SNAPSHOT,
    source: "live",
    ts: OLD_AT,
    temp: 22,
    rh: 55,
    tent_id: "tent-a",
    metric_refs: {
      temp: { id: "t", captured_at: OLD_AT, source: "live" },
      rh: { id: "r", captured_at: OLD_AT, source: "live" },
    },
  } as CardSnapshot;

  function mergedQuickLogPairAt(offsetMs: number) {
    const at = new Date(NOW_MS + offsetMs).toISOString();
    const reading = {
      ts: at,
      capturedAt: at,
      tentId: "tent-a",
      temp: 25,
      rh: 65,
      vpd: null,
      co2: 0,
      soil: 0,
      source: "manual",
      status: "ok",
      observedMetrics: ["temp", "rh"],
    } as unknown as SensorReading;
    return LatestSnapshotQuickLogMerge.merge(
      liveBase!,
      [reading],
      ["tent-a"],
      NOW_MS,
    ) as CardSnapshot;
  }

  // P2: a phone clock a few minutes fast. The Quick Log merge admits five
  // minutes of skew; Tonight admits one and shows anything later as Unknown.
  it("shows no VPD for a Quick Log pair dated two minutes ahead", () => {
    const merged = mergedQuickLogPairAt(2 * 60_000);
    expect(merged!.manual_metric_refs?.temp).toBeDefined();
    const shown = card(merged);
    expect(shown.value).toBeNull();
    expect(shown.invalid).toBeUndefined();
    expect(
      classifyVpdAgainstStage({ value: shown.value, stage: "veg", stale: shown.stale })
        .classification,
    ).not.toBe("in_target");
  });

  it("still shows a Quick Log pair at Tonight's one-minute skew boundary", () => {
    const shown = card(mergedQuickLogPairAt(60_000));
    expect(shown.value).toBeCloseTo(1.11, 2);
    expect(shown.stale).toBe(false);
  });

  it("shows no VPD for a live pair dated two minutes ahead", () => {
    const AHEAD = new Date(NOW_MS + 2 * 60_000).toISOString();
    const shown = card({
      ...livePair!,
      ts: AHEAD,
      metric_refs: {
        temp: { id: "t", captured_at: AHEAD, source: "live" },
        rh: { id: "r", captured_at: AHEAD, source: "live" },
      },
    } as CardSnapshot);
    expect(shown.value).toBeNull();
  });

  // P2: imported history is never a current, in-target grade, even when a
  // manual CO2 at the same instant makes the aggregate source `manual`.
  const csvPair = (extra: object = {}) =>
    card({
      ...EMPTY_SNAPSHOT,
      source: "csv",
      ts: FRESH_AT,
      temp: 25,
      rh: 65,
      metric_refs: {
        temp: { id: "t", captured_at: FRESH_AT, source: "csv" },
        rh: { id: "r", captured_at: FRESH_AT, source: "csv" },
      },
      ...extra,
    } as CardSnapshot);

  it("never grades a CSV pair beside a manual CO2 at the same instant as current", () => {
    const shown = csvPair({
      source: "manual",
      co2: 800,
      manual_metric_refs: { co2: { captured_at: FRESH_AT } },
    });
    expect(shown).toEqual({ value: null, stale: true });
    expect(
      classifyVpdAgainstStage({ value: shown.value, stage: "veg", stale: shown.stale })
        .classification,
    ).not.toBe("in_target");
  });

  it("never grades a CSV pair on its own", () => {
    expect(csvPair()).toEqual({ value: null, stale: true });
  });

  it("still grades a fresh manual pair beside the same manual CO2", () => {
    const shown = card({
      ...EMPTY_SNAPSHOT,
      source: "manual",
      ts: FRESH_AT,
      temp: 25,
      rh: 65,
      co2: 800,
      manual_metric_refs: {
        temp: { captured_at: FRESH_AT },
        rh: { captured_at: FRESH_AT },
        co2: { captured_at: FRESH_AT },
      },
    } as CardSnapshot);
    expect(shown.value).toBeCloseTo(1.11, 2);
    expect(shown.stale).toBe(false);
  });
});

describe("Dashboard Stage VPD card, Seat A and Seat C on #3135 at 7d2acec1", () => {
  const AHEAD = new Date(NOW_MS + 2 * 60_000).toISOString();
  const OLD_AT = new Date(NOW_MS - 30 * 60_000).toISOString();

  const notInTarget = (shown: ReturnType<typeof card>) =>
    expect(
      classifyVpdAgainstStage({ value: shown.value, stage: "veg", stale: shown.stale })
        .classification,
    ).not.toBe("in_target");

  // Seat A P2-1: the stored-VPD path ran none of the pair fences.
  const storedPair = (source: string, at: string, extra: object = {}) =>
    card({
      ...EMPTY_SNAPSHOT,
      source,
      ts: at,
      temp: 25,
      rh: 65,
      vpd: 1.1,
      metric_refs: {
        temp: { id: "t", captured_at: at, source },
        rh: { id: "r", captured_at: at, source },
        vpd: { id: "v", captured_at: at, source },
      },
      ...extra,
    } as CardSnapshot);

  it("never grades a stored CSV VPD of 1.1 on its own", () => {
    const shown = storedPair("csv", FRESH_AT);
    expect(shown).toEqual({ value: null, stale: true });
    notInTarget(shown);
  });

  it("never grades a stored CSV VPD beside a manual CO2 at the same instant", () => {
    const shown = storedPair("csv", FRESH_AT, {
      source: "manual",
      co2: 800,
      manual_metric_refs: { co2: { captured_at: FRESH_AT } },
    });
    expect(shown).toEqual({ value: null, stale: true });
    notInTarget(shown);
  });

  it("shows no stored VPD dated two minutes ahead", () => {
    const shown = storedPair("live", AHEAD);
    expect(shown.value).toBeNull();
    notInTarget(shown);
  });

  it("still shows a fresh stored live VPD", () => {
    expect(storedPair("live", FRESH_AT)).toEqual({ value: 1.1, stale: false });
  });

  // Seat A P2-2: real ingest transports the canon classifier leaves unknown.
  const pairFrom = (source: string, at = FRESH_AT) =>
    card({
      ...EMPTY_SNAPSHOT,
      source,
      ts: at,
      temp: 25,
      rh: 65,
      metric_refs: {
        temp: { id: "t", captured_at: at, source },
        rh: { id: "r", captured_at: at, source },
      },
    } as CardSnapshot);

  it.each(["esp32_esphome", "ha_forwarded", "webhook_generic", "sensor", "realtime"])(
    "grades a fresh %s pair",
    (source) => {
      const shown = pairFrom(source);
      expect(shown.value).toBeCloseTo(1.11, 2);
      expect(shown.stale).toBe(false);
    },
  );

  it("reads a 30-minute-old ESPHome pair as stale on the live window", () => {
    expect(pairFrom("esp32_esphome", OLD_AT).stale).toBe(true);
  });

  it("still withholds an unrecognized vendor source", () => {
    expect(pairFrom("acme_cloud").value).toBeNull();
  });

  // Seat C P2-1: a partial Quick Log merge over a diary snapshot with no
  // metric_refs advanced snapshot.ts for the inherited temperature and RH.
  const diaryBase = (withRef: boolean) =>
    ({
      ...EMPTY_SNAPSHOT,
      source: "manual",
      ts: TWO_DAYS_AGO,
      temp: 25,
      rh: 65,
      tent_id: "tent-a",
      ...(withRef ? { diary_evidence_ref: { id: "diary-1", entry_at: TWO_DAYS_AGO } } : {}),
    }) as CardSnapshot;

  function mergeQuickLog(base: CardSnapshot, metrics: Record<string, number>) {
    const reading = {
      ts: FRESH_AT,
      capturedAt: FRESH_AT,
      tentId: "tent-a",
      temp: 0,
      rh: 0,
      vpd: null,
      co2: 0,
      soil: 0,
      ...metrics,
      source: "manual",
      status: "ok",
      observedMetrics: Object.keys(metrics),
    } as unknown as SensorReading;
    return LatestSnapshotQuickLogMerge.merge(base!, [reading], ["tent-a"], NOW_MS) as CardSnapshot;
  }

  it("keeps a two-day-old diary pair stale after a CO2-only Quick Log", () => {
    const merged = mergeQuickLog(diaryBase(true), { co2: 800 });
    expect(merged!.manual_metric_refs?.co2).toBeDefined();
    // Its own two-day-old time, not the CO2's: stale. (The in-target tone on
    // a stale value is the separate stale-reads-green follow-up.)
    expect(card(merged).stale).toBe(true);
  });

  it("calculates nothing from a Quick Log temperature and an inherited diary RH", () => {
    const merged = mergeQuickLog(diaryBase(true), { temp: 26 });
    expect(merged!.manual_metric_refs?.temp).toBeDefined();
    expect(card(merged).value).toBeNull();
  });

  it("calculates nothing when the inherited pair's own time is unknown after a merge", () => {
    expect(card(mergeQuickLog(diaryBase(false), { co2: 800 })).value).toBeNull();
  });
});
