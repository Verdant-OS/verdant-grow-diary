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
