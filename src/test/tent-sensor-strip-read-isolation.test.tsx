// A slow, hung, failed or empty sensor read changes only the words on the Grow
// → Tent sensor strip (Cheek, 2026-12-25). In every case the plant names, the
// diary section and Quick Log work as usual, and a missing value never shows as
// a number.
//
// The sensor read is a real React Query query with a controllable network step.
// The plant list goes through the real `useGrowPlants`, and the diary stub runs
// its own query. The real diary timeline and Quick Log sheet have their own
// suites. Harness copied from tent-detail-plants-first-order.test.tsx, which is
// not edited.
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import { clearGrowDataMeta } from "@/hooks/useGrowData";
import type { Plant, SensorReading, Tent } from "@/mock";

const fixture = vi.hoisted(() => ({
  fetchTent: vi.fn(),
  fetchPlants: vi.fn(),
  readSensors: vi.fn(),
  manual: { data: [] as SensorReading[], isPending: false, isError: false } as {
    data: SensorReading[];
    isPending: boolean;
    isError: boolean;
    fetchStatus?: "fetching" | "paused" | "idle";
  },
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "owner-1" } }) }));
vi.mock("@/lib/growRepo", () => ({
  fetchTent: fixture.fetchTent,
  fetchPlants: fixture.fetchPlants,
}));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadings: (tentId: string) =>
    useQuery({
      queryKey: ["sensor-read-under-test", tentId],
      retry: false,
      queryFn: () => fixture.readSensors(),
    }),
}));
// Quick Log's hand-typed readings: a separate read from the sensor's.
vi.mock("@/hooks/useSensorsQuickLogManualReadings", () => ({
  useSensorsQuickLogManualReadings: () => ({
    fetchStatus: fixture.manual.isPending ? "fetching" : "idle",
    ...fixture.manual,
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
vi.mock("@/components/QuickLogGroupedTimelineSection", () => {
  function DiaryStub() {
    const diary = useQuery({
      queryKey: ["diary-under-test"],
      queryFn: async () => ["Watered 2 L"],
    });
    return <div data-testid="stub-diary">{diary.data?.join(", ")}</div>;
  }
  return { default: DiaryStub };
});
vi.mock("@/components/QuickLogV2Sheet", () => ({
  default: ({ open, defaultTargetKey }: { open: boolean; defaultTargetKey?: string | null }) =>
    open ? <div data-testid="stub-quick-log-sheet" data-target={defaultTargetKey ?? ""} /> : null,
}));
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
vi.mock("@/components/SensorSnapshotTruthStrip", () => ({ default: () => null }));
vi.mock("@/components/FirstPlantMemoryCta", () => ({ default: () => null }));
vi.mock("@/components/DiaryEntryRemoveButton", () => ({ default: () => null }));
vi.mock("@/components/StartPhenoHuntButton", () => ({ default: () => null }));
vi.mock("@/components/TentPendingOutcomeNotice", () => ({ default: () => null }));

import TentDetail from "@/pages/TentDetail";
import { writeTentPlantTabsSelectedPlantId } from "@/lib/tentPlantTabsPreferences";
import { TENT_SENSOR_STRIP_READ_TIMEOUT_MS } from "@/lib/tentSensorStripPillRules";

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
const PLANTS: Plant[] = ["Plant 01", "Plant 02"].map((name, i) => ({
  id: `plant-${i + 1}`,
  name,
  strain: "",
  tentId: TENT.id,
  growId: TENT.growId,
  stage: "veg",
  startedAt: "2026-09-01",
  health: "healthy",
  photo: "",
  lastNote: "",
}));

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

/** One hand-typed Quick Log climate reading, `minutes` old. */
function typed(minutes: number): SensorReading {
  const at = new Date(NOW.getTime() - minutes * 60_000).toISOString();
  return {
    ts: at,
    capturedAt: at,
    tentId: TENT.id,
    temp: 22,
    rh: 55,
    vpd: 0,
    co2: 0,
    soil: 0,
    observedMetrics: ["temp", "rh"],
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

/** The parts a grower needs, whatever the sensors are doing. */
async function expectPageWorks() {
  expect(
    screen.getAllByTestId("tent-detail-plants-glance-item").map((link) => link.textContent),
  ).toEqual(["Plant 01", "Plant 02"]);
  expect(await screen.findByText("Watered 2 L")).toBeInTheDocument();
  fireEvent.click(screen.getByTestId("tent-detail-header-quick-log"));
  expect(screen.getByTestId("stub-quick-log-sheet")).toHaveAttribute(
    "data-target",
    `tent:${TENT.id}`,
  );
}

const climate = () => screen.getByTestId("tent-detail-sensor-strip-climate");
const pill = () => screen.getByTestId("tent-detail-sensor-strip-pill");
const findPill = (label: string) =>
  within(screen.getByTestId("tent-detail-sensor-strip"))
    .findAllByText(label)
    .then(() => expect(pill()).toHaveTextContent(label));
const passTime = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  clearGrowDataMeta();
  writeTentPlantTabsSelectedPlantId(TENT.id, null);
  fixture.fetchTent.mockReset().mockResolvedValue(TENT);
  fixture.fetchPlants.mockReset().mockResolvedValue(PLANTS);
  fixture.readSensors.mockReset().mockResolvedValue([]);
  fixture.manual = { data: [], isPending: false, isError: false };
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  clearGrowDataMeta();
  vi.useRealTimers();
});

describe("Tent sensor strip never blocks the page", () => {
  it("slow read: says it is checking, then shows the reading when it lands", async () => {
    let answer: (rows: unknown[]) => void = () => undefined;
    fixture.readSensors.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await openTent();
    expect(pill()).toHaveTextContent("Checking…");
    expect(climate()).toHaveTextContent("Loading readings…");
    expect(climate()).not.toHaveTextContent(/\d/);
    await expectPageWorks();

    await act(async () => answer(capture(4, "live", { temperature_c: 24, humidity_pct: 61 })));
    await findPill("Live · 4m ago");
  });

  it("hung read: turns to Sensor offline after the wait, and recovers on a late answer", async () => {
    let answer: (rows: unknown[]) => void = () => undefined;
    fixture.readSensors.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await openTent();
    await passTime(TENT_SENSOR_STRIP_READ_TIMEOUT_MS);
    expect(pill()).toHaveTextContent("Sensor offline");
    expect(climate()).toHaveTextContent("Couldn't load readings.");
    expect(climate()).not.toHaveTextContent(/\d/);
    await expectPageWorks();

    await act(async () => answer(capture(4, "live", { temperature_c: 24, humidity_pct: 61 })));
    await findPill("Live · 4m ago");
  });

  it("failed read: says Sensor offline, not that there are no readings", async () => {
    fixture.readSensors.mockRejectedValue(new Error("network"));
    await openTent();
    await findPill("Sensor offline");
    expect(climate()).toHaveTextContent("Couldn't load readings.");
    expect(climate()).not.toHaveTextContent("No readings yet.");
    expect(climate()).not.toHaveTextContent(/\d/);
    await expectPageWorks();
  });

  it("empty read: says No sensor linked and shows no number", async () => {
    await openTent();
    await findPill("No sensor linked");
    expect(climate()).toHaveTextContent("No readings yet.");
    expect(climate()).not.toHaveTextContent(/\d/);
    await expectPageWorks();
  });

  it("only simulated rows: says No reading", async () => {
    fixture.readSensors.mockResolvedValue(capture(4, "sim", { temperature_c: 30 }));
    await openTent();
    await findPill("No reading");
    await expectPageWorks();
  });

  it("stale reading: keeps the value and says how old it is", async () => {
    fixture.readSensors.mockResolvedValue(
      capture(6 * 60, "live", { temperature_c: 24, humidity_pct: 61 }),
    );
    await openTent();
    await findPill("Stale · 6h ago");
    expect(screen.getByTestId("tent-detail-sensor-strip-rh")).toHaveTextContent("61");
    expect(screen.getByTestId("tent-detail-sensor-strip")).not.toHaveTextContent("Live");
    await expectPageWorks();
  });

  it("future capture time: says Invalid time, never Live", async () => {
    fixture.readSensors.mockResolvedValue(
      capture(-120, "live", { temperature_c: 24, humidity_pct: 61 }),
    );
    await openTent();
    await findPill("Invalid time");
    await expectPageWorks();
  });

  it("imported reading: says CSV, never Live", async () => {
    fixture.readSensors.mockResolvedValue(
      capture(4, "csv", { temperature_c: 24, humidity_pct: 61 }),
    );
    await openTent();
    await findPill("CSV · 4m ago");
    await expectPageWorks();
  });

  it("missing value: shows the reading it has and says the other was not reported", async () => {
    fixture.readSensors.mockResolvedValue(capture(4, "live", { temperature_c: 24 }));
    await openTent();
    await findPill("Live · 4m ago");
    const rh = screen.getByTestId("tent-detail-sensor-strip-rh");
    expect(rh).toHaveTextContent("Not reported");
    expect(rh).not.toHaveTextContent("0");
    await expectPageWorks();
  });

  it("real zero: keeps a reported 0% RH as a value, but not as a verified live one", async () => {
    fixture.readSensors.mockResolvedValue(
      capture(4, "live", { temperature_c: 24, humidity_pct: 0 }),
    );
    await openTent();
    // RH stuck at 0 is doubted by the page's truth checks, so it is not "Live".
    await findPill("Unverified · 4m ago");
    expect(screen.getByTestId("tent-detail-sensor-strip-rh")).toHaveTextContent("RH0%");
    await expectPageWorks();
  });

  it("impossible value: shows no number for it and says Invalid", async () => {
    fixture.readSensors.mockResolvedValue(
      capture(4, "live", { temperature_c: 90, humidity_pct: 61 }),
    );
    await openTent();
    await findPill("Invalid · 4m ago");
    const air = screen.getByTestId("tent-detail-sensor-strip-air");
    expect(air).toHaveTextContent("Not reported");
    expect(air).not.toHaveTextContent(/\d/);
    await expectPageWorks();
  });

  it("hand-typed reading over a failed sensor read: keeps its own label (Seat A P1)", async () => {
    fixture.manual.data = [typed(30)];
    fixture.readSensors.mockRejectedValue(new Error("network"));
    await openTent();
    await waitFor(() => expect(climate()).toHaveTextContent("Couldn't load sensor readings."));
    expect(pill()).toHaveTextContent("Manual · 30m ago");
    expect(screen.getByTestId("tent-detail-sensor-strip-rh")).toHaveTextContent("RH55%");
    expect(screen.getByTestId("tent-detail-sensor-strip")).not.toHaveTextContent("Sensor offline");
    await expectPageWorks();
  });

  it("hand-typed reading over a hung sensor read: keeps its own label (Seat A P1)", async () => {
    fixture.manual.data = [typed(30)];
    fixture.readSensors.mockReturnValue(new Promise(() => undefined));
    await openTent();
    expect(pill()).toHaveTextContent("Manual · 30m ago");
    await passTime(TENT_SENSOR_STRIP_READ_TIMEOUT_MS);
    expect(pill()).toHaveTextContent("Manual · 30m ago");
    expect(screen.getByTestId("tent-detail-sensor-strip")).not.toHaveTextContent("Sensor offline");
    expect(climate()).toHaveTextContent("Couldn't load sensor readings.");
    await expectPageWorks();
  });

  it("empty sensor read, hand-typed read unanswered: claims nothing yet (Seat A P2)", async () => {
    fixture.manual = { data: [], isPending: true, isError: false };
    await openTent();
    await act(async () => void (await vi.advanceTimersByTimeAsync(100)));
    expect(pill()).toHaveTextContent("Checking…");
    expect(climate()).toHaveTextContent("Loading readings…");
    await passTime(TENT_SENSOR_STRIP_READ_TIMEOUT_MS);
    expect(pill()).toHaveTextContent("Couldn't check");
    expect(climate()).toHaveTextContent("Couldn't load readings.");
    await expectPageWorks();
  });

  it("empty sensor read, hand-typed read failed: does not say none exist (Seat A P2)", async () => {
    fixture.manual = { data: [], isPending: false, isError: true };
    await openTent();
    await findPill("Couldn't check");
    expect(climate()).toHaveTextContent("Couldn't load readings.");
    expect(screen.getByTestId("tent-detail-sensor-strip")).not.toHaveTextContent(
      /No sensor linked|No readings yet/,
    );
    await expectPageWorks();
  });

  // The reading's own quality flag, not only its number (Seat A round 2, P1).
  it.each([
    ["invalid", "Invalid · 4m ago"],
    ["degraded", "Unverified · 4m ago"],
    ["stale", "Stale · 4m ago"],
  ])("live reading flagged %s on arrival: says %s, never Live", async (quality, label) => {
    fixture.readSensors.mockResolvedValue([
      ...capture(4, "live", { temperature_c: 24 }, quality),
      ...capture(4, "live", { humidity_pct: 61 }),
    ]);
    await openTent();
    await findPill(label);
    // Not in either layout, and not in the source word under the reading.
    expect(screen.getByTestId("tent-detail-sensor-strip")).not.toHaveTextContent("Live");
    await expectPageWorks();
  });

  it("flagged sensor reading replaced by newer hand-typed values: keeps Manual", async () => {
    fixture.manual.data = [typed(2)];
    fixture.readSensors.mockResolvedValue(
      capture(4, "live", { temperature_c: 24, humidity_pct: 61 }, "invalid"),
    );
    await openTent();
    await findPill("Manual · 2m ago");
    await expectPageWorks();
  });

  it("flag on a value the strip does not show: leaves a good climate reading Live", async () => {
    fixture.readSensors.mockResolvedValue([
      ...capture(4, "live", { temperature_c: 24, humidity_pct: 61 }),
      ...capture(4, "live", { soil_moisture_pct: 40 }, "invalid"),
    ]);
    await openTent();
    await findPill("Live · 4m ago");
  });

  // React Query keeps `isPending` false while it refreshes cached data (Codex P2).
  it("hung refresh of an empty result: stops saying No sensor linked", async () => {
    await openTent();
    await findPill("No sensor linked");
    fixture.readSensors.mockReturnValue(new Promise(() => undefined));
    act(() => void clients[0]!.invalidateQueries({ queryKey: ["sensor-read-under-test"] }));
    await passTime(TENT_SENSOR_STRIP_READ_TIMEOUT_MS + 100);
    expect(pill()).toHaveTextContent("Sensor offline");
    expect(climate()).toHaveTextContent("Couldn't load readings.");
    await expectPageWorks();
  });

  it("hung refresh of a live reading: keeps the value, says offline, recovers late", async () => {
    fixture.readSensors.mockResolvedValue(
      capture(4, "live", { temperature_c: 24, humidity_pct: 61 }),
    );
    await openTent();
    await findPill("Live · 4m ago");
    let answer: (rows: unknown[]) => void = () => undefined;
    fixture.readSensors.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    act(() => void clients[0]!.invalidateQueries({ queryKey: ["sensor-read-under-test"] }));
    await passTime(TENT_SENSOR_STRIP_READ_TIMEOUT_MS - 1_000);
    expect(pill()).toHaveTextContent("Live · 4m ago");
    await passTime(1_100);
    expect(pill()).toHaveTextContent("Sensor offline");
    expect(screen.getByTestId("tent-detail-sensor-strip")).not.toHaveTextContent("Live");
    expect(screen.getByTestId("tent-detail-sensor-strip-rh")).toHaveTextContent("RH61%");
    await expectPageWorks();

    await act(async () => answer(capture(1, "live", { temperature_c: 25, humidity_pct: 60 })));
    await findPill("Live · 1m ago");
  });

  it("hung refresh of an empty hand-typed read: stops saying No sensor linked", async () => {
    fixture.manual = { data: [], isPending: false, isError: false, fetchStatus: "fetching" };
    await openTent();
    await findPill("No sensor linked");
    await passTime(TENT_SENSOR_STRIP_READ_TIMEOUT_MS);
    expect(pill()).toHaveTextContent("Couldn't check");
    await expectPageWorks();
  });
});
