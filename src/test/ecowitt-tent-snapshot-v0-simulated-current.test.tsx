/**
 * #3196: the tent page's Sensor Snapshot card never shows a simulated row as a
 * metric's latest value.
 *
 * Blue Dream's QA pass on prod at ff464222 (2026-12-04): the card read "Air
 * temperature INVALID 75.2 °F at 2:50:16 PM" from a seeded `source = sim` row,
 * beside "Air RH MANUAL 80 %". The card now drops simulated, demo and
 * unknown-source rows before it picks each metric's latest value (the source
 * policy #3171 gave the plant page and the Dashboard), so it falls back to the
 * latest non-simulated capture. Quality-flagged rows keep their badges.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SensorReading } from "@/mock";

const state = vi.hoisted(() => ({ rows: [] as unknown[] }));

vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadings: () => ({ data: state.rows, isLoading: false, isError: false }),
}));
vi.mock("@/components/EcowittCustomUploadStationMount", () => ({
  EcowittCustomUploadStationMount: () => null,
}));

import EcowittTentSnapshotV0Card from "@/components/EcowittTentSnapshotV0Card";
import { convertCelsiusForDisplay } from "@/lib/temperatureUnitPreference";

const NOW = new Date("2026-12-04T21:09:00.000Z");
const TENT = "tent-qa";
const SIM_TEMP_C = 30;
const KEPT_TEMP_C = 22;

function minutesAgo(minutes: number): string {
  return new Date(NOW.getTime() - minutes * 60 * 1000).toISOString();
}

function row(id: string, source: string, metric: string, value: number, at: string) {
  return {
    id,
    tent_id: TENT,
    metric,
    value,
    ts: at,
    captured_at: at,
    source,
    quality: "ok",
    raw_payload: null,
  };
}

function quickLogRh(at: string, rh: number): SensorReading {
  return {
    ts: at,
    capturedAt: at,
    tentId: TENT,
    temp: 0,
    rh,
    vpd: 0,
    co2: 0,
    soil: 0,
    observedMetrics: ["rh"],
    source: "manual",
    status: "usable",
  };
}

function shownTemp(celsius: number): string {
  return (convertCelsiusForDisplay(celsius) ?? 0).toFixed(1);
}

beforeEach(() => {
  state.rows = [];
});

afterEach(() => {
  cleanup();
});

describe("Sensor Snapshot card skips simulated rows (#3196)", () => {
  it("shows the latest non-simulated air temperature, not a newer sim row", () => {
    state.rows = [
      row("sim-temp", "sim", "temperature_c", SIM_TEMP_C, minutesAgo(19)),
      row("csv-temp", "csv", "temperature_c", KEPT_TEMP_C, minutesAgo(240)),
    ];
    render(
      <EcowittTentSnapshotV0Card
        tentId={TENT}
        now={NOW}
        manualReadings={[quickLogRh(minutesAgo(287), 80)]}
      />,
    );

    const value = screen.getByTestId("ecowitt-tent-snapshot-v0-value-temp");
    expect(value).toHaveTextContent(shownTemp(KEPT_TEMP_C));
    expect(value).not.toHaveTextContent(shownTemp(SIM_TEMP_C));
    expect(screen.getByTestId("ecowitt-tent-snapshot-v0-metric-temp")).not.toHaveAttribute(
      "data-truth",
      "invalid",
    );
    // The manual RH beside it is unchanged.
    expect(screen.getByTestId("ecowitt-tent-snapshot-v0-value-rh")).toHaveTextContent("80");
  });

  it("a tent whose only air temperature is simulated shows no value for it", () => {
    state.rows = [row("sim-temp", "sim", "temperature_c", SIM_TEMP_C, minutesAgo(19))];
    render(<EcowittTentSnapshotV0Card tentId={TENT} now={NOW} manualReadings={[]} />);

    expect(screen.getByTestId("ecowitt-tent-snapshot-v0-value-temp")).toHaveTextContent("—");
    expect(screen.getByTestId("ecowitt-tent-snapshot-v0-captured-temp")).toHaveTextContent(
      "Captured: —",
    );
  });
});
