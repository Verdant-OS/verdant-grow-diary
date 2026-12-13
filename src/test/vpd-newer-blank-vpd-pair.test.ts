/**
 * VER-535: a manual temperature and RH reading with VPD left blank, newer than
 * a stored VPD, shows the VPD calculated from that reading on every surface:
 * the Stage VPD card, the alert snapshot, the Latest Environment panel and the
 * /tents VPD. The older stored VPD is not shown beside it.
 */
import { describe, expect, it } from "vitest";
import { snapshotFromReadings, type SensorSnapshot } from "@/lib/sensorSnapshot";
import { LatestSnapshotQuickLogMerge } from "@/lib/latestSnapshotQuickLogMerge";
import { calculateVpdKpa } from "@/lib/greenhouseClimateRules";
import {
  CALCULATED_VPD_ORIGIN,
  hasCalculatedVpd,
  withCaptureDerivedVpd,
} from "@/lib/alertSnapshotDerivedVpdRules";
import {
  DASHBOARD_LATEST_ENV_VPD_LABEL,
  dashboardLatestEnvironmentVpd,
  dashboardStageCardVpd,
} from "@/lib/dashboardStageVpdCardRules";
import { storedVpdSupersededByPair } from "@/lib/snapshotVpdPrecedenceRules";
import { tentsListCalculatedVpd, tentsListCanonicalVpd } from "@/lib/tentsListVpdRules";
import {
  buildTentSnapshotView,
  type BuildTentSnapshotInput,
} from "@/lib/dashboardEnvironmentSnapshotViewModel";
import { buildTonightTentMetrics } from "@/lib/tonightTentHomeViewModel";
import type { SensorReading } from "@/mock";

const NOW = Date.parse("2026-12-03T18:00:00.000Z");
const OLDER = "2026-12-03T10:00:00.000Z";
const NEWER = "2026-12-03T17:55:00.000Z";
const TENT = "tent-ver-535";
const PAIR = { temp: 20, rh: 75 };
const EXPECTED_KPA = calculateVpdKpa({ tempC: PAIR.temp, rhPercent: PAIR.rh }) as number;
const STORED_KPA = 1.3;

function sensorRows(at: string): BuildTentSnapshotInput[] {
  return [
    ["r-temp", "temperature_c", 26],
    ["r-rh", "humidity_pct", 60],
    ["r-vpd", "vpd_kpa", STORED_KPA],
  ].map(([id, metric, value]) => ({
    id: id as string,
    metric: metric as string,
    value: value as number,
    ts: at,
    captured_at: at,
    tent_id: TENT,
    source: "live",
    device_id: "dev-1",
    quality: "ok",
  }));
}

function blankVpdManual(at: string): SensorReading[] {
  return [
    {
      source: "manual",
      tentId: TENT,
      ts: at,
      capturedAt: at,
      observedMetrics: ["temp", "rh"],
      temp: PAIR.temp,
      rh: PAIR.rh,
    } as unknown as SensorReading,
  ];
}

/** The Dashboard's snapshot: the stored cohort, then the Quick Log merge. */
function mergedSnapshot(manualAt: string): SensorSnapshot {
  const rows = sensorRows(OLDER);
  const base = snapshotFromReadings(rows as never) as SensorSnapshot;
  return LatestSnapshotQuickLogMerge.merge(base, blankVpdManual(manualAt), [TENT], NOW);
}

describe("VER-535: a newer blank-VPD pair beats an older stored VPD", () => {
  it("the merge keeps the older stored VPD beside the newer pair (the input shape)", () => {
    const merged = mergedSnapshot(NEWER);
    expect(merged.vpd).toBe(STORED_KPA);
    expect(merged.temp).toBe(PAIR.temp);
    expect(merged.metric_refs?.vpd?.captured_at).toBe(OLDER);
  });

  it("the shared rule: a stored VPD is superseded only by a strictly newer pair", () => {
    expect(storedVpdSupersededByPair(mergedSnapshot(NEWER))).toBe(true);
    const sameCapture = snapshotFromReadings(sensorRows(OLDER) as never) as SensorSnapshot;
    expect(storedVpdSupersededByPair(sameCapture)).toBe(false);
  });

  it("alerts grade the calculated VPD and drop the older VPD row link", () => {
    const graded = withCaptureDerivedVpd(mergedSnapshot(NEWER));
    expect(graded?.vpd).toBe(EXPECTED_KPA);
    expect(graded?.vpd_origin).toBe(CALCULATED_VPD_ORIGIN);
    expect(graded?.metric_refs?.vpd).toBeUndefined();
  });

  it("alerts keep the stored VPD when it is the pair's own capture", () => {
    const snapshot = snapshotFromReadings(sensorRows(OLDER) as never) as SensorSnapshot;
    const graded = withCaptureDerivedVpd(snapshot);
    expect(graded?.vpd).toBe(STORED_KPA);
    expect(hasCalculatedVpd(graded)).toBe(false);
  });

  it("alerts never grade the older stored VPD when the newer pair cannot be calculated", () => {
    const merged = { ...mergedSnapshot(NEWER), rh: 101 };
    expect(withCaptureDerivedVpd(merged)?.vpd).toBeNull();
  });

  it("the Stage VPD card shows the calculated VPD as current, not the stored VPD as stale", () => {
    const merged = mergedSnapshot(NEWER);
    expect(dashboardStageCardVpd(merged, withCaptureDerivedVpd(merged), NOW)).toEqual({
      value: EXPECTED_KPA,
      stale: false,
    });
  });

  it("the Latest Environment panel shows the calculated VPD, labelled as calculated", () => {
    expect(dashboardLatestEnvironmentVpd(mergedSnapshot(NEWER), NOW)).toEqual({
      label: DASHBOARD_LATEST_ENV_VPD_LABEL.calculated,
      kpa: EXPECTED_KPA,
    });
    const sameCapture = snapshotFromReadings(sensorRows(OLDER) as never) as SensorSnapshot;
    expect(dashboardLatestEnvironmentVpd(sameCapture, NOW)).toEqual({
      label: DASHBOARD_LATEST_ENV_VPD_LABEL.stored,
      kpa: STORED_KPA,
    });
  });

  it("/tents shows one calculated VPD and no stored chip beside it", () => {
    const rows = sensorRows(OLDER);
    const canonicalVpd = tentsListCanonicalVpd(
      rows,
      TENT,
      NOW,
      { status: "ok", snapshot: mergedSnapshot(NEWER) },
      "success",
    );
    const view = buildTentSnapshotView(rows, "veg", NOW, { canonicalVpd });
    const vpd = view.metrics.find((metric) => metric.key === "vpd");
    expect(vpd?.display).toBe(EXPECTED_KPA.toFixed(2));
    expect(vpd?.origin).toBe("calculated");
    expect(tentsListCalculatedVpd(view, rows, "veg")).toBeNull();
  });

  it("alerts and the tile never get a calculated VPD from a stuck newer pair (Copilot on #3188)", () => {
    const rows = sensorRows(OLDER);
    const base = snapshotFromReadings(rows as never) as SensorSnapshot;
    const stuck = [{ ...blankVpdManual(NEWER)[0], temp: 25, rh: 100 } as unknown as SensorReading];
    const merged = LatestSnapshotQuickLogMerge.merge(base, stuck, [TENT], NOW);
    const graded = withCaptureDerivedVpd(merged);
    expect(graded?.vpd).toBeNull();
    expect(hasCalculatedVpd(graded)).toBe(false);
    expect(dashboardLatestEnvironmentVpd(merged, NOW).kpa).toBeNull();
    expect(dashboardStageCardVpd(merged, graded, NOW)).toMatchObject({
      value: null,
      invalid: true,
      invalidReason: "inputs",
    });
  });

  it("alerts never calculate VPD from a same-instant pair of two sources (Copilot on #3188)", () => {
    const mixed = {
      ...(snapshotFromReadings(sensorRows(OLDER) as never) as SensorSnapshot),
      vpd: null,
      metric_refs: {
        temp: { id: "r-temp", captured_at: OLDER, source: "live" },
        rh: { id: "r-rh", captured_at: OLDER, source: "csv" },
      },
    } as SensorSnapshot;
    expect(withCaptureDerivedVpd(mixed)?.vpd).toBeNull();
  });

  it("a rejected manual climate row at the new pair's capture blocks Tonight's VPD (Copilot on #3188)", () => {
    const diaryBase = {
      ...(snapshotFromReadings(sensorRows(OLDER) as never) as SensorSnapshot),
      metric_refs: undefined,
      source: "diary",
      diary_evidence_ref: { id: "diary-old", entry_at: OLDER },
    } as unknown as SensorSnapshot;
    const merged = {
      ...LatestSnapshotQuickLogMerge.merge(diaryBase, blankVpdManual(NEWER), [TENT], NOW),
      rejected_quality_rows: [
        {
          metric: "humidity_pct",
          value: PAIR.rh,
          captured_at: NEWER,
          source: "manual",
          device_id: null,
          quality: "invalid",
        },
      ],
    } as SensorSnapshot;
    const vpd = buildTonightTentMetrics({
      rows: [],
      rowsRead: { status: "success" },
      snapshot: { status: "ok", snapshot: merged },
      now: new Date(NOW),
    }).find((metric) => metric.key === "vpd");
    expect(vpd?.value).not.toBe(EXPECTED_KPA);
  });

  it("the tile names the age of a calculated VPD from an older pair (Copilot on #3188)", () => {
    const pairRows = sensorRows("2026-12-01T18:00:00.000Z").filter(
      (row) => row.metric !== "vpd_kpa",
    );
    const base = snapshotFromReadings(pairRows as never) as SensorSnapshot;
    const co2Only = [
      {
        source: "manual",
        tentId: TENT,
        ts: NEWER,
        capturedAt: NEWER,
        observedMetrics: ["co2"],
        co2: 900,
      } as unknown as SensorReading,
    ];
    const merged = LatestSnapshotQuickLogMerge.merge(base, co2Only, [TENT], NOW);
    const tile = dashboardLatestEnvironmentVpd(merged, NOW);
    expect(tile.kpa).toBe(calculateVpdKpa({ tempC: 26, rhPercent: 60 }));
    expect(tile.label).toBe(
      `${DASHBOARD_LATEST_ENV_VPD_LABEL.calculated} · ${DASHBOARD_LATEST_ENV_VPD_LABEL.stale} · 2d ago`,
    );
  });

  it("the tile shows no calculated VPD for an imported CSV or future-dated pair (Copilot on #3188)", () => {
    const pairOnly = (at: string, source: string) =>
      snapshotFromReadings(
        sensorRows(at)
          .filter((row) => row.metric !== "vpd_kpa")
          .map((row) => ({ ...row, source })) as never,
      ) as SensorSnapshot;
    expect(dashboardLatestEnvironmentVpd(pairOnly(NEWER, "csv"), NOW).kpa).toBeNull();
    expect(
      dashboardLatestEnvironmentVpd(pairOnly("2026-12-03T18:30:00.000Z", "live"), NOW).kpa,
    ).toBeNull();
    expect(dashboardLatestEnvironmentVpd(pairOnly(NEWER, "live"), NOW).kpa).toBe(
      calculateVpdKpa({ tempC: 26, rhPercent: 60 }),
    );
  });
});
