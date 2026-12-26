/**
 * Mounted /sensors regression for #3125 / VER-519.
 *
 * The page must resolve each tent the same way the stage chips do, then pass
 * that stage into the manual-reading preview. Supplying stages only on the
 * card would miss a Sensors wiring bug.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Sensors from "@/pages/Sensors";

const VEG_TENT = "11111111-1111-4111-8111-111111111111";
const UNSET_TENT = "22222222-2222-4222-8222-222222222222";
const GROW_ID = "33333333-3333-4333-8333-333333333333";

const STAGE_UNKNOWN = "Stage unknown — no target check";
const CALIBRATION_REQUIRED = "Calibration required — no target claim";

const tentsState = vi.hoisted(() => ({
  data: [] as Array<{
    id: string;
    name: string;
    growId: string;
    stage: string | null;
  }>,
}));

const plantsState = vi.hoisted(() => ({
  data: [] as Array<{ tent_id: string; grow_id?: string | null; stage: string }> | undefined,
}));

const growsState = vi.hoisted(() => ({
  grows: [] as Array<{ id: string; stage: string | null }>,
  loading: false,
  error: null as string | null,
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "sensors-preview-stage-owner" }, loading: false }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => growsState,
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({ data: plantsState.data, isError: false }),
}));
vi.mock("@/hooks/useGrowData", () => ({
  useGrowTents: () => ({
    data: tentsState.data,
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
}));
vi.mock("@/hooks/useSensorsQuickLogManualReadings", () => ({
  useSensorsQuickLogManualReadings: () => ({
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadings: () => ({ data: [], isLoading: false, isError: false }),
}));
vi.mock("@/hooks/useSoilMoistureCalibrations", () => ({
  useSoilMoistureCalibrations: () => ({
    data: [],
    availability: "available",
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/useHasRole", () => ({
  useHasRole: () => ({ status: "denied", granted: false, error: null }),
}));
vi.mock("@/hooks/useEcowittIngestAuditProofRows", () => ({
  useEcowittIngestAuditProofRows: () => ({ status: "idle", rows: [] }),
}));
vi.mock("@/hooks/useInsertSensorReadings", () => ({
  useInsertSensorReadings: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/components/EnvironmentCsvImportLauncher", () => ({ default: () => null }));
vi.mock("@/components/SensorBridgeHealthCard", () => ({ default: () => null }));
vi.mock("@/components/SensorChart", () => ({ default: () => null }));
vi.mock("@/components/SensorsTestbenchPanel", () => ({ default: () => null }));
vi.mock("@/components/ManualSensorTrendChart", () => ({ default: () => null }));
vi.mock("@/components/SoilMoistureCalibrationCaptureCard", () => ({ default: () => null }));

function renderSensors(tentId: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/sensors?tentId=${tentId}&tentIntent=required`]}>
        <Sensors />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function enterAirTempAndHumidity() {
  await screen.findByTestId("manual-reading-derived-vpd");
  fireEvent.change(screen.getByLabelText(/Air temp/i), { target: { value: "77" } });
  fireEvent.change(screen.getByLabelText(/Humidity/i), { target: { value: "55" } });
}

describe("Sensors page manual-reading preview stage (#3125)", () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    tentsState.data = [
      { id: VEG_TENT, name: "Veg Tent", growId: GROW_ID, stage: "veg" },
      { id: UNSET_TENT, name: "Unset Tent", growId: GROW_ID, stage: null },
    ];
    plantsState.data = [];
    growsState.grows = [{ id: GROW_ID, stage: null }];
    growsState.loading = false;
    growsState.error = null;
  });

  it("uses a Veg tent's resolved stage instead of Stage unknown", async () => {
    renderSensors(VEG_TENT);
    await enterAirTempAndHumidity();
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-classification", "unverified");
    expect(preview).toHaveAttribute("data-stage", "veg");
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      CALIBRATION_REQUIRED,
    );
    expect(preview).not.toHaveTextContent(STAGE_UNKNOWN);
  });

  it("treats a vegetative tent stage as Veg instead of Stage unknown", async () => {
    tentsState.data = [
      { id: VEG_TENT, name: "Veg Tent", growId: GROW_ID, stage: "vegetative" },
      { id: UNSET_TENT, name: "Unset Tent", growId: GROW_ID, stage: null },
    ];
    renderSensors(VEG_TENT);
    await enterAirTempAndHumidity();
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-classification", "unverified");
    expect(preview).toHaveAttribute("data-stage", "veg");
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      CALIBRATION_REQUIRED,
    );
    expect(preview).not.toHaveTextContent(STAGE_UNKNOWN);
  });

  it("uses only the plant stage when the tent and grow stages are unset", async () => {
    tentsState.data = [
      { id: VEG_TENT, name: "Veg Tent", growId: GROW_ID, stage: "veg" },
      { id: UNSET_TENT, name: "Unset Tent", growId: GROW_ID, stage: null },
    ];
    growsState.grows = [{ id: GROW_ID, stage: null }];
    plantsState.data = [{ tent_id: UNSET_TENT, grow_id: GROW_ID, stage: "flowering" }];
    renderSensors(UNSET_TENT);
    await enterAirTempAndHumidity();
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-stage", "flower");
    expect(preview).not.toHaveAttribute("data-classification", "stage_unknown");
    expect(preview).toHaveAttribute("data-classification", "unverified");
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).not.toHaveTextContent(
      STAGE_UNKNOWN,
    );
  });

  it("lets a Flower plant outrank a Veg tent for the preview stage", async () => {
    plantsState.data = [{ tent_id: VEG_TENT, grow_id: GROW_ID, stage: "flower" }];
    growsState.grows = [{ id: GROW_ID, stage: "veg" }];
    renderSensors(VEG_TENT);
    await enterAirTempAndHumidity();
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-classification", "unverified");
    expect(preview).toHaveAttribute("data-stage", "flower");
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      CALIBRATION_REQUIRED,
    );
  });

  it("keeps Stage unknown when the selected tent has no resolved stage", async () => {
    renderSensors(UNSET_TENT);
    await enterAirTempAndHumidity();
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-classification", "stage_unknown");
    expect(preview).toHaveAttribute("data-stage", "unknown");
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      STAGE_UNKNOWN,
    );
  });

  it("switches the preview stage with the card's selected tent", async () => {
    renderSensors(VEG_TENT);
    await enterAirTempAndHumidity();
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      CALIBRATION_REQUIRED,
    );

    fireEvent.keyDown(screen.getByTestId("manual-reading-tent-select"), { key: "ArrowDown" });
    fireEvent.click(await screen.findByTestId(`manual-reading-tent-option-${UNSET_TENT}`));
    await waitFor(() =>
      expect(screen.getByTestId("manual-reading-tent-row")).toHaveTextContent(
        "Saving to: Unset Tent",
      ),
    );
    fireEvent.change(screen.getByLabelText(/Air temp/i), { target: { value: "77" } });
    fireEvent.change(screen.getByLabelText(/Humidity/i), { target: { value: "55" } });
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-stage", "unknown");
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      STAGE_UNKNOWN,
    );
  });

  it("withholds the preview stage while the first plant read has no data", async () => {
    plantsState.data = undefined;
    renderSensors(VEG_TENT);
    await enterAirTempAndHumidity();
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-stage", "unknown");
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      STAGE_UNKNOWN,
    );
  });
});
