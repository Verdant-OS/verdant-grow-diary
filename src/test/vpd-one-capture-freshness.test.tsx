/**
 * One VPD and one freshness label per capture (#3134).
 *
 * QA on production: a Quick Log manual reading of 77°F / 55% with VPD left
 * blank, on a tent whose last sensor capture (also 77°F / 55%, stored VPD
 * 1.43) was 29 days old.
 *
 * - Dashboard: the tent panel graded its VPD from the sensor rows alone, so it
 *   showed the 29-day-old VPD ("Stale · Manual reading · 29d ago") beside the
 *   fresh Quick Log temperature and RH, and the field notebook card said VPD
 *   "Missing". The panel's canonical VPD now reads the rows the panel shows.
 * - Tents list: a calculated companion appeared beside a VPD from a newer
 *   capture, worked out from the card's older temperature and RH, so one fresh
 *   reading showed a second VPD labelled "Stale". The companion now sits only
 *   beside the latest cohort's own stored VPD.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import TentEnvironmentSnapshotStrip from "@/components/TentEnvironmentSnapshotStrip";
import {
  buildTentSnapshotView,
  type BuildTentSnapshotInput,
} from "@/lib/dashboardEnvironmentSnapshotViewModel";
import { selectDashboardTentSnapshotRows } from "@/lib/dashboardTentSnapshotRowsRules";
import { buildFieldNotebookReadingsByTent } from "@/lib/fieldNotebookReadingSlotsRules";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import { sensorReadingFromQuickLogEnvironmentRow } from "@/lib/sensorsQuickLogManualSeriesRules";
import { tentsListCalculatedVpd, tentsListCanonicalVpd } from "@/lib/tentsListVpdRules";

const TENT = "11111111-1111-4111-8111-111111111111";
const NOW_ISO = "2026-11-29T12:47:00.000Z";
const NOW_MS = Date.parse(NOW_ISO);
const DAY_MS = 24 * 60 * 60 * 1000;
const OLD_AT = new Date(NOW_MS - 29 * DAY_MS).toISOString();
const FRESH_AT = new Date(NOW_MS - 37_000).toISOString();
const F77_IN_C = 25;

function oldSensorCapture() {
  return [
    ["temperature_c", F77_IN_C],
    ["humidity_pct", 55],
    ["vpd_kpa", 1.43],
  ].map(([metric, value]) => ({
    id: `s-${metric}`,
    tent_id: TENT,
    metric: metric as string,
    value: value as number,
    ts: OLD_AT,
    captured_at: OLD_AT,
    source: "manual",
    quality: "ok",
    raw_payload: null,
  }));
}

function freshQuickLogReading() {
  const reading = sensorReadingFromQuickLogEnvironmentRow(
    {
      id: "env-fresh",
      plant_id: null,
      tent_id: TENT,
      occurred_at: FRESH_AT,
      event_type: "environment",
      source: "manual",
      environment: { temperature_c: F77_IN_C, humidity_pct: 55, vpd_kpa: null },
    },
    new Date(NOW_MS),
  );
  if (!reading) throw new Error("fixture did not project");
  return reading;
}

/** The Dashboard tent panel's view, as `tentPanelSnapshotView` builds it. */
function dashboardPanelView() {
  const snapRows = selectDashboardTentSnapshotRows({
    sensorRows: oldSensorCapture(),
    quickLogManuals: [freshQuickLogReading()],
    tentId: TENT,
    nowMs: NOW_MS,
  }) as BuildTentSnapshotInput[];
  return buildTentSnapshotView(snapRows, "veg", NOW_MS, {
    temperatureUnit: "fahrenheit",
    canonicalVpd: tentsListCanonicalVpd(snapRows, TENT, NOW_MS, {
      status: "idle",
      snapshot: null,
    }),
  });
}

afterEach(cleanup);

describe("Dashboard tent panel after a fresh Quick Log reading (#3134)", () => {
  it("grades the VPD with the fresh capture, never the 29-day-old one", () => {
    const vpd = dashboardPanelView().metrics.find((metric) => metric.key === "vpd");
    expect(vpd).toMatchObject({ display: "1.43", status: "ok", origin: "calculated" });
    expect(vpd?.statusLabel ?? null).toBeNull();
  });

  it("gives the field notebook card the same VPD instead of Missing", () => {
    const slots = buildFieldNotebookReadingsByTent(
      [{ tentId: TENT, view: dashboardPanelView() }],
      NOW_MS,
    )[TENT];
    expect(slots.map((slot) => slot.label)).toEqual(["TEMP", "RH", "VPD"]);
    expect(slots.find((slot) => slot.label === "VPD")?.value).toBe("1.43 kPa");
  });
});

describe("Tents list after a fresh Quick Log reading (#3134)", () => {
  const quickLogSnapshot: SensorSnapshot = {
    ...EMPTY_SNAPSHOT,
    source: "manual",
    diary_evidence_ref: { id: "quick-log-entry-1", entry_at: FRESH_AT },
    ts: FRESH_AT,
    temp: F77_IN_C,
    rh: 55,
    vpd: 1.43,
    tent_id: TENT,
  };

  function renderStrip() {
    render(
      <TentEnvironmentSnapshotStrip
        tentId={TENT}
        tonightSnapshot={{ status: "ok", snapshot: quickLogSnapshot }}
        stage="veg"
        sensorRows={oldSensorCapture()}
        sensorStatus="success"
        now={NOW_MS}
        temperatureUnit="fahrenheit"
        manualCards={[]}
        manualStatus="success"
      />,
    );
  }

  it("shows one VPD for the fresh capture, with no stale calculated companion", () => {
    renderStrip();
    expect(screen.getByTestId(`tents-list-metric-${TENT}-vpd`)).toHaveTextContent("1.43");
    expect(screen.queryByTestId(`tents-list-vpd-calculated-${TENT}`)).toBeNull();
  });

  it("calculates nothing beside a VPD from another capture", () => {
    const rows = oldSensorCapture();
    const view = buildTentSnapshotView(rows, "veg", NOW_MS, {
      canonicalVpd: tentsListCanonicalVpd(rows, TENT, NOW_MS, {
        status: "ok",
        snapshot: quickLogSnapshot,
      }),
    });
    expect(view.metrics.find((metric) => metric.key === "vpd")?.origin).toBe("stored");
    expect(tentsListCalculatedVpd(view, rows, "veg")).toBeNull();
  });
});
