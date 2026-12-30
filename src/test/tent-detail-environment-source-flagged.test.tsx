// The Environment section on Grow → Tent never says "Live sensor" for a
// capture whose temperature, RH or VPD the app has flagged (Cheek, 2026-12-25).
// Both places in the section that name the source are checked: the chip in its
// header and the "Source:" badge in the snapshot strip under it.
//
// Harness copied from tent-sensor-strip-read-isolation.test.tsx, which is not
// edited. The snapshot strip and every rule behind the labels are real.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import { clearGrowDataMeta } from "@/hooks/useGrowData";
import type { Plant, SensorReading, Tent } from "@/mock";

const fixture = vi.hoisted(() => ({
  fetchTent: vi.fn(),
  fetchPlants: vi.fn(),
  rows: [] as unknown[],
  typed: [] as SensorReading[],
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "owner-1" } }) }));
vi.mock("@/lib/growRepo", () => ({
  fetchTent: fixture.fetchTent,
  fetchPlants: fixture.fetchPlants,
}));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadings: () => ({
    data: fixture.rows,
    isPending: false,
    isError: false,
    fetchStatus: "idle",
  }),
}));
// Quick Log's hand-typed readings: a separate read from the sensor's.
vi.mock("@/hooks/useSensorsQuickLogManualReadings", () => ({
  useSensorsQuickLogManualReadings: () => ({
    data: fixture.typed,
    isPending: false,
    isError: false,
    fetchStatus: "idle",
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/useImportedSensorHistory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useImportedSensorHistory")>()),
  useImportedSensorHistory: () => ({ data: [], isPending: false, isError: false }),
}));
vi.mock("@/hooks/useCsvHistoryWindow", () => ({ useCsvHistoryWindow: () => ({}) }));
vi.mock("@/hooks/useTentPlantRosterActivity", () => ({
  useTentPlantRosterActivity: () => ({ byPlantId: {}, isLoading: false, isError: false }),
}));
vi.mock("@/components/QuickLogGroupedTimelineSection", () => ({ default: () => null }));
vi.mock("@/components/QuickLogV2Sheet", () => ({ default: () => null }));
vi.mock("@/components/OneTentLoopNextStepCard", () => ({ default: () => null }));
vi.mock("@/components/VpdStageMissingBadge", () => ({ default: () => null }));
vi.mock("@/components/EcowittTentSnapshotV0Card", () => ({ default: () => null }));
vi.mock("@/components/EnvironmentStabilityCard", () => ({ default: () => null }));
vi.mock("@/components/WateringCadenceHistoryStrip", () => ({ default: () => null }));
vi.mock("@/components/DrybackMonitoringStrip", () => ({ default: () => null }));
vi.mock("@/components/TentAiDoctorSessionsPanel", () => ({ default: () => null }));
vi.mock("@/components/StageBadge", () => ({ default: () => null }));
vi.mock("@/components/MetricChip", () => ({ default: () => null }));
vi.mock("@/components/SensorChart", () => ({ default: () => null }));
vi.mock("@/components/QuickLogV2Fab", () => ({ default: () => null }));
vi.mock("@/components/CreatePlantDialog", () => ({ default: () => null }));
vi.mock("@/components/AddExistingPlantDialog", () => ({ default: () => null }));
vi.mock("@/components/PlantCardActionsMenu", () => ({ default: () => null }));
vi.mock("@/components/TentCardActionsMenu", () => ({ default: () => null }));
vi.mock("@/components/PlantPhoto", () => ({ default: () => null }));
vi.mock("@/components/TentManualSnapshotChangeContext", () => ({ default: () => null }));
vi.mock("@/components/TentManualSnapshotHistoryList", () => ({ default: () => null }));
vi.mock("@/components/ManualSnapshotTimelineSection", () => ({ default: () => null }));
vi.mock("@/components/TimelineMemorySection", () => ({ default: () => null }));
vi.mock("@/components/ImportedSensorHistoryPanel", () => ({ default: () => null }));
vi.mock("@/components/TentSensorWebhookSettingsCard", () => ({ default: () => null }));
vi.mock("@/components/TentBridgeTokensCard", () => ({ default: () => null }));
vi.mock("@/components/TentSensorSourceHealthCard", () => ({ default: () => null }));
vi.mock("@/components/FirstPlantMemoryCta", () => ({ default: () => null }));
vi.mock("@/components/DiaryEntryRemoveButton", () => ({ default: () => null }));
vi.mock("@/components/StartPhenoHuntButton", () => ({ default: () => null }));
vi.mock("@/components/TentPendingOutcomeNotice", () => ({ default: () => null }));

import TentDetail from "@/pages/TentDetail";
import { writeTentPlantTabsSelectedPlantId } from "@/lib/tentPlantTabsPreferences";

const NOW = new Date("2026-12-25T15:00:00.000Z");
const TENT: Tent = {
  id: "tent-1",
  name: "Veg Alpha",
  brand: "",
  size: "2x4",
  stage: "veg",
  light: { on: false, schedule: "", wattage: 0 },
  alertCount: 0,
  growId: "grow-1",
};
const PLANTS: Plant[] = [
  {
    id: "plant-1",
    name: "Plant 01",
    strain: "",
    tentId: TENT.id,
    growId: TENT.growId,
    stage: "veg",
    startedAt: "2026-09-01",
    health: "healthy",
    photo: "",
    lastNote: "",
  },
];

/** One stored capture; `minutes` before now, negative for the future. */
function capture(minutes: number, source: string, metrics: Record<string, number>, quality = "ok") {
  const at = new Date(NOW.getTime() - minutes * 60_000).toISOString();
  return Object.entries(metrics).map(([metric, value]) => ({
    id: `${metric}-${at}`,
    tent_id: TENT.id,
    metric,
    value,
    ts: at,
    captured_at: at,
    created_at: at,
    source,
    quality,
    device_id: null,
    raw_payload: null,
  }));
}

/** One hand-typed Quick Log climate reading, two minutes old. */
function typed(observedMetrics: SensorReading["observedMetrics"]): SensorReading {
  const at = new Date(NOW.getTime() - 2 * 60_000).toISOString();
  return {
    ts: at,
    capturedAt: at,
    tentId: TENT.id,
    temp: 22,
    rh: 55,
    vpd: 0,
    co2: 0,
    soil: 0,
    observedMetrics,
    source: "manual",
    status: "usable",
  };
}

const clients: QueryClient[] = [];
async function openTent() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/tents/${TENT.id}`]}>
        <Routes>
          <Route path="/tents/:id" element={<TentDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findAllByTestId("tent-detail-plants-glance-item");
}

const chip = () => screen.getByTestId("tent-detail-sensor-source");
const badges = () => screen.getByTestId("tent-detail-sensor-snapshot-truth-badges");
const environment = () =>
  screen.getByRole("heading", { name: "Environment" }).closest<HTMLElement>(".glass")!;

/** Both labels in the section say `label`, and the section never says Live. */
function expectFlagged(label: string) {
  expect(chip().textContent).toBe(label);
  expect(badges()).toHaveTextContent(`Source: ${label}`);
  expect(environment()).not.toHaveTextContent(/live/i);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  clearGrowDataMeta();
  writeTentPlantTabsSelectedPlantId(TENT.id, null);
  fixture.fetchTent.mockReset().mockResolvedValue(TENT);
  fixture.fetchPlants.mockReset().mockResolvedValue(PLANTS);
  fixture.rows = [];
  fixture.typed = [];
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  clearGrowDataMeta();
  vi.useRealTimers();
});

describe("Tent Environment section source label", () => {
  it("clean live reading: still says Live sensor in both places", async () => {
    fixture.rows = capture(4, "live", { temperature_c: 24, humidity_pct: 61, vpd_kpa: 1.1 });
    await openTent();
    expect(chip().textContent).toBe("Live sensor");
    expect(badges()).toHaveTextContent("Source: Live sensor");
  });

  it.each([
    ["invalid", "Sensor · Invalid"],
    ["stale", "Sensor · Stale"],
    ["degraded", "Sensor · Unverified"],
  ])("temperature flagged %s: says %s, and keeps the value and age", async (quality, label) => {
    fixture.rows = [
      ...capture(4, "live", { temperature_c: 24 }, quality),
      ...capture(4, "live", { humidity_pct: 61 }),
    ];
    await openTent();
    expectFlagged(label);
    expect(screen.getByTestId("tent-detail-sensor-captured")).toHaveTextContent("4 minutes ago");
    expect(screen.getByTestId("tent-detail-sensor-strip-air")).toHaveTextContent(/75\.2|24\.0/);
  });

  it("RH flagged invalid: says Sensor · Invalid", async () => {
    fixture.rows = [
      ...capture(4, "live", { temperature_c: 24 }),
      ...capture(4, "live", { humidity_pct: 61 }, "invalid"),
    ];
    await openTent();
    expectFlagged("Sensor · Invalid");
    expect(screen.getByTestId("tent-detail-sensor-strip-rh")).toHaveTextContent("61");
  });

  it("VPD flagged invalid beside clean temperature and RH: names the VPD", async () => {
    fixture.rows = [
      ...capture(4, "live", { temperature_c: 24, humidity_pct: 61 }),
      ...capture(4, "live", { vpd_kpa: 1.1 }, "invalid"),
    ];
    await openTent();
    expectFlagged("Sensor · VPD invalid");
  });

  it("impossible temperature: says Sensor · Invalid beside the existing warning", async () => {
    fixture.rows = capture(4, "live", { temperature_c: 90, humidity_pct: 61 });
    await openTent();
    expectFlagged("Sensor · Invalid");
    expect(screen.getByTestId("tent-detail-sensor-snapshot-truth-warnings")).toHaveTextContent(
      "Invalid temp",
    );
  });

  it("future capture time: says Sensor · Invalid time", async () => {
    fixture.rows = capture(-120, "live", { temperature_c: 24, humidity_pct: 61 });
    await openTent();
    expectFlagged("Sensor · Invalid time");
  });

  it("flagged stale and past the age limit: one Stale badge, no Live", async () => {
    fixture.rows = capture(60, "live", { temperature_c: 24, humidity_pct: 61 }, "stale");
    await openTent();
    expect(chip().textContent).toBe("Sensor");
    expect(screen.getByTestId("tent-detail-sensor-stale")).toBeVisible();
    expect(environment()).not.toHaveTextContent(/live/i);
  });

  it("both flagged values replaced by hand-typed ones: says Manual reading", async () => {
    fixture.typed = [typed(["temp", "rh"])];
    fixture.rows = capture(4, "live", { temperature_c: 24, humidity_pct: 61 }, "invalid");
    await openTent();
    expect(chip().textContent).toBe("Manual reading");
    expect(badges()).toHaveTextContent("Source: Manual");
    expect(environment()).not.toHaveTextContent(/live/i);
  });

  it("one flagged value replaced: the section still names the flagged sensor capture", async () => {
    fixture.typed = [typed(["temp"])];
    fixture.rows = [
      ...capture(4, "live", { temperature_c: 24 }, "invalid"),
      ...capture(4, "live", { humidity_pct: 61 }),
    ];
    await openTent();
    expectFlagged("Sensor · Invalid");
  });

  it("missing RH beside a clean temperature: Live sensor, and no invented 0", async () => {
    fixture.rows = capture(4, "live", { temperature_c: 24 });
    await openTent();
    expect(chip().textContent).toBe("Live sensor");
    const rh = screen.getByTestId("tent-detail-sensor-strip-rh");
    expect(rh).toHaveTextContent("Not reported");
    expect(rh).not.toHaveTextContent("0");
  });

  it("no readings: no source label at all", async () => {
    await openTent();
    expect(screen.queryByTestId("tent-detail-sensor-source")).toBeNull();
    expect(environment()).not.toHaveTextContent(/live/i);
  });

  it("flagged CSV reading: keeps its own CSV label", async () => {
    fixture.rows = capture(4, "csv", { temperature_c: 24, humidity_pct: 61 }, "invalid");
    await openTent();
    expect(chip()).toHaveTextContent(/csv/i);
    expect(environment()).not.toHaveTextContent(/live/i);
  });
});
