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
  dashboardStageCardVpd,
} from "@/lib/dashboardStageVpdCardRules";
import { classifyVpdAgainstStage } from "@/lib/vpdStageTargetRules";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";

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
    expect(shown).toEqual({ value: null, stale: false, invalid: true });
    const graded = classifyVpdAgainstStage({
      value: shown.value,
      stage: "veg",
      stale: shown.stale,
    });
    expect(graded.classification).not.toBe("in_target");
    expect(DASHBOARD_STAGE_VPD_INVALID_TEXT).toMatch(/^Invalid reading/);
  });

  // RH at 100% calculates to 0 kPa, which the VPD range rule rejects on its
  // own, so this case cannot single out isHumidityStuckExtreme. The 5°C / 0%
  // test above is the one that fails when the stuck-humidity check is removed.
  it("shows RH at 100% as invalid", () => {
    expect(manualPair(25, 100)).toEqual({ value: null, stale: false, invalid: true });
  });

  it("still shows 2.39 kPa for 84°F and 40% RH", () => {
    const shown = manualPair(((84 - 32) * 5) / 9, 40);
    expect(shown.value?.toFixed(2)).toBe("2.39");
    expect(shown.invalid).toBeUndefined();
  });

  it("shows a present but impossible RH (101%) as invalid, not as missing", () => {
    expect(manualPair(25, 101)).toEqual({ value: null, stale: false, invalid: true });
  });

  it("shows an out-of-range temperature as invalid, not as missing", () => {
    expect(manualPair(70, 50)).toEqual({ value: null, stale: false, invalid: true });
  });

  it("keeps missing apart from invalid: no RH is no VPD, not an invalid reading", () => {
    expect(manualPair(25, null)).toEqual({ value: null, stale: false });
  });
});
