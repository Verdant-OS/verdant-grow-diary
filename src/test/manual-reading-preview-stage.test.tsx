/**
 * /sensors manual-reading preview uses the selected tent's resolved stage.
 *
 * Issue #3125 / VER-519: the preview always showed
 * "Stage unknown — no target check", even when the tent had a growth stage.
 * Known stage still withholds a target claim until VPD is calibrated; missing
 * stage keeps the unknown fallback.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ManualSensorReadingCard from "@/components/ManualSensorReadingCard";

vi.mock("@/hooks/useInsertSensorReadings", () => ({
  useInsertSensorReadings: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const STAGE_UNKNOWN = "Stage unknown — no target check";
const CALIBRATION_REQUIRED = "Calibration required — no target claim";

function renderCard(
  tents: Array<{ id: string; name: string; stage?: string | null }>,
  defaultTentId = tents[0]?.id,
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ManualSensorReadingCard tents={tents} defaultTentId={defaultTentId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function enterAirTempAndHumidity() {
  fireEvent.change(screen.getByLabelText(/Air temp/i), { target: { value: "77" } });
  fireEvent.change(screen.getByLabelText(/Humidity/i), { target: { value: "55" } });
}

describe("ManualSensorReadingCard preview stage target check (#3125)", () => {
  it.each(["veg", "flower"] as const)("does not treat a %s tent as stage-unknown", (stage) => {
    renderCard([{ id: "tent-1", name: `${stage} tent`, stage }]);
    enterAirTempAndHumidity();
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-classification", "unverified");
    expect(preview).toHaveAttribute("data-stage", stage);
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      CALIBRATION_REQUIRED,
    );
    expect(preview).not.toHaveTextContent(STAGE_UNKNOWN);
  });

  it.each([
    ["vegetative", "veg"],
    ["flowering", "flower"],
  ] as const)("treats the %s alias as the %s stage target", (stage, normalized) => {
    renderCard([{ id: "tent-1", name: `${stage} tent`, stage }]);
    enterAirTempAndHumidity();
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-classification", "unverified");
    expect(preview).toHaveAttribute("data-stage", normalized);
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      CALIBRATION_REQUIRED,
    );
    expect(preview).not.toHaveTextContent(STAGE_UNKNOWN);
  });

  it("keeps the unknown-stage fallback when the tent has no stage", () => {
    renderCard([{ id: "tent-1", name: "Unset tent", stage: null }]);
    enterAirTempAndHumidity();
    const preview = screen.getByTestId("manual-reading-derived-vpd");
    expect(preview).toHaveAttribute("data-classification", "stage_unknown");
    expect(preview).toHaveAttribute("data-stage", "unknown");
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      STAGE_UNKNOWN,
    );
  });

  it("keeps the unknown-stage fallback when stage is omitted", () => {
    renderCard([{ id: "tent-1", name: "Veg Tent" }]);
    enterAirTempAndHumidity();
    expect(screen.getByTestId("manual-reading-derived-vpd")).toHaveAttribute(
      "data-stage",
      "unknown",
    );
    expect(screen.getByTestId("manual-reading-derived-vpd-status")).toHaveTextContent(
      STAGE_UNKNOWN,
    );
  });
});
