/**
 * Follow-up to #3144 (Cheek, 2026-12-02: "Open the follow-up"). The Dashboard's
 * alert writer saves alerts from a fresh one-capture Quick Log reading under
 * the same rule as the Alerts page (`withQuickLogAlertEligibility`): manual
 * provenance, the usual live window, never from a snapshot that mixes in older
 * sensor values. Both writers judging one reading produce the same rule keys,
 * so the second write finds the first alert open and saves nothing new.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  mergeAlertsSnapshotWithQuickLogManuals,
  withQuickLogAlertEligibility,
} from "@/lib/alertsSnapshotQuickLogRules";
import { LatestSnapshotQuickLogMerge } from "@/lib/latestSnapshotQuickLogMerge";
import { sensorReadingFromQuickLogEnvironmentRow } from "@/lib/sensorsQuickLogManualSeriesRules";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import { buildDefaultThresholdAlerts } from "@/lib/defaultEnvironmentThresholds";
import {
  dedupeAgainstOpen,
  derivedAlertKey,
  selectPersistableAlerts,
  snapshotPersistenceBlockReason,
} from "@/lib/environmentAlertPersistence";
import { evaluateSensorQuality } from "@/lib/sensorQuality";
import type { SensorReading } from "@/mock";

const DASHBOARD = readFileSync(resolve(__dirname, "../pages/Dashboard.tsx"), "utf8");

const TENT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENT = "22222222-2222-4222-8222-222222222222";
const NOW_MS = Date.parse("2026-12-02T02:05:00.000Z");
const FRESH_AT = new Date(NOW_MS - 2 * 60_000).toISOString();
const F84_IN_C = ((84 - 32) * 5) / 9;

function quickLogReading(occurredAt: string, tentId = TENT): SensorReading {
  const reading = sensorReadingFromQuickLogEnvironmentRow(
    {
      id: `env-${tentId}-${occurredAt}`,
      plant_id: null,
      tent_id: tentId,
      occurred_at: occurredAt,
      event_type: "environment",
      source: "manual",
      environment: { temperature_c: F84_IN_C, humidity_pct: 40, vpd_kpa: null },
    },
    new Date(NOW_MS),
  );
  if (!reading) throw new Error("fixture did not project");
  return reading;
}

/** The Dashboard's snapshot read, composed as `Dashboard.tsx` composes it. */
function dashboardSnapshot(base: SensorSnapshot, manuals: SensorReading[], tentIds: string[]) {
  return withQuickLogAlertEligibility(
    LatestSnapshotQuickLogMerge.merge(base, manuals, tentIds, NOW_MS),
    manuals,
    tentIds,
  );
}

function persistableVegAlerts(snapshot: SensorSnapshot) {
  const graded = withCaptureDerivedVpd(snapshot) as SensorSnapshot;
  const alerts = buildDefaultThresholdAlerts({ snapshot: graded, now: NOW_MS, stage: "veg" });
  const quality = evaluateSensorQuality(graded, NOW_MS).quality;
  const ctx = { snapshot: graded, quality, now: NOW_MS };
  return {
    alerts: selectPersistableAlerts(alerts, ctx),
    blocked: snapshotPersistenceBlockReason(ctx),
  };
}

describe("Dashboard alert writer and a fresh Quick Log reading", () => {
  it("wraps the Dashboard's Quick Log merge in the shared eligibility rule", () => {
    expect(DASHBOARD).toMatch(
      /withQuickLogAlertEligibility\(\s*LatestSnapshotQuickLogMerge\.merge\(/,
    );
  });

  it("saves the Veg VPD alert from 84°F / 40% RH on Dashboard load", () => {
    const snapshot = dashboardSnapshot(EMPTY_SNAPSHOT, [quickLogReading(FRESH_AT)], [TENT]);
    expect(snapshot.source).toBe("manual");
    expect(snapshot.alert_persistence_eligible).toBe(true);
    expect(snapshot.tent_id).toBe(TENT);
    const { alerts, blocked } = persistableVegAlerts(snapshot);
    expect(blocked).toBeNull();
    expect(alerts.some((alert) => alert.metric === "vpd")).toBe(true);
  });

  it("saves nothing from a snapshot that mixes in older sensor values", () => {
    const sensorAt = new Date(NOW_MS - 30 * 60_000).toISOString();
    const base = {
      ...EMPTY_SNAPSHOT,
      source: "live",
      ts: sensorAt,
      temp: 24,
      rh: 55,
      co2: 800,
      tent_id: TENT,
    } as SensorSnapshot;
    const snapshot = dashboardSnapshot(base, [quickLogReading(FRESH_AT)], [TENT]);
    expect(snapshot.alert_persistence_eligible).toBe(false);
    const { alerts, blocked } = persistableVegAlerts(snapshot);
    expect(blocked).toBe("provenance_ineligible");
    expect(alerts).toEqual([]);
  });

  it("attributes a full replacement from another tent to the capture's own tent", () => {
    const sensorAt = new Date(NOW_MS - 30 * 60_000).toISOString();
    const base = {
      ...EMPTY_SNAPSHOT,
      source: "live",
      ts: sensorAt,
      temp: 24,
      rh: 55,
      tent_id: TENT,
    } as SensorSnapshot;
    const tents = [TENT, OTHER_TENT];
    const snapshot = dashboardSnapshot(base, [quickLogReading(FRESH_AT, OTHER_TENT)], tents);
    expect(snapshot.alert_persistence_eligible).toBe(true);
    expect(snapshot.tent_id).toBe(OTHER_TENT);
    const alertsPage = mergeAlertsSnapshotWithQuickLogManuals(
      { status: "ok", snapshot: base },
      [quickLogReading(FRESH_AT, OTHER_TENT)],
      tents,
      NOW_MS,
    );
    expect(alertsPage.snapshot.tent_id).toBe(OTHER_TENT);
    expect(alertsPage.snapshot.alert_persistence_eligible).toBe(true);
  });

  it("credits the tent whose reading won when two tents saved at the same instant", () => {
    // Codex on #3144: the tent is the reading the merge took, not every
    // reading that shares the capture time. The merge keeps TENT on the tie.
    const manuals = [quickLogReading(FRESH_AT, TENT), quickLogReading(FRESH_AT, OTHER_TENT)];
    const snapshot = dashboardSnapshot(EMPTY_SNAPSHOT, manuals, [TENT, OTHER_TENT]);
    expect(snapshot.alert_persistence_eligible).toBe(true);
    expect(snapshot.tent_id).toBe(TENT);
  });

  it("never saves from a manual read that is pending, refreshing, paused or failed", () => {
    expect(DASHBOARD).toMatch(
      /quickLogManualsSettled =\s*!quickLogManualsIncomplete && chartQuickLogManualQuery\.fetchStatus !== "paused"/,
    );
    expect(DASHBOARD).toMatch(/quickLogManualsSettled \? quickLogManualReadings : \[\]/);
    // With no settled readings to credit, the same merge stays ineligible.
    const merged = LatestSnapshotQuickLogMerge.merge(
      EMPTY_SNAPSHOT,
      [quickLogReading(FRESH_AT)],
      [TENT],
      NOW_MS,
    );
    const unsettled = withQuickLogAlertEligibility(merged, [], [TENT]);
    expect(unsettled.alert_persistence_eligible).toBe(false);
    expect(persistableVegAlerts(unsettled).alerts).toEqual([]);
  });

  it("saves one alert when both the Dashboard and the Alerts page run", () => {
    const manuals = [quickLogReading(FRESH_AT)];
    const fromDashboard = persistableVegAlerts(dashboardSnapshot(EMPTY_SNAPSHOT, manuals, [TENT]));
    const alertsRead = mergeAlertsSnapshotWithQuickLogManuals(
      { status: "ok", snapshot: EMPTY_SNAPSHOT },
      manuals,
      [TENT],
      NOW_MS,
    );
    const fromAlerts = persistableVegAlerts(alertsRead.snapshot);
    expect(fromDashboard.alerts.length).toBeGreaterThan(0);
    expect(fromAlerts.alerts.map((alert) => derivedAlertKey(alert))).toEqual(
      fromDashboard.alerts.map((alert) => derivedAlertKey(alert)),
    );
    const openAfterFirstWrite = fromDashboard.alerts.map((alert) => ({
      metric: typeof alert.metric === "string" ? alert.metric : null,
      source: "environment_alerts",
      title: alert.title,
    }));
    expect(dedupeAgainstOpen(fromAlerts.alerts, openAfterFirstWrite)).toEqual([]);
  });
});
