/**
 * Seat C on #3144 at bed53c90:
 * - P2-1: the Alerts writer and header must read the Quick Log-aware hook,
 *   and the hook must keep its Quick Log read state wiring.
 * - P2-2: an alert saved from a Quick Log reading links that reading's row in
 *   `originating_timeline_events` (as an Environment Check links its diary
 *   row) and says in its reason that it came from a Quick Log manual reading.
 * - P3: the eligible snapshot drops the replaced base's device id.
 *
 * Source pins for the call sites: the rendered Alerts components mock dozens
 * of modules, so these pin which hook each one calls; the Quick Log chain
 * below drives the real rules. The writer hook itself, with `saveAlert`
 * mocked, is in alerts-quick-log-saved-alert-hook.test.ts.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  mergeAlertsSnapshotWithQuickLogManuals,
  QUICK_LOG_ALERT_SOURCE_NOTE,
  quickLogAlertEvidenceRefs,
  withQuickLogAlertSourceNote,
  withQuickLogReadFlags,
} from "@/lib/alertsSnapshotQuickLogRules";
import { buildSensorSnapshotReadState } from "@/lib/sensorSnapshotReadStateRules";
import {
  sensorReadingFromQuickLogDiaryManual,
  sensorReadingFromQuickLogEnvironmentRow,
} from "@/lib/sensorsQuickLogManualSeriesRules";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import { buildEnvironmentAlerts } from "@/lib/environmentAlerts";
import { selectPersistableAlerts } from "@/lib/environmentAlertPersistence";
import { evaluateSensorQuality } from "@/lib/sensorQuality";
import type { TargetComparisonResult } from "@/lib/environmentTargetComparison";

const read = (path: string) => readFileSync(resolve(__dirname, path), "utf8");

const TENT = "11111111-1111-4111-8111-111111111111";
const ENV_EVENT_ID = "33333333-3333-4333-8333-333333333333";
const NOW_MS = Date.parse("2026-12-02T03:20:00.000Z");
const FRESH_AT = new Date(NOW_MS - 2 * 60_000).toISOString();

const hotTargets: TargetComparisonResult = {
  status: "out_of_range",
  headline: "temp high",
  reasons: [],
  metrics: [{ metric: "temp", label: "Temperature", value: 35, min: 19, max: 28, state: "high" }],
};

function quickLogRow(id: string | null = ENV_EVENT_ID) {
  return {
    id,
    plant_id: null,
    tent_id: TENT,
    occurred_at: FRESH_AT,
    event_type: "environment",
    source: "manual",
    environment: { temperature_c: 35, humidity_pct: 40, vpd_kpa: null },
  } as Parameters<typeof sensorReadingFromQuickLogEnvironmentRow>[0];
}

/** The Alerts snapshot the writer grades, as `AlertsAutoPersistForGrow` builds it. */
function writerSnapshot(manuals: unknown[], base: SensorSnapshot = EMPTY_SNAPSHOT) {
  const state = withQuickLogReadFlags(
    mergeAlertsSnapshotWithQuickLogManuals(
      { status: "ok" as const, snapshot: base },
      manuals as never,
      [TENT],
      NOW_MS,
      false,
      false,
    ),
    "idle",
  );
  return withCaptureDerivedVpd(buildSensorSnapshotReadState(state).confirmedSnapshot);
}

describe("Alerts call sites read the Quick Log-aware snapshot (Seat C P2-1)", () => {
  it.each([
    ["../components/AlertsAutoPersistForGrow.tsx", "safeGrowId"],
    ["../components/AlertsContextHeaderForGrow.tsx", "growId"],
  ])("%s calls useAlertsLatestSensorSnapshot, never the sensor-only hook", (path, grow) => {
    const source = read(path);
    expect(source).toMatch(
      new RegExp(`const sensorState = useAlertsLatestSensorSnapshot\\(${grow}, tentIds\\);`),
    );
    expect(source).not.toMatch(/\buseLatestSensorSnapshot\(/);
    expect(source).not.toMatch(/from "@\/hooks\/useLatestSensorSnapshot"/);
  });

  it("keeps the hook's Quick Log read state wiring", () => {
    const hook = read("../hooks/useAlertsLatestSensorSnapshot.ts");
    expect(hook).toMatch(/const manualsPending = Boolean\(manuals\.isPending\);/);
    expect(hook).toMatch(/const manualsFailed = Boolean\(manuals\.isError\);/);
    expect(hook).toMatch(/const manualsFetchStatus = manuals\.fetchStatus;/);
    const deps = hook.match(/\[\s*status,\s*snapshot,[\s\S]*?\],\s*\);\s*\}\s*$/)?.[0] ?? "";
    for (const dep of [
      "manuals.data",
      "scope",
      "manualsPending",
      "manualsFailed",
      "manualsFetchStatus",
    ]) {
      expect(deps).toContain(dep);
    }
  });
});

describe("A Quick Log reading through to the alert the writer saves (Seat C P2-1, P2-2)", () => {
  it("saves a persistable alert linked to the Quick Log row, with Quick Log wording", () => {
    const reading = sensorReadingFromQuickLogEnvironmentRow(quickLogRow(), new Date(NOW_MS));
    const snapshot = writerSnapshot([reading]);
    expect(snapshot).toMatchObject({
      source: "manual",
      alert_persistence_eligible: true,
      tent_id: TENT,
      device_id: null,
      quick_log_evidence_ref: { id: ENV_EVENT_ID, type: "grow_event", occurred_at: FRESH_AT },
    });
    const quality = evaluateSensorQuality(snapshot, NOW_MS);
    const alerts = withQuickLogAlertSourceNote(
      buildEnvironmentAlerts({ snapshot, quality, targets: hotTargets, now: NOW_MS }),
      snapshot,
    );
    const saved = selectPersistableAlerts(alerts, {
      snapshot,
      quality: quality.quality,
      isDemoData: false,
      now: NOW_MS,
    });
    const hot = saved.find((a) => a.metric === "temp");
    expect(hot).toBeDefined();
    expect(hot!.reason.endsWith(QUICK_LOG_ALERT_SOURCE_NOTE)).toBe(true);
    expect(quickLogAlertEvidenceRefs(snapshot)).toEqual([
      { id: ENV_EVENT_ID, type: "grow_event", occurred_at: FRESH_AT, source: "manual" },
    ]);
  });

  it("links a diary-backed Quick Log reading as a diary entry, as an Environment Check does", () => {
    const reading = sensorReadingFromQuickLogDiaryManual(
      {
        id: "diary-ql-1",
        tent_id: TENT,
        entry_at: FRESH_AT,
        details: { manual_sensor_snapshot: { source: "manual", temp_f: 95, humidity_percent: 40 } },
      } as never,
      TENT,
      new Date(NOW_MS),
    );
    const snapshot = writerSnapshot([reading]);
    expect(quickLogAlertEvidenceRefs(snapshot)).toEqual([
      { id: "diary-ql-1", type: "diary_entry", occurred_at: FRESH_AT, source: "manual" },
    ]);
  });

  it("never backs a saved alert with a Quick Log reading that has no row id", () => {
    const reading = sensorReadingFromQuickLogEnvironmentRow(quickLogRow(null), new Date(NOW_MS));
    const snapshot = writerSnapshot([reading]);
    expect(snapshot?.alert_persistence_eligible).not.toBe(true);
    expect(quickLogAlertEvidenceRefs(snapshot)).toEqual([]);
  });

  it("leaves reasons alone when no Quick Log reading backs the snapshot", () => {
    const alerts = [{ reason: "Temperature above target." }];
    expect(withQuickLogAlertSourceNote(alerts, { ...EMPTY_SNAPSHOT, source: "live" })).toEqual(
      alerts,
    );
  });
});

describe("The eligible snapshot drops the replaced base's device (Seat C P3)", () => {
  it("sets device_id null even when the base named a device", () => {
    const base = {
      ...EMPTY_SNAPSHOT,
      source: "live",
      ts: new Date(NOW_MS - 10 * 60_000).toISOString(),
      temp: 24,
      rh: 55,
      device_id: "gateway-1",
    } as SensorSnapshot;
    const reading = sensorReadingFromQuickLogEnvironmentRow(quickLogRow(), new Date(NOW_MS));
    const snapshot = writerSnapshot([reading], base);
    expect(snapshot?.alert_persistence_eligible).toBe(true);
    expect(snapshot?.device_id).toBeNull();
  });
});
