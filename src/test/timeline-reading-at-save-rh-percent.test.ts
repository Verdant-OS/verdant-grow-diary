import { describe, expect, it } from "vitest";
import { buildTimelineEvidenceDetailViewModel } from "@/lib/timelineEvidenceDetailViewModel";
import { buildTimelineSensorSnapshotViewModel } from "@/lib/timelineSensorSnapshotViewModel";
import { projectSavedSensorEnvelope } from "@/lib/timelineReadingAtSaveRules";

/**
 * Copilot review 6272003937 on #3234 at 7c434724: a top-level `rh_percent`
 * was replaced on the card and in the drawer by projected
 * `metrics.humidity_pct`. The chip view model does not read `rh_percent`,
 * so the projection lifts that value onto `rh` and does not copy the nested
 * humidity. Flat rows stay untouched. Synthetic fixtures only.
 */

const NOW_MS = Date.parse("2026-12-09T12:00:00.000Z");
const NOTE_AT = "2026-12-09T12:00:00.000Z";

function envelope(
  metrics: Record<string, number | null>,
  topLevel: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    sensor_snapshot_id: "snap-1",
    tent_id: "tent-1",
    captured_at: "2026-12-09T11:48:00.000Z",
    age_minutes: 12,
    source: "live",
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

function drawerRh(sensor: Record<string, unknown>): number | null {
  const vm = buildTimelineEvidenceDetailViewModel(
    {
      id: "entry-1",
      note: "Checked the tent.",
      entry_at: NOTE_AT,
      details: { event_type: "observation", sensor },
    },
    { nowMs: NOW_MS },
  );
  return vm?.sensor?.rhPercent ?? null;
}

describe("top-level rh_percent is not replaced by nested humidity", () => {
  it("keeps rh_percent on the drawer and the card", () => {
    const raw = envelope({ humidity_pct: 60 }, { rh_percent: 55 });
    expect(drawerRh(raw)).toBe(55);

    const projected = projectSavedSensorEnvelope(raw);
    expect(projected.rh).toBe(55);
    expect(projected.rh_percent).toBe(55);

    const vm = buildTimelineSensorSnapshotViewModel(projected);
    expect(vm.kind).toBe("chips");
    if (vm.kind !== "chips") return;
    expect(vm.chips.find((chip) => chip.metric === "rh")?.value).toBe(55);
  });

  it("lifts rh_percent onto rh when the envelope humidity is null", () => {
    const raw = envelope({}, { rh_percent: 55 });
    expect(projectSavedSensorEnvelope(raw).rh).toBe(55);
    expect(drawerRh(raw)).toBe(55);
  });

  it("does not let rh_percent replace a chip-read humidity alias", () => {
    const raw = envelope({ humidity_pct: 60 }, { humidity_percent: 54, rh_percent: 55 });
    const projected = projectSavedSensorEnvelope(raw);
    expect(projected.rh).toBeUndefined();
    expect(projected.humidity_percent).toBe(54);
  });

  it("does not rewrite a flat row that only has rh_percent", () => {
    const flat = { source: "manual", rh_percent: 55 };
    expect(projectSavedSensorEnvelope(flat)).toBe(flat);
  });
});
