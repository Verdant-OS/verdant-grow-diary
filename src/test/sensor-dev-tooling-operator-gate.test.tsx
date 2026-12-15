/**
 * Seat A: operator mode does not mount the testbench unless the live-sensor
 * preflight allowed this tent, and a requested flag does not mount dev tooling
 * while the operator role is denied, loading, or in error.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import { buildPrivateGrowQueryKey } from "@/lib/growDataQueryKeyRules";
import { clearGrowDataMeta } from "@/hooks/useGrowData";
import type { Tent } from "@/mock";
import Sensors from "@/pages/Sensors";
import TentDetail from "@/pages/TentDetail";

const operatorRoleState: {
  status: "loading" | "granted" | "denied" | "unauthenticated" | "error";
} = { status: "granted" };

const STABLE_GROW_TENTS = [
  { id: "5a1c6e0f-2b3d-4c5e-8f90-1a2b3c4d5e6f", name: "Tent 1", growId: "g1" },
] as const;

const tent: Tent = {
  id: "5a1c6e0f-2b3d-4c5e-8f90-1a2b3c4d5e6f",
  name: "Tent 1",
  brand: "",
  size: "2x2",
  stage: "veg",
  light: { on: false, schedule: "", wattage: 0 },
  alertCount: 0,
  growId: "g1",
};

vi.mock("@/hooks/useHasRole", () => ({
  useHasRole: () => ({
    status: operatorRoleState.status,
    granted: operatorRoleState.status === "granted",
    error: null,
  }),
}));
vi.mock("@/hooks/use-plants", () => ({ usePlants: () => ({ data: [], isError: false }) }));
vi.mock("@/hooks/useGrowData", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useGrowData")>()),
  useGrowTents: () => ({
    data: STABLE_GROW_TENTS,
    isLoading: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
  }),
  useGrowSensorReadings: () => ({
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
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
vi.mock("@/hooks/useSensorsQuickLogManualReadings", () => ({
  useSensorsQuickLogManualReadings: () => ({
    data: [],
    isLoading: false,
    isError: false,
    fetchStatus: "idle",
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadings: () => ({ data: [], isLoading: false, isError: false, isPending: false }),
}));
vi.mock("@/hooks/use-tents", () => ({ useTents: () => ({ data: [] }) }));
vi.mock("@/hooks/useSoilMoistureCalibrations", () => ({
  useSoilMoistureCalibrations: () => ({
    data: [],
    availability: "available",
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, session: null, loading: false }),
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "owner-1" } }) }));
vi.mock("@/hooks/useSensorBridgeHealth", () => ({
  useSensorBridgeHealth: () => ({
    data: {
      state: "no_data",
      message: "No bridge readings received yet.",
      bridgeName: null,
      sourceLabel: null,
      latestAcceptedAtIso: null,
      latestRejectedAtIso: null,
      reasonCode: null,
      controlDisclosure: "No device control.",
    },
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("@/components/EnvironmentCsvImportLauncher", () => ({ default: () => null }));
vi.mock("@/components/SensorChart", () => ({ default: () => null }));
vi.mock("@/components/SensorsTestbenchPanel", () => ({
  default: () => <div data-testid="sensors-testbench-panel">EcoWitt testbench & setup</div>,
}));
vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => ({
    loading: false,
    lookupFailed: false,
    entitlement: { capabilities: { liveSensors: true } },
    refetch: vi.fn(),
  }),
}));

const serverGate = vi.hoisted(() => ({
  state: "allowed" as string,
  evaluatedTentId: undefined as string | null | undefined,
}));
vi.mock("@/hooks/useLiveSensorServerGate", () => ({
  useLiveSensorServerGate: (_surface: string, scope: Record<string, unknown> = {}) => ({
    state: serverGate.state,
    result: { ok: serverGate.state === "allowed", state: serverGate.state, reason: null },
    evaluatedTentId:
      serverGate.evaluatedTentId === undefined
        ? ((scope.tentId as string | null | undefined) ?? null)
        : serverGate.evaluatedTentId,
    recheck: vi.fn(),
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        is: () => chain,
        order: () => Promise.resolve({ data: [], error: null }),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
      };
      return chain;
    },
    functions: { invoke: vi.fn() },
    rpc: vi.fn(),
  },
}));
vi.mock("@/components/ui/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/growRepo", () => ({ fetchTent: vi.fn(async () => tent) }));
vi.mock("@/hooks/useImportedSensorHistory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useImportedSensorHistory")>()),
  useImportedSensorHistory: () => ({
    data: [],
    isPending: false,
    isError: false,
    isFetching: false,
    isPaused: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/useCsvHistoryWindow", () => ({ useCsvHistoryWindow: () => ({ window: null }) }));
vi.mock("@/hooks/useTentPlantRosterActivity", () => ({
  useTentPlantRosterActivity: () => ({ byPlantId: {}, isLoading: false, isError: false }),
}));
vi.mock("@/components/VpdStageMissingBadge", () => ({ default: () => null }));
vi.mock("@/components/EnvironmentStabilityCard", () => ({ default: () => null }));
vi.mock("@/components/WateringCadenceHistoryStrip", () => ({ default: () => null }));
vi.mock("@/components/DrybackMonitoringStrip", () => ({ default: () => null }));
vi.mock("@/components/TentAiDoctorSessionsPanel", () => ({ default: () => null }));
vi.mock("@/components/StageBadge", () => ({ default: () => null }));
vi.mock("@/components/MetricChip", () => ({ default: () => null }));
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
vi.mock("@/components/FirstPlantMemoryCta", () => ({ default: () => null }));
vi.mock("@/components/TentPlantRosterPanel", () => ({ default: () => null }));
vi.mock("@/components/TentPlantTabs", () => ({ default: () => null }));
vi.mock("@/components/TentPlantActivityPanels", () => ({ default: () => null }));
vi.mock("@/components/StartPhenoHuntButton", () => ({ default: () => null }));
vi.mock("@/components/TentPendingOutcomeNotice", () => ({ default: () => null }));
vi.mock("@/components/EcowittTentSnapshotV0Card", () => ({ default: () => null }));

function renderSensors() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/sensors?operator=1"]}>
        <Sensors />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function renderTent(url = `/tents/${tent.id}?operator=1`) {
  clearGrowDataMeta();
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  qc.setQueryData(buildPrivateGrowQueryKey("owner-1", ["tent", tent.id]), tent);
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/tents/:id" element={<TentDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("operator mode still obeys the live-sensor gate and the role", () => {
  beforeEach(() => {
    operatorRoleState.status = "granted";
    serverGate.state = "allowed";
    serverGate.evaluatedTentId = undefined;
  });

  it.each(["denied", "loading"])(
    "hides the testbench when operator mode is on and the server gate is %s",
    (state) => {
      serverGate.state = state;
      renderSensors();
      expect(screen.queryByTestId("sensors-testbench-panel")).toBeNull();
    },
  );

  it("hides the testbench when the allow belongs to a different tent", () => {
    serverGate.evaluatedTentId = "other-tent";
    renderSensors();
    expect(screen.queryByTestId("sensors-testbench-panel")).toBeNull();
  });

  it("shows the testbench when operator mode and this tent's server gate both allow", () => {
    renderSensors();
    expect(screen.getByTestId("sensors-testbench-panel")).toBeInTheDocument();
  });

  it.each(["denied", "loading", "error"] as const)(
    "hides Sensors dev tooling for ?operator=1 while the role is %s",
    (status) => {
      operatorRoleState.status = status;
      renderSensors();
      expect(screen.queryByTestId("sensors-testbench-panel")).toBeNull();
    },
  );

  it.each(["denied", "loading", "error"] as const)(
    "hides tent webhook and bridge-token tooling for ?operator=1 while the role is %s",
    (status) => {
      operatorRoleState.status = status;
      renderTent();
      expect(screen.queryByTestId("tent-bridge-tokens-card")).toBeNull();
      expect(screen.queryByTestId("tent-sensor-webhook-url")).toBeNull();
      expect(screen.queryByTestId("tent-sensor-webhook-curl")).toBeNull();
      expect(screen.queryByText(/Mint a tent-scoped token/)).toBeNull();
    },
  );

  it("hides the webhook endpoint from a granted operator who did not request operator mode", () => {
    renderTent(`/tents/${tent.id}`);
    expect(screen.queryByTestId("tent-sensor-webhook-url")).toBeNull();
    expect(screen.queryByTestId("tent-sensor-webhook-curl")).toBeNull();
    expect(screen.queryByText(/Mint a tent-scoped token/)).toBeNull();
    expect(screen.queryByTestId("tent-bridge-tokens-card")).toBeNull();
  });

  it("shows the webhook endpoint and mint instructions only in operator mode", () => {
    renderTent();
    expect(screen.getByTestId("tent-sensor-webhook-url")).toBeInTheDocument();
    expect(screen.getByTestId("tent-sensor-webhook-curl")).toBeInTheDocument();
    expect(screen.getByText(/Mint a tent-scoped token/)).toBeInTheDocument();
    expect(screen.getByTestId("tent-bridge-tokens-card")).toBeInTheDocument();
  });
});
