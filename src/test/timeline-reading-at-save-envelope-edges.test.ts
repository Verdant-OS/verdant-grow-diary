import { describe, expect, it } from "vitest";
import { buildTimelineEvidenceDetailViewModel } from "@/lib/timelineEvidenceDetailViewModel";
import { TimelineQuickLogEnvironmentSnapshotReadback } from "@/lib/timelineQuickLogEnvironmentSnapshotReadback";
import {
  describeReadingAtSave,
  savedEnvelopeExportSourceLabel,
} from "@/lib/timelineReadingAtSaveRules";

/**
 * Copilot review 6264503719 on #3234 at 9b3f5160: edge cases where the drawer
 * or the export disagreed with the card for a saved envelope. Synthetic
 * fixtures only; all times UTC.
 */

const NOW_MS = Date.parse("2026-12-09T12:00:00.000Z");
const NOTE_AT = "2026-12-09T12:00:00.000Z";

function envelope(
  source: string,
  metrics: Record<string, number | null>,
  topLevel: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    sensor_snapshot_id: "snap-1",
    tent_id: "tent-1",
    captured_at: "2026-12-09T11:48:00.000Z",
    age_minutes: 12,
    source,
    confidence: null,
    freshness: "fresh",
    status: "fresh_live",
    badge_label: "fixture",
    metrics: {
      temp_f: null,
      humidity_pct: null,
      vpd_kpa: null,
      soil_moisture_pct: null,
      co2_ppm: null,
      ...metrics,
    },
    warnings: [],
    ...topLevel,
  };
}

function drawerSensor(sensor: Record<string, unknown>) {
  const vm = buildTimelineEvidenceDetailViewModel(
    {
      id: "entry-1",
      note: "Checked the tent.",
      entry_at: NOTE_AT,
      details: { event_type: "observation", sensor },
    },
    { nowMs: NOW_MS },
  );
  if (!vm || !vm.sensor) throw new Error("expected a sensor summary");
  return vm.sensor;
}

describe("drawer reads every projected envelope value", () => {
  it("shows soil moisture saved under metrics", () => {
    expect(drawerSensor(envelope("live", { soil_moisture_pct: 40 })).soilPercent).toBe(40);
  });

  it("keeps a valid 40°F reading at the boundary instead of dropping it", () => {
    const sensor = drawerSensor(envelope("live", { temp_f: 40, humidity_pct: 55 }));
    expect(sensor.tempC).not.toBeNull();
    expect(sensor.tempC as number).toBeCloseTo(4.444, 2);
  });

  it("keeps a nested temperature when a top-level value stopped the projection from copying", () => {
    // Top-level temp_f already present, so the projection returns the same object.
    const sensor = drawerSensor(envelope("live", { temp_f: 75 }, { temp_f: 72 }));
    expect(sensor.tempC as number).toBeCloseTo(22.222, 2);
  });

  it("still ignores temp_f on a flat, non-envelope row", () => {
    const vm = buildTimelineEvidenceDetailViewModel(
      {
        id: "entry-flat",
        note: "Flat row.",
        entry_at: NOTE_AT,
        details: {
          event_type: "observation",
          sensor: { source: "manual", captured_at: "2026-12-09T11:48:00.000Z", temp_f: 72, rh: 50 },
        },
      },
      { nowMs: NOW_MS },
    );
    expect(vm?.sensor?.tempC ?? null).toBeNull();
  });
});

describe("export names the source of a fenced envelope", () => {
  const line = (sensor: Record<string, unknown>) =>
    TimelineQuickLogEnvironmentSnapshotReadback.pdfReadingLine({ sensor });

  it("labels a demo envelope as demo", () => {
    const text = line(envelope("demo", { temp_f: 75, humidity_pct: 55 }));
    expect(text).toContain("Source: demo");
    expect(text).not.toMatch(/^Reading at save/);
  });

  it("labels a live alias the persisted rule fences as invalid", () => {
    expect(line(envelope("ecowitt", { temp_f: 75, humidity_pct: 55 }))).toContain(
      "Source: invalid",
    );
  });

  it("keeps the Reading at save prefix for a canonical live envelope and adds no second label", () => {
    const text = line(envelope("live", { temp_f: 75, humidity_pct: 55 }));
    expect(text).toMatch(/^Reading at save: /);
    expect(text).not.toContain("Source:");
  });

  it("adds nothing for manual and CSV envelopes", () => {
    expect(savedEnvelopeExportSourceLabel(envelope("manual", { temp_f: 75 }))).toBeNull();
    expect(savedEnvelopeExportSourceLabel(envelope("csv", { temp_f: 75 }))).toBeNull();
  });

  it("adds nothing for a flat, non-envelope row", () => {
    expect(
      savedEnvelopeExportSourceLabel({ source: "demo", captured_at: NOTE_AT, temp_f: 75 }),
    ).toBeNull();
  });
});

describe("caption counts top-level values as saved values", () => {
  it("does not say 'no values' when only a top-level value is present", () => {
    const caption = describeReadingAtSave({
      sensor: envelope("live", {}, { temp_f: 72 }),
      noteAt: NOTE_AT,
    });
    expect(caption?.hasValues).toBe(true);
  });

  it("still says 'no values' when nothing is saved anywhere", () => {
    const caption = describeReadingAtSave({ sensor: envelope("live", {}), noteAt: NOTE_AT });
    expect(caption?.hasValues).toBe(false);
  });
});

/**
 * Copilot review 6272003937 on #3234 at 7c434724: a saved envelope's soil
 * moisture is now read, so a stuck 0% or 100% probe must warn and must not
 * count as support for the current context. Synthetic fixtures only.
 */
describe("envelope soil moisture stuck at 0% or 100%", () => {
  it("control: a normal manual envelope reading still supports the current context", () => {
    const sensor = drawerSensor(envelope("manual", { humidity_pct: 55, soil_moisture_pct: 40 }));
    expect(sensor.warnings).toEqual([]);
    expect(sensor.canSupportCurrentContext).toBe(true);
  });

  it.each([0, 100])("warns on %d%% and stops it supporting the current context", (value) => {
    const sensor = drawerSensor(envelope("manual", { humidity_pct: 55, soil_moisture_pct: value }));
    expect(sensor.soilPercent).toBe(value);
    expect(sensor.warnings).toContain("Soil moisture stuck — review this reading.");
    expect(sensor.canSupportCurrentContext).toBe(false);
  });

  it("does not warn just inside the stuck values", () => {
    for (const value of [0.5, 99.5]) {
      const sensor = drawerSensor(
        envelope("manual", { humidity_pct: 55, soil_moisture_pct: value }),
      );
      expect(sensor.warnings).not.toContain("Soil moisture stuck — review this reading.");
    }
  });

  it("leaves a flat, non-envelope soil reading as it was", () => {
    const vm = buildTimelineEvidenceDetailViewModel(
      {
        id: "entry-flat-soil",
        note: "Flat row.",
        entry_at: NOTE_AT,
        details: {
          event_type: "observation",
          sensor: { source: "manual", captured_at: "2026-12-09T11:48:00.000Z", rh: 50, soil: 100 },
        },
      },
      { nowMs: NOW_MS },
    );
    expect(vm?.sensor?.warnings ?? []).not.toContain("Soil moisture stuck — review this reading.");
  });
});

/**
 * Seat A review 6272135553 on #3234 at 76bdad77 (P2): on a mixed envelope the
 * drawer, the card and the export must show the same value. The projection
 * lets a top-level alias win, so the drawer reads the same keys as the card
 * (whose chips also build the export line). Synthetic fixtures only.
 */
describe("drawer, card and export agree on a mixed envelope", () => {
  const exportLine = (sensor: Record<string, unknown>) =>
    TimelineQuickLogEnvironmentSnapshotReadback.pdfReadingLine({ sensor });

  it.each([
    ["humidity", { humidity_pct: 55 }, { humidity_percent: 54 }, "rhPercent", 54, "RH 54%"],
    ["soil", { soil_moisture_pct: 40 }, { swc: 39 }, "soilPercent", 39, "Soil 39%"],
    ["CO2", { co2_ppm: 800 }, { co2Ppm: 790 }, "co2Ppm", 790, "CO₂ 790 ppm"],
  ] as const)(
    "shows the top-level %s alias in every reader",
    (_label, metrics, topLevel, field, expected, exportText) => {
      const sensor = envelope("live", { ...metrics }, { ...topLevel });
      expect(drawerSensor(sensor)[field]).toBe(expected);
      expect(exportLine(sensor)).toContain(exportText);
    },
  );

  it("shows a top-level temperature_c over a nested temp_f in every reader", () => {
    const sensor = envelope("live", { temp_f: 77 }, { temperature_c: 24 });
    expect(drawerSensor(sensor).tempC as number).toBeCloseTo(24, 2);
    expect(exportLine(sensor)).toContain("Temp 75.2°F");
  });

  it("shows the nested value in every reader when no alias was saved", () => {
    const sensor = envelope("live", { temp_f: 77, humidity_pct: 55 });
    const drawer = drawerSensor(sensor);
    expect(drawer.tempC as number).toBeCloseTo(25, 2);
    expect(drawer.rhPercent).toBe(55);
    expect(exportLine(sensor)).toContain("Temp 77°F, RH 55%");
  });

  it("still lets a top-level value win when the drawer already read it", () => {
    const sensor = envelope("live", { humidity_pct: 55 }, { rh: 50 });
    expect(drawerSensor(sensor).rhPercent).toBe(50);
    expect(exportLine(sensor)).toContain("RH 50%");
  });
});

/**
 * Copilot review 6272108318 on #3234 at 76bdad77: converting the envelope's
 * Fahrenheit value lost the card's Celsius-entered-as-Fahrenheit caution.
 * The drawer keeps the reading but warns on the stored °F value.
 */
describe("envelope Fahrenheit that looks like Celsius", () => {
  const WARNING = "Air temp 40°F looks like a Celsius reading entered in the Fahrenheit field.";

  it("keeps a 40°F manual reading but warns and stops it supporting the current context", () => {
    const sensor = drawerSensor(envelope("manual", { temp_f: 40, humidity_pct: 55 }));
    expect(sensor.tempC as number).toBeCloseTo(4.444, 2);
    expect(sensor.warnings).toContain(WARNING);
    expect(sensor.canSupportCurrentContext).toBe(false);
  });

  it("warns at the 45°F limit and not just above it", () => {
    const at = drawerSensor(envelope("manual", { temp_f: 45, humidity_pct: 55 }));
    expect(at.warnings.some((w) => w.includes("looks like a Celsius reading"))).toBe(true);
    const above = drawerSensor(envelope("manual", { temp_f: 45.5, humidity_pct: 55 }));
    expect(above.warnings).toEqual([]);
    expect(above.canSupportCurrentContext).toBe(true);
  });

  it("does not warn when a saved Celsius value is the one shown", () => {
    const sensor = drawerSensor(
      envelope("manual", { temp_f: 40, humidity_pct: 55 }, { temperature_c: 24 }),
    );
    expect(sensor.warnings).not.toContain(WARNING);
    expect(sensor.tempC as number).toBeCloseTo(24, 2);
  });
});
