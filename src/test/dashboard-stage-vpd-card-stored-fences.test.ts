/**
 * Seat A and Seat C on #3135 at cb6b4fe4: the stored-VPD path of the Stage
 * card.
 * - Freshness keys off the stored VPD's own capture time, not the snapshot's
 *   newest time: a temperature-only Quick Log over a two-day-old stored VPD
 *   leaves that VPD stale (mutant M8: back to `snapshotStale`).
 * - A stored VPD whose own capture carries a rejected climate row shows no
 *   value (the rejected-sibling fence from ca804d0b; mutants S1-S5).
 * - Source families pair `mqtt` with `ecowitt` as one live capture (P3).
 */
import { describe, expect, it } from "vitest";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import { dashboardStageCardVpd } from "@/lib/dashboardStageVpdCardRules";
import { LatestSnapshotQuickLogMerge } from "@/lib/latestSnapshotQuickLogMerge";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import type { SensorReading } from "@/mock";

const NOW_MS = Date.parse("2026-12-02T03:00:00.000Z");
const FRESH_AT = new Date(NOW_MS - 2 * 60_000).toISOString();
const TWO_DAYS_AGO = new Date(NOW_MS - 2 * 24 * 60 * 60_000).toISOString();

type CardSnapshot = Parameters<typeof dashboardStageCardVpd>[0];

function card(snapshot: CardSnapshot) {
  return dashboardStageCardVpd(snapshot, withCaptureDerivedVpd(snapshot as SensorSnapshot), NOW_MS);
}

function storedLive(at: string, extra: object = {}) {
  return {
    ...EMPTY_SNAPSHOT,
    source: "live",
    ts: at,
    temp: 25,
    rh: 65,
    vpd: 1.1,
    tent_id: "tent-a",
    metric_refs: {
      temp: { id: "t", captured_at: at, source: "live" },
      rh: { id: "r", captured_at: at, source: "live" },
      vpd: { id: "v", captured_at: at, source: "live" },
    },
    metric_device_ids: { temp: "dev-a", rh: "dev-a", vpd: "dev-a" },
    ...extra,
  } as CardSnapshot;
}

describe("Stage card stored VPD freshness (Seat A on #3135, kills M8)", () => {
  it("keeps a two-day-old stored VPD stale after a temperature-only Quick Log", () => {
    const reading = {
      ts: FRESH_AT,
      capturedAt: FRESH_AT,
      tentId: "tent-a",
      temp: 26,
      rh: 0,
      vpd: null,
      co2: 0,
      soil: 0,
      source: "manual",
      status: "ok",
      observedMetrics: ["temp"],
    } as unknown as SensorReading;
    const merged = LatestSnapshotQuickLogMerge.merge(
      storedLive(TWO_DAYS_AGO)!,
      [reading],
      ["tent-a"],
      NOW_MS,
    ) as CardSnapshot;
    expect(merged!.ts).toBe(FRESH_AT);
    expect(merged!.vpd).toBe(1.1);
    expect(card(merged)).toEqual({ value: 1.1, stale: true });
  });

  it("keeps a fresh stored VPD fresh", () => {
    expect(card(storedLive(FRESH_AT))).toEqual({ value: 1.1, stale: false });
  });
});

describe("Stage card stored VPD rejected-sibling fence (Seat C on #3135, kills S1-S5)", () => {
  const rejectedRow = (metric: string, extra: object = {}) => ({
    metric,
    value: 101,
    captured_at: FRESH_AT,
    source: "live",
    quality: "invalid",
    device_id: "dev-a",
    ...extra,
  });

  it("withholds a stored VPD whose own capture's RH row was rejected", () => {
    expect(
      card(storedLive(FRESH_AT, { rejected_quality_rows: [rejectedRow("humidity_pct")] })),
    ).toEqual({ value: null, stale: false });
  });

  it("withholds it for a rejected row with no capture identity at the same instant", () => {
    const shown = card(
      storedLive(FRESH_AT, {
        rejected_quality_rows: [rejectedRow("humidity_pct", { source: "invalid" })],
      }),
    );
    expect(shown.value).toBeNull();
  });

  it("keeps it when only a CO2 row of the capture was rejected", () => {
    expect(card(storedLive(FRESH_AT, { rejected_quality_rows: [rejectedRow("co2_ppm")] }))).toEqual(
      { value: 1.1, stale: false },
    );
  });

  it("keeps it when another device's RH at that instant was rejected", () => {
    const shown = card(
      storedLive(FRESH_AT, {
        rejected_quality_rows: [rejectedRow("humidity_pct", { device_id: "dev-b" })],
      }),
    );
    expect(shown).toEqual({ value: 1.1, stale: false });
  });

  it("keeps it when the rejected RH row is from another instant", () => {
    const shown = card(
      storedLive(FRESH_AT, {
        rejected_quality_rows: [rejectedRow("humidity_pct", { captured_at: TWO_DAYS_AGO })],
      }),
    );
    expect(shown).toEqual({ value: 1.1, stale: false });
  });
});

describe("Stage card source families (P3)", () => {
  it("pairs an mqtt temperature with an ecowitt RH as one live capture", () => {
    const snapshot = {
      ...EMPTY_SNAPSHOT,
      source: "live",
      ts: FRESH_AT,
      temp: 25,
      rh: 65,
      metric_refs: {
        temp: { id: "t", captured_at: FRESH_AT, source: "mqtt" },
        rh: { id: "r", captured_at: FRESH_AT, source: "ecowitt" },
      },
    } as CardSnapshot;
    expect(card(snapshot).value).toBeCloseTo(1.11, 2);
  });
});
