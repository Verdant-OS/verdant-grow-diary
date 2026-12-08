/**
 * Seat C on #3144 at a03cf000 (C P2-1): the source pins on
 * `useAlertsLatestSensorSnapshot` let two mutants survive: swapping
 * `manualsPending` and `manualsFailed` (R07), and passing "idle" instead of the
 * Quick Log read's own `fetchStatus` (R08). These drive the hook itself with
 * the Quick Log manuals hook mocked as pending, failed and fetching.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import { sensorReadingFromQuickLogEnvironmentRow } from "@/lib/sensorsQuickLogManualSeriesRules";

const TENT = "11111111-1111-4111-8111-111111111111";
const ENV_EVENT_ID = "33333333-3333-4333-8333-333333333333";

type BaseState = {
  status: "idle" | "loading" | "ok" | "unavailable";
  snapshot: SensorSnapshot;
  isFetching?: boolean;
  isPaused?: boolean;
};
type ManualsState = {
  data: unknown[] | undefined;
  isPending: boolean;
  isError: boolean;
  fetchStatus: "fetching" | "paused" | "idle";
};

let baseState: BaseState;
let manualsState: ManualsState;

vi.mock("@/hooks/useLatestSensorSnapshot", () => ({
  useLatestSensorSnapshot: () => baseState,
}));
vi.mock("@/hooks/useSensorsQuickLogManualReadings", () => ({
  useSensorsQuickLogManualReadings: () => manualsState,
}));

import { useAlertsLatestSensorSnapshot } from "@/hooks/useAlertsLatestSensorSnapshot";

function quickLogReading() {
  const at = new Date(Date.now() - 2 * 60_000).toISOString();
  return sensorReadingFromQuickLogEnvironmentRow(
    {
      id: ENV_EVENT_ID,
      plant_id: null,
      tent_id: TENT,
      occurred_at: at,
      event_type: "environment",
      source: "manual",
      environment: { temperature_c: 35, humidity_pct: 40, vpd_kpa: null },
    },
    new Date(),
  );
}

function run() {
  return renderHook(() => useAlertsLatestSensorSnapshot("grow-1", [TENT])).result.current;
}

beforeEach(() => {
  baseState = { status: "ok", snapshot: { ...EMPTY_SNAPSHOT, source: "unavailable" } };
  manualsState = { data: [], isPending: false, isError: false, fetchStatus: "idle" };
});

describe("useAlertsLatestSensorSnapshot read states (Seat C P2-1, R07 and R08)", () => {
  it("reports loading while the Quick Log read is still pending", () => {
    manualsState = { data: undefined, isPending: true, isError: false, fetchStatus: "fetching" };
    const state = run();
    expect(state.status).toBe("loading");
    expect(state.snapshot).toEqual(EMPTY_SNAPSHOT);
  });

  it("reports unavailable when the Quick Log read failed with nothing cached", () => {
    manualsState = { data: undefined, isPending: false, isError: true, fetchStatus: "idle" };
    expect(run().status).toBe("unavailable");
  });

  it("shows a failed read's cached reading but never makes it alert-eligible", () => {
    const reading = quickLogReading();
    manualsState = {
      data: reading ? [reading] : [],
      isPending: false,
      isError: true,
      fetchStatus: "idle",
    };
    const state = run();
    expect(state.status).toBe("ok");
    expect(state.snapshot.temp).toBe(35);
    expect(state.snapshot.alert_persistence_eligible).not.toBe(true);
  });

  it("makes the same reading alert-eligible when the read succeeded", () => {
    const reading = quickLogReading();
    manualsState = {
      data: reading ? [reading] : [],
      isPending: false,
      isError: false,
      fetchStatus: "idle",
    };
    expect(run().snapshot.alert_persistence_eligible).toBe(true);
  });

  it("keeps the combined read unconfirmed while the Quick Log read refetches", () => {
    manualsState = { data: [], isPending: false, isError: false, fetchStatus: "fetching" };
    expect(run().isFetching).toBe(true);
  });

  it("keeps the combined read paused while the Quick Log read is paused", () => {
    manualsState = { data: [], isPending: false, isError: false, fetchStatus: "paused" };
    expect(run().isPaused).toBe(true);
  });
});
