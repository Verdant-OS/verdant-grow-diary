/**
 * The plant page's Recent Sensor Readings list leaves out simulated and demo
 * rows.
 *
 * Blue Dream's live check (2026-12-08) found a plant's history still listing
 * two simulated readings from 4 days ago, labeled Simulated and stale. Cheek
 * picked "Hide them". The current reading was already filtered
 * (`selectPlantCurrentEnvironmentRows`); this pins the history list.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import PlantTentEnvironmentPanel from "@/components/PlantTentEnvironmentPanel";
import { selectPlantRecentHistoryRows } from "@/lib/plantTentEnvironmentRules";

const NOW = new Date("2026-12-08T11:00:00Z");
const NOW_MS = NOW.getTime();
const TENT = "tent-veg-alpha";
const HOUR = 60 * 60 * 1000;

interface Row {
  id: string;
  tent_id: string;
  ts: string;
  captured_at: string | null;
  metric: string;
  value: number;
  source: string;
}

function capture(idPrefix: string, source: string, ageMs: number, temp: number): Row[] {
  const at = new Date(NOW_MS - ageMs).toISOString();
  return [
    { metric: "temperature_c", value: temp },
    { metric: "humidity_pct", value: 55 },
  ].map((m, i) => ({
    id: `${idPrefix}-${i}`,
    tent_id: TENT,
    ts: at,
    captured_at: at,
    source,
    ...m,
  }));
}

describe("selectPlantRecentHistoryRows (pure)", () => {
  it("drops sim and demo rows, whatever their case or spacing", () => {
    const rows = [
      { id: "a", source: "sim" },
      { id: "b", source: " Demo " },
      { id: "c", source: "SIM" },
    ];
    expect(selectPlantRecentHistoryRows(rows)).toEqual([]);
  });

  it("keeps every other source, in order, without mutating the input", () => {
    const rows = [
      { id: "1", source: "live" },
      { id: "2", source: "manual" },
      { id: "3", source: "csv" },
      { id: "4", source: "stale" },
      { id: "5", source: "invalid" },
      { id: "6", source: "pi_bridge" },
      { id: "7", source: "mystery" },
      { id: "8", source: null },
    ];
    const snapshot = JSON.stringify(rows);
    expect(selectPlantRecentHistoryRows(rows).map((r) => r.id)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
    ]);
    expect(JSON.stringify(rows)).toBe(snapshot);
  });

  it("returns an empty list for a missing read", () => {
    expect(selectPlantRecentHistoryRows(null)).toEqual([]);
    expect(selectPlantRecentHistoryRows(undefined)).toEqual([]);
  });
});

const state = vi.hoisted(() => ({ rows: [] as Row[] }));
vi.mock("@/hooks/usePlantTentLatestReadings", () => ({
  usePlantTentLatestReadings: () => ({
    data: state.rows,
    status: "success",
    fetchStatus: "idle",
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/usePlantManualEnvironmentReadings", () => ({
  usePlantManualEnvironmentReadings: () => ({ data: [], status: "success", isError: false }),
}));
vi.mock("@/hooks/useTemperatureUnitPreference", () => ({
  useTemperatureUnitPreference: () => "celsius",
}));

function historySources(): string[] {
  const history = screen.getByTestId("plant-tent-environment-recent-history");
  return within(history)
    .getAllByTestId("plant-tent-environment-recent-source")
    .map((el) => el.textContent ?? "");
}

describe("plant page Recent Sensor Readings", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    state.rows = [];
  });

  it("lists live and manual captures and leaves simulated and demo ones out", () => {
    state.rows = [
      ...capture("live", "live", 1 * HOUR, 24),
      ...capture("demo", "demo", 2 * HOUR, 30),
      ...capture("manual", "manual", 3 * HOUR, 23),
      ...capture("sim", "sim", 96 * HOUR, 24),
    ];
    render(
      <MemoryRouter>
        <PlantTentEnvironmentPanel tentId={TENT} plantStage="veg" />
      </MemoryRouter>,
    );
    expect(historySources()).toEqual(["Live sensor", "Manual"]);
    expect(screen.getByTestId("plant-tent-environment-source")).toHaveTextContent("Live");
  });

  it("lists a capture that shares its timestamp with a simulated one as the real source", () => {
    // Sim rows first, so a fold that kept them would read the sim temperature.
    state.rows = [...capture("sim", "sim", 1 * HOUR, 31), ...capture("live", "live", 1 * HOUR, 24)];
    render(
      <MemoryRouter>
        <PlantTentEnvironmentPanel tentId={TENT} plantStage="veg" />
      </MemoryRouter>,
    );
    expect(historySources()).toEqual(["Live sensor"]);
    const row = screen.getByTestId("plant-tent-environment-recent-row");
    expect(row).toHaveTextContent("24.0");
    expect(row).not.toHaveTextContent("31.0");
  });
});
