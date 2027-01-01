/**
 * The one-word answer on the Dashboard tiles: which readings carry a number
 * that may be compared, and what a grower sees before and after a tap.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DashboardRedesignSurface from "@/components/DashboardRedesignSurface";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import type { DashboardVerdictContext } from "@/lib/dashboardReadingVerdictRules";
import {
  buildTentSnapshotView,
  type BuildTentSnapshotInput,
} from "@/lib/dashboardEnvironmentSnapshotViewModel";
import { fieldNotebookReadingSlotsFromSnapshot } from "@/lib/fieldNotebookReadingSlotsRules";
import { MemoryRouter } from "@/lib/react-router-compat";

const NOW_MS = Date.parse("2026-12-30T18:00:00.000Z");
const MINUTE_MS = 60_000;

function rows(
  source: string,
  minutesAgo: number,
  values: { temperature_c?: number; humidity_pct?: number; vpd_kpa?: number },
): BuildTentSnapshotInput[] {
  const at = new Date(NOW_MS - minutesAgo * MINUTE_MS).toISOString();
  return Object.entries(values).map(([metric, value]) => ({
    ts: at,
    captured_at: at,
    metric,
    value,
    source,
    quality: "ok",
    tent_id: "tent-a",
  })) as BuildTentSnapshotInput[];
}

function slotsFor(input: BuildTentSnapshotInput[], includeGradingValues = true) {
  return fieldNotebookReadingSlotsFromSnapshot(
    buildTentSnapshotView(input, "flower", NOW_MS, { includeGradingValues }),
    NOW_MS,
  );
}

const CLIMATE = { temperature_c: 24.04, humidity_pct: 61.6, vpd_kpa: 1.15 };

const TENTS = [
  { id: "tent-a", name: "Tent A", growId: "grow-a", growName: "Grow A", stage: "flower" },
  { id: "tent-b", name: "Tent B", growId: "grow-b", growName: "Grow B", stage: "veg" },
];

const CONTEXT: DashboardVerdictContext = {
  targetsGrowId: "grow-a",
  targets: null,
  stageByTentId: { "tent-a": "flower", "tent-b": "veg" },
  temperatureUnit: "fahrenheit",
};

function renderSurface(
  input: BuildTentSnapshotInput[],
  verdictContext: DashboardVerdictContext | null = CONTEXT,
) {
  render(
    <MemoryRouter>
      <DashboardRedesignSurface
        tents={TENTS}
        changeTents={TENTS}
        plants={[]}
        readingsByTent={{ "tent-a": slotsFor(input), "tent-b": slotsFor(input) }}
        verdictContext={verdictContext}
        recent={[]}
        alerts={[]}
        pending={[]}
        weekLabel="week 5"
        growName="Grow A"
        timelineHref="/timeline"
        sensorsHref="/sensors"
        manualHref="/sensors#manual-reading"
        csvHref="/sensors#csv-import"
        alertsHref="/alerts"
        actionsHref="/actions"
        doctorHref="/doctor"
        confirmation={null}
        onSave={vi.fn(async () => true)}
        onOpenFeed={vi.fn()}
        onOpenExistingLog={vi.fn()}
      />
    </MemoryRouter>,
  );
}

describe("numbers that may be compared with a target", () => {
  it.each(["live", "manual"])("passes the unrounded number of a fresh %s reading", (source) => {
    expect(
      slotsFor(rows(source, 2, CLIMATE)).map((slot) => [slot.label, slot.gradingValue]),
    ).toEqual([
      ["TEMP", 24.04],
      ["RH", 61.6],
      ["VPD", 1.15],
    ]);
  });

  it("passes no number for a CSV, demo or stale reading", () => {
    for (const input of [
      rows("csv", 2, CLIMATE),
      rows("demo", 2, CLIMATE),
      rows("live", 60, CLIMATE),
    ]) {
      const slots = slotsFor(input);
      expect(slots.length).toBeGreaterThan(0);
      expect(slots.every((slot) => slot.gradingValue === undefined)).toBe(true);
    }
  });

  it("adds nothing for callers that do not ask", () => {
    expect(slotsFor(rows("live", 2, CLIMATE), false).every((s) => !("gradingValue" in s))).toBe(
      true,
    );
  });
});

describe("the word on the tile", () => {
  it("shows one word per climate tile with no tap, and the target after a tap", () => {
    renderSurface(rows("live", 2, CLIMATE));
    const high = screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.verdictHigh });
    expect(
      screen.getAllByRole("button", { name: DASHBOARD_REDESIGN_COPY.verdictInRange }),
    ).toHaveLength(2);
    expect(high).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("Flower target 40 to 55%")).not.toBeVisible();
    fireEvent.click(high);
    expect(high).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Flower target 40 to 55%")).toBeVisible();
    fireEvent.click(high);
    expect(screen.getByText("Flower target 40 to 55%")).not.toBeVisible();
  });

  it("shows no word before the targets have loaded", () => {
    renderSurface(rows("live", 2, CLIMATE), null);
    expect(screen.queryByRole("button", { name: DASHBOARD_REDESIGN_COPY.verdictHigh })).toBeNull();
  });

  it("drops the words when the grower switches to a tent in another grow", () => {
    renderSurface(rows("live", 2, CLIMATE));
    fireEvent.click(screen.getByRole("tab", { name: "Tent B" }));
    for (const word of [
      DASHBOARD_REDESIGN_COPY.verdictHigh,
      DASHBOARD_REDESIGN_COPY.verdictLow,
      DASHBOARD_REDESIGN_COPY.verdictInRange,
    ]) {
      expect(screen.queryByRole("button", { name: word })).toBeNull();
    }
  });

  it("shows no word on a stale reading", () => {
    renderSurface(rows("live", 60, CLIMATE));
    expect(screen.queryByRole("button", { name: DASHBOARD_REDESIGN_COPY.verdictHigh })).toBeNull();
  });
});
