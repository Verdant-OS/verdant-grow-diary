/**
 * D14: paid live-sensor customers must not see EcoWitt developer tooling.
 * The testbench stand-in repeats the customer-visible strings so a mount is a
 * failure. The tent page keeps the real custom-upload station and source health.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link, MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import { buildPrivateGrowQueryKey } from "@/lib/growDataQueryKeyRules";
import { clearGrowDataMeta } from "@/hooks/useGrowData";
import type { Tent } from "@/mock";
import Sensors from "@/pages/Sensors";
import TentDetail from "@/pages/TentDetail";

const operatorRoleState: {
  status: "loading" | "granted" | "denied" | "unauthenticated" | "error";
} = { status: "denied" };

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
  default: () => (
    <div data-testid="sensors-testbench-panel">
      <h2>EcoWitt testbench & setup</h2>
      <p>token prefix vbt_</p>
      <button type="button">Mint token</button>
      <code>https://example.supabase.co</code>
      <pre>curl -X POST https://example.supabase.co/functions/v1/ecowitt-ingest</pre>
      <pre>Invoke-RestMethod</pre>
    </div>
  ),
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
  result: {
    ok: true,
    state: "allowed",
    reason: null,
    displayPlanId: "pro_monthly",
  } as Record<string, unknown>,
}));
vi.mock("@/hooks/useLiveSensorServerGate", () => ({
  useLiveSensorServerGate: (_surface: string, scope: Record<string, unknown> = {}) => ({
    state: serverGate.state,
    result: serverGate.result,
    evaluatedTentId: (scope.tentId as string | null | undefined) ?? null,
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
vi.mock("@/lib/growRepo", () => ({
  fetchTent: vi.fn(async () => tent),
}));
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
vi.mock("@/components/TentSensorWebhookSettingsCard", () => ({ default: () => null }));
vi.mock("@/components/FirstPlantMemoryCta", () => ({ default: () => null }));
vi.mock("@/components/TentPlantRosterPanel", () => ({ default: () => null }));
vi.mock("@/components/TentPlantTabs", () => ({ default: () => null }));
vi.mock("@/components/TentPlantActivityPanels", () => ({ default: () => null }));
vi.mock("@/components/StartPhenoHuntButton", () => ({ default: () => null }));
vi.mock("@/components/TentPendingOutcomeNotice", () => ({ default: () => null }));

const DEV_STRINGS = [
  "EcoWitt testbench & setup",
  "Mint token",
  "https://example.supabase.co",
  "curl -X POST",
  "Invoke-RestMethod",
  "token prefix vbt_",
];

function renderSensors(url: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[url]}>
        <Sensors />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function renderTent(url: string) {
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
        <Link to="/tents/other">Other</Link>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("paid live-sensor customers do not see EcoWitt dev tooling", () => {
  beforeEach(() => {
    operatorRoleState.status = "denied";
    serverGate.state = "allowed";
  });

  it.each(["pro_monthly", "craft_monthly", "founder_lifetime"])(
    "hides the testbench for %s when the live-sensor preflight allows",
    (planId) => {
      serverGate.result = { ok: true, state: "allowed", reason: null, displayPlanId: planId };
      renderSensors("/sensors");
      expect(screen.queryByTestId("sensors-testbench-panel")).toBeNull();
      for (const text of DEV_STRINGS) {
        expect(screen.queryByText(text, { exact: false })).toBeNull();
      }
      expect(screen.getByTestId("sensor-bridge-health-card")).toBeInTheDocument();
      expect(screen.getByText("No bridge readings received yet.")).toBeInTheDocument();
    },
  );

  it("shows the testbench only for an operator who asked for operator mode", () => {
    operatorRoleState.status = "granted";
    renderSensors("/sensors?operator=1");
    expect(screen.getByTestId("sensors-testbench-panel")).toBeInTheDocument();
    expect(screen.getByText("EcoWitt testbench & setup")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mint token" })).toBeInTheDocument();
  });

  it("keeps the testbench hidden when the operator role is granted without ?operator=1", () => {
    operatorRoleState.status = "granted";
    renderSensors("/sensors");
    expect(screen.queryByTestId("sensors-testbench-panel")).toBeNull();
  });

  it("hides the tent bridge-token card from a paid customer and keeps the connect path", async () => {
    renderTent(`/tents/${tent.id}`);
    expect(screen.queryByTestId("tent-bridge-tokens-card")).toBeNull();
    expect(screen.queryByTestId("mint-bridge-token-btn")).toBeNull();
    expect(screen.getByTestId("tent-sensor-source-health-card")).toBeInTheDocument();
    expect(screen.getByText("No sensor readings received for this tent yet.")).toBeInTheDocument();
    expect(await screen.findByTestId("ecowitt-custom-upload-create")).toHaveTextContent(
      "Create EcoWitt link",
    );
  });

  it("shows the tent bridge-token card in operator mode", async () => {
    operatorRoleState.status = "granted";
    renderTent(`/tents/${tent.id}?operator=1`);
    expect(screen.getByTestId("tent-bridge-tokens-card")).toBeInTheDocument();
    expect(screen.getByTestId("mint-bridge-token-btn")).toHaveTextContent("Mint token");
    expect(await screen.findByTestId("ecowitt-custom-upload-create")).toBeInTheDocument();
  });
});
