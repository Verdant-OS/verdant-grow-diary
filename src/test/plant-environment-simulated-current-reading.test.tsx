/**
 * A simulated row is never the plant page's current environment.
 *
 * Cheek's phone pass (2026-12-04): Gelonade #1's plant page showed a simulated
 * reading from "14 hours ago" as the tent's current environment, while the
 * Dashboard skipped that row and called Vegetation Alpha's readings 10 days
 * stale. The plant page's Current Environment card and status strip now use
 * the Dashboard's evidence filter, so both surfaces name the same latest
 * reading and agree on its staleness. Simulated rows stay in the recent
 * history list, labeled Simulated.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import PlantTentEnvironmentPanel from "@/components/PlantTentEnvironmentPanel";
import PlantStatusStrip from "@/components/PlantStatusStrip";
import {
  buildPlantTentEnvironmentView,
  PLANT_ENVIRONMENT_NO_VERIFIED_READING_COPY,
  selectPlantCurrentEnvironmentRows,
} from "@/lib/plantTentEnvironmentRules";
import { selectDashboardTentSnapshotRows } from "@/lib/dashboardTentSnapshotRowsRules";
import { snapshotFromReadings } from "@/lib/sensorSnapshot";
import { resolveSensorObservationTime } from "@/lib/sensorObservationTimeRules";
import { TENT_SENSOR_READ_WINDOW } from "@/hooks/use-sensor-readings";
import { buildTentSnapshotView } from "@/lib/dashboardEnvironmentSnapshotViewModel";
import { selectDashboardSensorEvidenceRows } from "@/lib/dashboardSensorEvidenceRules";
import { MANUAL_SNAPSHOT_FUTURE_SKEW_MS } from "@/constants/sensorTiming";
import { CAPTURE_FUTURE_SKEW_MS } from "@/lib/captureFutureSkewRules";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const NOW = new Date("2026-12-04T10:00:00Z");
const NOW_MS = NOW.getTime();
const TENT = "tent-veg-alpha";

interface Row {
  id: string;
  tent_id: string;
  ts: string;
  captured_at: string | null;
  metric: string;
  value: number;
  source: string;
  quality?: string | null;
  device_id?: string | null;
}

function capture(
  idPrefix: string,
  source: string,
  ageMs: number,
  values: { temp: number; rh: number },
  extra: Partial<Row> = {},
): Row[] {
  const at = new Date(NOW_MS - ageMs).toISOString();
  return [
    { metric: "temperature_c", value: values.temp },
    { metric: "humidity_pct", value: values.rh },
  ].map((m, i) => ({
    id: `${idPrefix}-${i}`,
    tent_id: TENT,
    ts: at,
    captured_at: at,
    source,
    ...m,
    ...extra,
  }));
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// A simulated capture about 14 h before the pass, and a CSV import 10 days old.
const SIM_14H = capture("sim", "sim", 14 * HOUR, { temp: 30, rh: 20 });
const CSV_10D = capture("csv", "csv", 10 * DAY, { temp: 25, rh: 60 });

describe("selectPlantCurrentEnvironmentRows (pure)", () => {
  it("skips a newer simulated capture and keeps the CSV capture as current, Stale", () => {
    const rows = selectPlantCurrentEnvironmentRows([...SIM_14H, ...CSV_10D], []);
    expect(rows.map((r) => r.source)).toEqual(["csv", "csv"]);
    const view = buildPlantTentEnvironmentView(rows, NOW_MS, "celsius");
    expect(view.hasReadings).toBe(true);
    expect(view.capturedAt).toBe(CSV_10D[0].captured_at);
    expect(view.sourceLabel).toBe("CSV import");
    expect(view.stale).toBe(true);
    expect(view.canAssessStage).toBe(false);
  });

  it("names the same latest capture as the Dashboard tent card", () => {
    const sensorRows = [...SIM_14H, ...CSV_10D];
    const plant = snapshotFromReadings(selectPlantCurrentEnvironmentRows(sensorRows, []));
    // The Dashboard tent card's snapshot rows, newest observation first.
    const [dashboardLatest] = selectDashboardTentSnapshotRows({
      sensorRows,
      quickLogManuals: [],
      tentId: TENT,
      nowMs: NOW_MS,
    });
    expect(plant?.ts).toBe(resolveSensorObservationTime(dashboardLatest));
    expect(plant?.source).toBe(dashboardLatest.source);
    expect(plant?.temp).toBe(25);
  });

  it.each(["sim", "demo", "sensor", "ecowitt", "stale", "invalid"])(
    "never lets a %s row stand as the current reading",
    (source) => {
      const rows = selectPlantCurrentEnvironmentRows(
        capture("x", source, 5 * 60 * 1000, { temp: 24, rh: 55 }),
        [],
      );
      expect(rows).toEqual([]);
      expect(buildPlantTentEnvironmentView(rows, NOW_MS).hasReadings).toBe(false);
    },
  );

  it("drops a live row with flagged quality but keeps a legacy row with no quality", () => {
    const flagged = capture("flag", "live", 60_000, { temp: 40, rh: 5 }, { quality: "suspect" });
    const legacy = capture("legacy", "live", 2 * 60_000, { temp: 24, rh: 55 }, { quality: null });
    const rows = selectPlantCurrentEnvironmentRows([...flagged, ...legacy], []);
    expect(rows.map((r) => r.id)).toEqual(["legacy-0", "legacy-1"]);
  });

  it("keeps a fresh live capture Live and assessable, never a simulated one", () => {
    const live = capture("live", "live", 5 * 60 * 1000, { temp: 24, rh: 55 });
    const sim = capture("sim-now", "sim", 60_000, { temp: 31, rh: 15 });
    const view = buildPlantTentEnvironmentView(
      selectPlantCurrentEnvironmentRows([...sim, ...live], []),
      NOW_MS,
      "celsius",
    );
    expect(view.sourceLabel).toBe("Live sensor");
    expect(view.stale).toBe(false);
    expect(view.canAssessStage).toBe(true);
    expect(view.metrics.find((m) => m.key === "temp")?.display).toContain("24.0");
  });

  it("still lets a newer Quick Log manual reading win over the CSV capture", () => {
    const manualAt = new Date(NOW_MS - 2 * HOUR).toISOString();
    const manual = [
      { ts: manualAt, captured_at: manualAt, metric: "temperature_c", value: 22, source: "manual" },
      { ts: manualAt, captured_at: manualAt, metric: "humidity_pct", value: 58, source: "manual" },
    ];
    const rows = selectPlantCurrentEnvironmentRows([...SIM_14H, ...CSV_10D], manual);
    const view = buildPlantTentEnvironmentView(rows, NOW_MS, "celsius");
    expect(view.capturedAt).toBe(manualAt);
    expect(view.sourceLabel).toContain("Manual");
    expect(view.stale).toBe(false);
  });

  it("gives no current reading for rows with a missing or unparseable time", () => {
    const missing = capture("missing", "live", 0, { temp: 24, rh: 55 }).map((r) => ({
      ...r,
      ts: "",
      captured_at: null,
    }));
    const garbage = capture("garbage", "live", 0, { temp: 24, rh: 55 }).map((r) => ({
      ...r,
      ts: "not-a-date",
      captured_at: null,
    }));
    for (const rows of [missing, garbage]) {
      const view = buildPlantTentEnvironmentView(
        selectPlantCurrentEnvironmentRows(rows, []),
        NOW_MS,
      );
      expect(view.hasReadings).toBe(false);
      expect(view.capturedAt).toBeNull();
    }
  });

  it("never shows a capture dated in the future as fresh", () => {
    const future = capture("future", "live", -2 * HOUR, { temp: 24, rh: 55 });
    const view = buildPlantTentEnvironmentView(
      selectPlantCurrentEnvironmentRows(future, []),
      NOW_MS,
      "celsius",
    );
    expect(view.hasReadings).toBe(true);
    expect(view.stale).toBe(true);
    expect(view.canAssessStage).toBe(false);
  });

  it("uses one 5-minute skew allowance: +5 min is current, +5 min + 1 ms is Stale", () => {
    expect(CAPTURE_FUTURE_SKEW_MS).toBe(5 * 60_000);
    expect(MANUAL_SNAPSHOT_FUTURE_SKEW_MS).toBe(CAPTURE_FUTURE_SKEW_MS);
    const view = (aheadMs: number) =>
      buildPlantTentEnvironmentView(
        selectPlantCurrentEnvironmentRows(
          capture("edge", "live", -aheadMs, { temp: 24, rh: 55 }),
          [],
        ),
        NOW_MS,
        "celsius",
      );
    expect(view(30_000).stale).toBe(false);
    expect(view(CAPTURE_FUTURE_SKEW_MS).stale).toBe(false);
    expect(view(CAPTURE_FUTURE_SKEW_MS).canAssessStage).toBe(true);
    expect(view(CAPTURE_FUTURE_SKEW_MS + 1).stale).toBe(true);
    expect(view(CAPTURE_FUTURE_SKEW_MS + 1).canAssessStage).toBe(false);
  });

  it.each([
    [3, false],
    [6, true],
    [60, true],
  ])(
    "a live capture %i min ahead: plant page and Dashboard tent card agree (stale=%s)",
    (minutes, stale) => {
      const rows = capture("ahead", "live", -minutes * 60_000, { temp: 24, rh: 55 });
      const plant = buildPlantTentEnvironmentView(
        selectPlantCurrentEnvironmentRows(rows, []),
        NOW_MS,
        "celsius",
      );
      const dashboard = buildTentSnapshotView(
        selectDashboardSensorEvidenceRows(rows),
        "veg",
        NOW_MS,
        { staleBeyondFutureSkew: true },
      );
      expect(plant.stale).toBe(stale);
      expect(dashboard.stale).toBe(stale);
    },
  );

  it("still finds the CSV capture behind 60 newer simulated captures in the tent window", () => {
    // 60 captures x 2 metrics = 120 simulated rows, newest first, then the CSV.
    const sims = Array.from({ length: 60 }, (_, i) =>
      capture(`sim${i}`, "sim", (i + 1) * 60_000, { temp: 30, rh: 20 }),
    ).flat();
    const window = [...sims, ...CSV_10D].slice(0, TENT_SENSOR_READ_WINDOW);
    const view = buildPlantTentEnvironmentView(
      selectPlantCurrentEnvironmentRows(window, []),
      NOW_MS,
      "celsius",
    );
    expect(view.capturedAt).toBe(CSV_10D[0].captured_at);
    expect(view.sourceLabel).toBe("CSV import");
    expect(view.stale).toBe(true);
  });

  it("does not mutate its inputs and tolerates null reads", () => {
    const input = [...SIM_14H, ...CSV_10D];
    const snapshot = JSON.stringify(input);
    selectPlantCurrentEnvironmentRows(input, null);
    expect(JSON.stringify(input)).toBe(snapshot);
    expect(selectPlantCurrentEnvironmentRows(null, null)).toEqual([]);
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
vi.mock("@/hooks/usePlantAssignedTentAlerts", () => ({
  usePlantAssignedTentAlerts: () => ({ openCount: 0, status: "ok" }),
}));
vi.mock("@/hooks/usePlantAssignedTentActions", () => ({
  usePlantAssignedTentActions: () => ({ rows: [], isLoading: false }),
}));

function mount() {
  return render(
    <MemoryRouter>
      <PlantStatusStrip tentId={TENT} growId="grow-a" />
      <PlantTentEnvironmentPanel tentId={TENT} plantStage="veg" />
    </MemoryRouter>,
  );
}

describe("plant page presenters with a simulated row on the tent", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    state.rows = [];
  });

  it("shows the CSV capture as Stale and lists the simulated row as Simulated history", () => {
    state.rows = [...SIM_14H, ...CSV_10D];
    mount();
    expect(screen.getByTestId("plant-tent-environment-source")).toHaveTextContent("CSV import");
    expect(screen.getByTestId("plant-tent-environment-source")).not.toHaveTextContent("Simulated");
    expect(screen.getByTestId("plant-tent-environment-stale")).toBeVisible();
    expect(screen.getByTestId("plant-tent-environment-captured")).toHaveTextContent("10 days ago");
    expect(screen.getByTestId("plant-tent-environment-metric-temp")).toHaveTextContent("25.0");
    expect(screen.queryByTestId("plant-tent-environment-vpd-stage-hint")).toBeNull();

    const history = screen.getByTestId("plant-tent-environment-recent-history");
    const sources = within(history)
      .getAllByTestId("plant-tent-environment-recent-source")
      .map((el) => el.textContent);
    expect(sources[0]).toBe("Simulated");

    const strip = screen.getByTestId("plant-status-environment");
    expect(strip).toHaveAttribute("data-stale", "true");
    expect(strip).toHaveTextContent("CSV import");
    expect(strip).not.toHaveTextContent("Simulated");
  });

  it("says no verified reading when the tent only has simulated rows", () => {
    state.rows = [...SIM_14H];
    mount();
    expect(
      screen.getByTestId("plant-tent-environment-empty-no-verified-reading"),
    ).toHaveTextContent(PLANT_ENVIRONMENT_NO_VERIFIED_READING_COPY);
    expect(screen.queryByTestId("plant-tent-environment-source")).toBeNull();
    expect(
      within(screen.getByTestId("plant-tent-environment-recent-history")).getAllByTestId(
        "plant-tent-environment-recent-source",
      )[0],
    ).toHaveTextContent("Simulated");
    expect(screen.getByTestId("plant-status-environment")).toHaveAttribute("data-known", "false");
  });
});

/**
 * The options object Dashboard.tsx passes to its one buildTentSnapshotView call,
 * read with comments stripped so a commented-out option does not count. Seat A
 * P2-1 at b7a2f542: removing the opt-in left every test green, because the
 * parity cases above call buildTentSnapshotView themselves.
 */
function dashboardTentSnapshotOptionsSource(source: string): {
  calls: number;
  options: string | null;
} {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const calls = code.match(/\bbuildTentSnapshotView\s*\(/g)?.length ?? 0;
  const callAt = code.search(/\bbuildTentSnapshotView\s*\(/);
  if (callAt < 0) return { calls, options: null };
  const open = code.indexOf("{", callAt);
  if (open < 0) return { calls, options: null };
  let depth = 0;
  for (let i = open; i < code.length; i += 1) {
    if (code[i] === "{") depth += 1;
    if (code[i] === "}") depth -= 1;
    if (depth === 0) return { calls, options: code.slice(open, i + 1) };
  }
  return { calls, options: null };
}

describe("Dashboard tent card opts in to the shared future-skew rule (#3171)", () => {
  const dashboard = readFileSync(resolve(__dirname, "../pages/Dashboard.tsx"), "utf8");

  it("passes staleBeyondFutureSkew: true on its one buildTentSnapshotView call", () => {
    const { calls, options } = dashboardTentSnapshotOptionsSource(dashboard);
    expect(calls).toBe(1);
    expect(options).not.toBeNull();
    expect(options).toMatch(/\bstaleBeyondFutureSkew:\s*true\b/);
  });

  it("does not count a commented-out or missing opt-in", () => {
    const withoutOptIn = dashboard.replace(/^\s*staleBeyondFutureSkew: true,\n/m, "");
    expect(withoutOptIn).not.toBe(dashboard);
    expect(dashboardTentSnapshotOptionsSource(withoutOptIn).options).not.toMatch(
      /\bstaleBeyondFutureSkew:\s*true\b/,
    );
    const commentedOut = dashboard.replace(
      /^(\s*)staleBeyondFutureSkew: true,$/m,
      "$1// staleBeyondFutureSkew: true,",
    );
    expect(dashboardTentSnapshotOptionsSource(commentedOut).options).not.toMatch(
      /\bstaleBeyondFutureSkew:\s*true\b/,
    );
  });
});
