/**
 * Timeline evidence drawer, mounted: how a reading saved with a Quick Log
 * note is shown (#3234 follow-up, Seat A P3 at c1c33c0b). The view-model
 * tests pin the values; this pins the drawer's own markup:
 *  - the "Reading at save" badge (with its description as the title) in place
 *    of the source badge, and the "Taken N min before this note" caption;
 *  - the temperature chip rounds to one decimal in both units, from the
 *    canonical °C, converting once;
 *  - a °C/°F mismatch shows its warning and no temperature chip.
 *
 * Synthetic fixtures only. Times are UTC instants.
 */
import { afterEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import TimelineEvidenceDetailDrawer from "@/components/TimelineEvidenceDetailDrawer";
import {
  buildSensorSnapshot,
  buildSensorSnapshotSavePayload,
  type RawSensorRow,
} from "@/lib/latestSensorSnapshotRules";
import { persistedSensorSourceLabel } from "@/lib/quickLogSnapshotStripAdapter";
import {
  clearTemperatureUnitPreference,
  saveTemperatureUnitPreference,
} from "@/lib/temperatureUnitPreference";
import { buildTimelineEvidenceDetailViewModel } from "@/lib/timelineEvidenceDetailViewModel";
import {
  READING_AT_SAVE_DESCRIPTION,
  READING_AT_SAVE_LABEL,
} from "@/lib/timelineReadingAtSaveRules";

const NOW = new Date("2026-12-09T12:00:00.000Z");
const CAPTURED = "2026-12-09T11:48:00.000Z";
const NOTE_AT = "2026-12-09T12:00:00.000Z";

function row(metric: string, value: number): RawSensorRow {
  return {
    id: metric,
    tent_id: "tent-1",
    metric,
    value,
    source: "live",
    quality: "ok",
    captured_at: CAPTURED,
    ts: CAPTURED,
    created_at: CAPTURED,
    raw_payload: null,
  } as RawSensorRow;
}

function savedEnvelope(topLevel: Record<string, unknown> = {}): Record<string, unknown> {
  const snapshot = buildSensorSnapshot(
    [row("temperature_c", 25), row("humidity_pct", 61), row("vpd_kpa", 1.18)],
    { tentId: "tent-1", now: NOW },
  );
  const envelope = buildSensorSnapshotSavePayload({
    ...snapshot,
    source: persistedSensorSourceLabel(snapshot.source) as typeof snapshot.source,
  });
  if (!envelope) throw new Error("fixture envelope did not build");
  return { ...(envelope as unknown as Record<string, unknown>), ...topLevel };
}

function renderDrawer(sensor: Record<string, unknown>) {
  const viewModel = buildTimelineEvidenceDetailViewModel(
    {
      id: "entry-1",
      note: "Synthetic reading-at-save note",
      entry_at: NOTE_AT,
      details: { event_type: "observation", sensor },
    },
    { nowMs: NOW.getTime() },
  );
  render(<TimelineEvidenceDetailDrawer viewModel={viewModel} open onClose={() => {}} />);
  return screen.getByTestId("timeline-evidence-drawer-sensor");
}

afterEach(() => {
  clearTemperatureUnitPreference();
});

describe("drawer: a reading saved with the note", () => {
  it("shows the Reading at save badge with its description, not a source badge", () => {
    const section = renderDrawer(savedEnvelope());
    const badge = within(section).getByTestId("timeline-evidence-drawer-reading-at-save-badge");
    expect(badge.textContent).toBe(READING_AT_SAVE_LABEL);
    expect(badge.getAttribute("title")).toBe(READING_AT_SAVE_DESCRIPTION);
    expect(within(section).queryByTestId(/^timeline-sensor-source-badge-/)).toBeNull();
  });

  it("shows how long before the note the reading was taken", () => {
    const section = renderDrawer(savedEnvelope());
    const caption = within(section).getByTestId("timeline-evidence-drawer-reading-at-save-caption");
    expect(caption.textContent).toBe("Taken 12 min before this note");
  });
});

describe("drawer: temperature chip rounding", () => {
  it("rounds a Celsius reading to one decimal", () => {
    saveTemperatureUnitPreference("celsius");
    const section = renderDrawer(savedEnvelope({ temp_c: 24.37 }));
    expect(within(section).getByText("24.4°C")).toBeTruthy();
  });

  it("converts once and rounds to one decimal in Fahrenheit", () => {
    saveTemperatureUnitPreference("fahrenheit");
    // 24.37 °C is 75.866 °F.
    const section = renderDrawer(savedEnvelope({ temp_c: 24.37 }));
    expect(within(section).getByText("75.9°F")).toBeTruthy();
  });

  it("shows the envelope's nested °F reading as saved", () => {
    saveTemperatureUnitPreference("fahrenheit");
    const section = renderDrawer(savedEnvelope());
    expect(within(section).getByText("77.0°F")).toBeTruthy();
  });
});

describe("drawer: disagreeing °C and °F", () => {
  it("shows the warning and no temperature chip", () => {
    saveTemperatureUnitPreference("celsius");
    const section = renderDrawer(savedEnvelope({ temp_c: 24, temp_f: 100 }));
    const cautions = within(section).getByRole("list", { name: "Sensor evidence cautions" });
    expect(cautions.textContent).toContain(
      "Air temperature °F and °C fields do not match; the reading was not shown.",
    );
    expect(within(section).queryByText(/°C$/)).toBeNull();
    expect(within(section).queryByText(/°F$/)).toBeNull();
    expect(within(section).getByText("61% RH")).toBeTruthy();
  });
});
