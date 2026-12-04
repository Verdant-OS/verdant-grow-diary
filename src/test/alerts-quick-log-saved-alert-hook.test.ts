/**
 * Seat C on #3144 at bed53c90 (P2-1, P2-2): a Quick Log reading, through the
 * Alerts snapshot chain, into the alert writer's `saveAlert` call. The saved
 * row links the Quick Log row in `originating_timeline_events` and its reason
 * names the Quick Log manual reading.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  mergeAlertsSnapshotWithQuickLogManuals,
  QUICK_LOG_ALERT_SOURCE_NOTE,
  withQuickLogReadFlags,
} from "@/lib/alertsSnapshotQuickLogRules";
import { buildSensorSnapshotReadState } from "@/lib/sensorSnapshotReadStateRules";
import { sensorReadingFromQuickLogEnvironmentRow } from "@/lib/sensorsQuickLogManualSeriesRules";
import { EMPTY_SNAPSHOT } from "@/lib/sensorSnapshot";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import { evaluateSensorQuality } from "@/lib/sensorQuality";
import type { TargetComparisonResult } from "@/lib/environmentTargetComparison";

const saveAlertMock = vi.fn();
const listAlertsMock = vi.fn();
const logAlertEventMock = vi.fn();

vi.mock("@/lib/alerts", () => ({
  saveAlert: (...args: unknown[]) => saveAlertMock(...args),
  listAlerts: (...args: unknown[]) => listAlertsMock(...args),
  logAlertEvent: (...args: unknown[]) => logAlertEventMock(...args),
}));

import { usePersistEnvironmentAlerts } from "@/hooks/usePersistEnvironmentAlerts";

const TENT = "11111111-1111-4111-8111-111111111111";
const ENV_EVENT_ID = "33333333-3333-4333-8333-333333333333";
const FRESH_AT = new Date(Date.now() - 2 * 60_000).toISOString();

const hotTargets: TargetComparisonResult = {
  status: "out_of_range",
  headline: "temp high",
  reasons: [],
  metrics: [{ metric: "temp", label: "Temperature", value: 35, min: 19, max: 28, state: "high" }],
};

beforeEach(() => {
  saveAlertMock.mockReset();
  saveAlertMock.mockResolvedValue({ id: "alert-ql-1" });
  listAlertsMock.mockReset();
  listAlertsMock.mockResolvedValue([]);
  logAlertEventMock.mockReset();
  logAlertEventMock.mockResolvedValue(undefined);
});

describe("usePersistEnvironmentAlerts with a Quick Log reading (Seat C on #3144)", () => {
  it("saves the alert linked to the Quick Log row, with Quick Log wording", async () => {
    const reading = sensorReadingFromQuickLogEnvironmentRow(
      {
        id: ENV_EVENT_ID,
        plant_id: null,
        tent_id: TENT,
        occurred_at: FRESH_AT,
        event_type: "environment",
        source: "manual",
        environment: { temperature_c: 35, humidity_pct: 40, vpd_kpa: null },
      },
      new Date(),
    );
    const state = withQuickLogReadFlags(
      mergeAlertsSnapshotWithQuickLogManuals(
        { status: "ok" as const, snapshot: EMPTY_SNAPSHOT },
        reading ? [reading] : [],
        [TENT],
        Date.now(),
        false,
        false,
      ),
      "idle",
    );
    const snapshot = withCaptureDerivedVpd(buildSensorSnapshotReadState(state).confirmedSnapshot);
    renderHook(() =>
      usePersistEnvironmentAlerts({
        growId: "grow-ql-1",
        tentId: snapshot?.tent_id ?? null,
        snapshot,
        quality: evaluateSensorQuality(snapshot),
        targets: hotTargets,
      }),
    );
    await waitFor(() => expect(saveAlertMock).toHaveBeenCalled());
    const arg = saveAlertMock.mock.calls.find((call) => call[0].metric === "temp")?.[0];
    expect(arg).toBeDefined();
    expect(arg.tent_id).toBe(TENT);
    expect(arg.originating_timeline_events).toEqual([
      { id: ENV_EVENT_ID, type: "grow_event", occurred_at: FRESH_AT, source: "manual" },
    ]);
    expect(arg.reason).toContain(QUICK_LOG_ALERT_SOURCE_NOTE);
  });
});
