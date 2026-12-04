/**
 * #3196: the tent page's current reading uses the Dashboard's source policy.
 *
 * `selectCurrentStateSourceRows` keeps the rows whose source the Dashboard and
 * the plant page accept as evidence (#3171: live, pi_bridge, manual, csv) plus
 * explicit stale/invalid downgrades, and drops simulated, demo, unknown-source
 * and diagnostic rows. Unlike `selectDashboardSensorEvidenceRows`, a quality
 * flag keeps the row, so the tent page can still label a rejected capture.
 */
import { describe, expect, it } from "vitest";
import {
  selectCurrentStateSourceRows,
  selectDashboardSensorEvidenceRows,
} from "@/lib/dashboardSensorEvidenceRules";
import { tentEnvironmentHeaderVisible } from "@/lib/tentSensorStripRules";

const AT = "2026-12-04T20:50:00.000Z";

interface Row {
  id: string;
  source: string | null;
  quality?: string | null;
  raw_payload?: unknown;
}

function row(id: string, source: string | null, extra: Partial<Row> = {}): Row {
  return { id, source, quality: "ok", raw_payload: { captured_at: AT }, ...extra };
}

const DIAGNOSTIC_PAYLOAD = {
  vendor: "ecowitt_windows_testbench",
  metadata: { confidence: "test", verdant_source: "live" },
};

describe("selectCurrentStateSourceRows (#3196)", () => {
  it("drops simulated, demo, unknown and missing sources", () => {
    const rows = [
      row("sim", "sim"),
      row("sim-upper", " SIM "),
      row("demo", "demo"),
      row("unknown", "home_assistant"),
      row("blank", ""),
      row("null", null),
    ];
    expect(selectCurrentStateSourceRows(rows)).toEqual([]);
  });

  it("keeps every source the Dashboard admits, in the given order", () => {
    const rows = [
      row("csv", "csv"),
      row("live", "live"),
      row("manual", "manual"),
      row("bridge", "pi_bridge"),
    ];
    expect(selectCurrentStateSourceRows(rows).map((r) => r.id)).toEqual([
      "csv",
      "live",
      "manual",
      "bridge",
    ]);
  });

  it("keeps a quality-flagged row and an explicit downgrade so the page can label them", () => {
    const rows = [
      row("flagged", "live", { quality: "invalid" }),
      row("degraded", "csv", { quality: "degraded" }),
      row("stale", "stale"),
      row("invalid", "invalid"),
    ];
    expect(selectCurrentStateSourceRows(rows).map((r) => r.id)).toEqual([
      "flagged",
      "degraded",
      "stale",
      "invalid",
    ]);
    // The Dashboard selector drops all four: the difference is quality only.
    expect(selectDashboardSensorEvidenceRows(rows)).toEqual([]);
  });

  it("drops a diagnostic testbench row even when it claims a live source", () => {
    expect(
      selectCurrentStateSourceRows([row("bench", "live", { raw_payload: DIAGNOSTIC_PAYLOAD })]),
    ).toEqual([]);
  });

  it("never drops a row the Dashboard counts as evidence", () => {
    const rows = [
      row("sim", "sim"),
      row("live", "live"),
      row("flagged", "live", { quality: "invalid" }),
      row("csv", "csv", { quality: null }),
      row("demo", "demo"),
    ];
    const kept = new Set(selectCurrentStateSourceRows(rows).map((r) => r.id));
    for (const evidence of selectDashboardSensorEvidenceRows(rows)) {
      expect(kept.has(evidence.id)).toBe(true);
    }
  });

  it("returns an empty list for missing input and never mutates its input", () => {
    expect(selectCurrentStateSourceRows(null)).toEqual([]);
    expect(selectCurrentStateSourceRows(undefined)).toEqual([]);
    const rows = Object.freeze([row("sim", "sim"), row("live", "live")]);
    const before = JSON.stringify(rows);
    selectCurrentStateSourceRows(rows);
    expect(JSON.stringify(rows)).toBe(before);
  });
});

describe("tentEnvironmentHeaderVisible (#3196)", () => {
  const AT_ISO = "2026-12-04T16:22:00.000Z";

  it("shows whenever a current-state sensor reading exists", () => {
    expect(
      tentEnvironmentHeaderVisible({
        currentHasReadings: true,
        anySensorRowsHadReadings: true,
        headerCapturedAt: null,
      }),
    ).toBe(true);
  });

  it("shows a manual fallback's provenance when only simulated rows were dropped", () => {
    expect(
      tentEnvironmentHeaderVisible({
        currentHasReadings: false,
        anySensorRowsHadReadings: true,
        headerCapturedAt: AT_ISO,
      }),
    ).toBe(true);
  });

  it("hides when the dropped rows leave nothing to name", () => {
    expect(
      tentEnvironmentHeaderVisible({
        currentHasReadings: false,
        anySensorRowsHadReadings: true,
        headerCapturedAt: null,
      }),
    ).toBe(false);
    expect(
      tentEnvironmentHeaderVisible({
        currentHasReadings: false,
        anySensorRowsHadReadings: true,
        headerCapturedAt: "not a time",
      }),
    ).toBe(false);
  });

  it("keeps a tent that never had a stored sensor reading header-free, as before", () => {
    expect(
      tentEnvironmentHeaderVisible({
        currentHasReadings: false,
        anySensorRowsHadReadings: false,
        headerCapturedAt: AT_ISO,
      }),
    ).toBe(false);
  });
});
