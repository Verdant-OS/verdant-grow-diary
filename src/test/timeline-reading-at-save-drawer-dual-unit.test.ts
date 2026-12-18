/**
 * Timeline evidence drawer: a saved reading whose °C and °F temperatures
 * disagree (#3234 follow-up). The check came in with the Copilot Autofix
 * commit c1c33c0b on #3234 with no test of its own; Seat A's review at that
 * head asked for one. These pin it in the drawer's view model:
 *  - top-level °C and °F more than 0.6 °C apart: no temperature, and the
 *    warning says why;
 *  - within 0.6 °C (rounding between the two fields): the °C value shows;
 *  - only one unit saved: unchanged, so the envelope's nested °F still converts;
 *  - a top-level °C wins over the nested °F without a comparison, because the
 *    envelope projection lifts a nested metric only when no top-level alias
 *    has a value (the same rule the Timeline card uses);
 *  - the other saved values still show;
 *  - flat rows (not a save envelope) keep their Celsius-only read.
 *
 * Synthetic fixtures only. Times are UTC instants.
 */
import { describe, expect, it } from "vitest";
import {
  buildSensorSnapshot,
  buildSensorSnapshotSavePayload,
  type RawSensorRow,
} from "@/lib/latestSensorSnapshotRules";
import { persistedSensorSourceLabel } from "@/lib/quickLogSnapshotStripAdapter";
import { buildTimelineEvidenceDetailViewModel } from "@/lib/timelineEvidenceDetailViewModel";

const NOW = new Date("2026-12-09T12:00:00.000Z");
const CAPTURED = "2026-12-09T11:48:00.000Z";
const NOTE_AT = "2026-12-09T12:00:00.000Z";
const MISMATCH_WARNING =
  "Air temperature °F and °C fields do not match; the reading was not shown.";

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

/**
 * The envelope Quick Log persists under `details.sensor` (its metrics carry
 * `temp_f: 77`), plus any top-level temperature aliases a save also wrote.
 */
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
  const base = envelope as unknown as Record<string, unknown>;
  const metrics = base.metrics as Record<string, unknown>;
  if (metrics.temp_f !== 77) throw new Error("fixture envelope should carry temp_f 77");
  return { ...base, ...topLevel };
}

function drawerSensor(sensor: Record<string, unknown>) {
  const vm = buildTimelineEvidenceDetailViewModel(
    {
      id: "entry-1",
      note: "Synthetic dual-unit note",
      entry_at: NOTE_AT,
      details: { event_type: "observation", sensor },
    },
    { nowMs: NOW.getTime() },
  );
  if (!vm?.sensor) throw new Error("expected a sensor summary");
  return vm.sensor;
}

describe("a saved reading with disagreeing °C and °F temperatures", () => {
  it("shows no temperature and says why", () => {
    const sensor = drawerSensor(savedEnvelope({ temp_c: 24, temp_f: 100 }));
    expect(sensor.tempC).toBeNull();
    expect(sensor.warnings).toContain(MISMATCH_WARNING);
  });

  it("still shows the reading's other values", () => {
    const sensor = drawerSensor(savedEnvelope({ temp_c: 24, temp_f: 100 }));
    expect(sensor.rhPercent).toBe(61);
    expect(sensor.vpdKpa).toBe(1.18);
    expect(sensor.readingAtSave?.label).toBe("Reading at save");
  });

  it("drops a pair just over 0.6 °C apart", () => {
    // 78.3 °F is 25.72 °C, 0.72 °C from the saved 25 °C.
    const sensor = drawerSensor(savedEnvelope({ temp_c: 25, temp_f: 78.3 }));
    expect(sensor.tempC).toBeNull();
    expect(sensor.warnings).toContain(MISMATCH_WARNING);
  });
});

describe("a saved reading whose °C and °F temperatures agree", () => {
  it("shows the °C value for an exact pair", () => {
    const sensor = drawerSensor(savedEnvelope({ temp_c: 25, temp_f: 77 }));
    expect(sensor.tempC).toBe(25);
    expect(sensor.warnings).not.toContain(MISMATCH_WARNING);
  });

  it("shows the °C value when the fields differ only by rounding", () => {
    // 78.0 °F is 25.56 °C, 0.56 °C from the saved 25 °C.
    const sensor = drawerSensor(savedEnvelope({ temp_c: 25, temp_f: 78 }));
    expect(sensor.tempC).toBe(25);
    expect(sensor.warnings).not.toContain(MISMATCH_WARNING);
  });
});

describe("a saved reading with only one temperature unit", () => {
  it("converts the envelope's nested °F value, as before the check", () => {
    const sensor = drawerSensor(savedEnvelope());
    expect(sensor.tempC).toBe(25);
    expect(sensor.warnings).not.toContain(MISMATCH_WARNING);
  });

  it("lets a top-level °C win over the nested °F, with no comparison", () => {
    // Nested temp_f 77 (25 °C) is not lifted when a top-level alias has a value.
    const sensor = drawerSensor(savedEnvelope({ temp_c: 24 }));
    expect(sensor.tempC).toBe(24);
    expect(sensor.warnings).not.toContain(MISMATCH_WARNING);
  });
});

describe("a flat row that is not a save envelope", () => {
  it("keeps its Celsius-only read, with no mismatch check", () => {
    const sensor = drawerSensor({
      source: "manual",
      captured_at: CAPTURED,
      temp_c: 24,
      temp_f: 100,
    });
    expect(sensor.tempC).toBe(24);
    expect(sensor.warnings).not.toContain(MISMATCH_WARNING);
  });
});
