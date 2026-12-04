/**
 * #3196: a simulated row is never the tent page's current reading.
 *
 * Blue Dream's QA pass on prod at ff464222 (2026-12-04): on QA Test, seeded
 * `source = sim` rows were newer than the grower's manual capture, and the tent
 * page showed them as current in Latest readings ("AIR 75.2°F · Simulated")
 * and in the Environment section ("Source: Simulated"). #3171 had already made
 * the plant page and the Dashboard skip those rows. The tent page now applies
 * the same source policy before it picks its current capture, so it falls back
 * to the latest non-simulated reading. The Sensor Snapshot card has its own
 * test (ecowitt-tent-snapshot-v0-simulated-current.test.tsx).
 *
 * Harness copied from tent-detail-vpd-fallback-freshness.test.tsx, which is not
 * edited.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import type { SensorReading } from "@/mock";
import type { SensorReadingLike } from "@/lib/sensorSnapshot";

const OWNED_TENT = {
  id: "tent-1",
  name: "Proof tent",
  stage: "veg",
  light: { on: false, schedule: "", wattage: 0 },
  growId: "grow-1",
};

const state = vi.hoisted(() => ({
  rows: [] as SensorReadingLike[],
  rowsError: false,
  manuals: [] as SensorReading[],
  tent: null as unknown,
  manualArgs: [] as unknown[],
  manualPending: false,
  manualError: false,
  manualRefetch: vi.fn(() => Promise.resolve([])),
  stability: null as unknown,
  snapshot: { status: "idle", snapshot: null } as { status: string; snapshot: unknown },
}));

vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "owner-1" } }) }));
vi.mock("@/hooks/useGrowData", async (original) => ({
  ...(await original<typeof import("@/hooks/useGrowData")>()),
  useGrowTent: () => ({
    data: state.tent,
    isLoading: false,
    isPending: false,
    isError: false,
    fetchStatus: "idle",
  }),
  useGrowPlants: () => ({
    data: [],
    isPending: false,
    isFetching: false,
    isError: false,
    isSuccess: true,
    fetchStatus: "idle",
  }),
}));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadings: () => ({ data: state.rows, isPending: false, isError: state.rowsError }),
}));
vi.mock("@/hooks/useSensorsQuickLogManualReadings", () => ({
  useSensorsQuickLogManualReadings: (tentId: unknown) => {
    state.manualArgs.push(tentId);
    return {
      data: state.manuals,
      isPending: state.manualPending,
      isLoading: state.manualPending,
      isError: state.manualError,
      isSuccess: !state.manualPending && !state.manualError,
      fetchStatus: state.manualPending ? "fetching" : "idle",
      refetch: state.manualRefetch,
    };
  },
}));
vi.mock("@/hooks/useImportedSensorHistory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useImportedSensorHistory")>()),
  useImportedSensorHistory: () => ({ data: [], isPending: false, isError: false }),
}));
vi.mock("@/hooks/useCsvHistoryWindow", () => ({ useCsvHistoryWindow: () => ({}) }));
vi.mock("@/hooks/useTentPlantRosterActivity", () => ({
  useTentPlantRosterActivity: () => ({ byPlantId: {}, isLoading: false, isError: false }),
}));
vi.mock("@/components/VpdStageMissingBadge", () => ({ default: () => null }));
vi.mock("@/components/EcowittTentSnapshotV0Card", () => ({ default: () => null }));
vi.mock("@/components/EnvironmentStabilityCard", () => ({
  default: ({ result }: { result: unknown }) => {
    state.stability = result;
    return null;
  },
}));
vi.mock("@/components/WateringCadenceHistoryStrip", () => ({ default: () => null }));
vi.mock("@/components/DrybackMonitoringStrip", () => ({ default: () => null }));
vi.mock("@/components/TentAiDoctorSessionsPanel", () => ({ default: () => null }));
vi.mock("@/components/StageBadge", () => ({ default: () => null }));
vi.mock("@/components/MetricChip", () => ({
  default: ({ label, value }: { label: string; value: unknown }) => (
    <span data-testid={`metric-chip-${label}`}>{String(value)}</span>
  ),
}));
vi.mock("@/hooks/useLatestSensorSnapshot", () => ({
  useLatestSensorSnapshot: () => state.snapshot,
}));
vi.mock("@/components/SensorChart", () => ({ default: () => null }));
vi.mock("@/components/QuickLogV2Fab", () => ({ default: () => null }));
vi.mock("@/components/CreatePlantDialog", () => ({ default: () => null }));
vi.mock("@/components/AddExistingPlantDialog", () => ({ default: () => null }));
vi.mock("@/components/PlantCardActionsMenu", () => ({ default: () => null }));
vi.mock("@/components/OneTentLoopNextStepCard", () => ({ default: () => null }));
vi.mock("@/components/TentCardActionsMenu", () => ({ default: () => null }));
vi.mock("@/components/PlantPhoto", () => ({ default: () => null }));
vi.mock("@/components/TentManualSnapshotChangeContext", () => ({ default: () => null }));
vi.mock("@/components/TentManualSnapshotHistoryList", () => ({ default: () => null }));
vi.mock("@/components/ManualSnapshotTimelineSection", () => ({ default: () => null }));
vi.mock("@/components/TimelineMemorySection", () => ({ default: () => null }));
vi.mock("@/components/QuickLogGroupedTimelineSection", () => ({ default: () => null }));
vi.mock("@/components/ImportedSensorHistoryPanel", () => ({ default: () => null }));
vi.mock("@/components/TentSensorWebhookSettingsCard", () => ({ default: () => null }));
vi.mock("@/components/TentBridgeTokensCard", () => ({ default: () => null }));
vi.mock("@/components/TentSensorSourceHealthCard", () => ({ default: () => null }));
vi.mock("@/components/FirstPlantMemoryCta", () => ({ default: () => null }));
vi.mock("@/components/TentPlantRosterPanel", () => ({ default: () => null }));
vi.mock("@/components/TentPlantTabs", () => ({ default: () => null }));
vi.mock("@/components/TentPlantActivityPanels", () => ({ default: () => null }));
vi.mock("@/components/StartPhenoHuntButton", () => ({ default: () => null }));
vi.mock("@/components/TentPendingOutcomeNotice", () => ({ default: () => null }));

import TentDetail from "@/pages/TentDetail";
import { convertCelsiusForDisplay } from "@/lib/temperatureUnitPreference";
import { formatSensorSourceLabel } from "@/lib/manualSensorSourceLabel";

const NOW = new Date("2026-12-04T21:09:00.000Z");
const clients: QueryClient[] = [];

function minutesAgo(minutes: number): string {
  return new Date(NOW.getTime() - minutes * 60 * 1000).toISOString();
}

function sensorRow(
  id: string,
  source: string,
  metric: string,
  value: number,
  at: string,
): SensorReadingLike {
  return {
    id,
    tent_id: "tent-1",
    metric,
    value,
    ts: at,
    captured_at: at,
    source,
    quality: "ok",
    raw_payload: null,
  } as never;
}

function quickLogClimate(at: string, temp: number, rh: number): SensorReading {
  return {
    ts: at,
    capturedAt: at,
    tentId: "tent-1",
    temp,
    rh,
    vpd: 0,
    co2: 0,
    soil: 0,
    observedMetrics: ["temp", "rh"],
    source: "manual",
    status: "usable",
  };
}

/** Display text the strip uses for a Celsius value, in the viewer's unit. */
function shownTemp(celsius: number): string {
  return (convertCelsiusForDisplay(celsius) ?? 0).toFixed(1);
}

const SIM_TEMP_C = 30;
const KEPT_TEMP_C = 22;

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/tents/tent-1"]}>
        <Routes>
          <Route path="/tents/:id" element={<TentDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  state.rows = [];
  state.rowsError = false;
  state.manuals = [];
  state.tent = OWNED_TENT;
  state.manualArgs = [];
  state.manualPending = false;
  state.manualError = false;
  state.manualRefetch.mockClear();
  state.stability = null;
  state.snapshot = { status: "idle", snapshot: null };
});

afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  vi.useRealTimers();
});

describe("Tent page current reading skips simulated rows (#3196)", () => {
  it("Latest readings: falls back to the earlier manual capture, not a newer sim row", () => {
    // The QA repro: sim rows at 2:50 PM, the grower's Quick Log capture earlier.
    state.rows = [sensorRow("sim-temp", "sim", "temperature_c", SIM_TEMP_C, minutesAgo(19))];
    state.manuals = [quickLogClimate(minutesAgo(287), KEPT_TEMP_C, 80)];
    mount();

    const air = screen.getByTestId("tent-detail-sensor-strip-air");
    expect(air).toHaveTextContent(shownTemp(KEPT_TEMP_C));
    expect(air).not.toHaveTextContent(shownTemp(SIM_TEMP_C));
    expect(screen.getByTestId("tent-detail-sensor-strip-rh")).toHaveTextContent("80");
    expect(screen.getByTestId("tent-detail-sensor-strip")).not.toHaveTextContent(/simulated/i);
    // The Environment header keeps the fallback's provenance (Copilot on #3200).
    expect(screen.getByTestId("tent-detail-sensor-source")).toHaveTextContent("Manual reading");
    expect(screen.getByTestId("tent-detail-sensor-captured")).toBeVisible();
  });

  it("Environment: the header and truth strip name the older verified capture, never Simulated", () => {
    const csvAt = minutesAgo(240);
    state.rows = [
      sensorRow("sim-temp", "sim", "temperature_c", SIM_TEMP_C, minutesAgo(19)),
      sensorRow("csv-temp", "csv", "temperature_c", KEPT_TEMP_C, csvAt),
      sensorRow("csv-rh", "csv", "humidity_pct", 55, csvAt),
    ];
    mount();

    expect(screen.getByTestId("tent-detail-sensor-source")).toHaveTextContent(
      formatSensorSourceLabel({ source: "csv" }),
    );
    const truth = screen.getByTestId("tent-detail-sensor-snapshot-truth");
    expect(truth).not.toHaveAttribute("data-source", "sim");
    expect(truth).not.toHaveTextContent(/simulated/i);
  });

  it("Environment: a tent with only simulated rows shows no current sensor capture", () => {
    state.rows = [
      sensorRow("sim-temp", "sim", "temperature_c", SIM_TEMP_C, minutesAgo(19)),
      sensorRow("sim-rh", "sim", "humidity_pct", 60, minutesAgo(19)),
    ];
    mount();

    expect(screen.queryByTestId("tent-detail-sensor-source")).toBeNull();
    expect(screen.queryByTestId("tent-detail-sensor-captured")).toBeNull();
    expect(screen.getByTestId("tent-detail-sensor-snapshot-truth")).not.toHaveTextContent(
      /simulated/i,
    );
    expect(screen.getByTestId("tent-detail-sensor-strip")).not.toHaveTextContent(
      shownTemp(SIM_TEMP_C),
    );
  });
});
