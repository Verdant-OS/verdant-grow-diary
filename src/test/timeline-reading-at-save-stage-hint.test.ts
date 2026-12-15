import { describe, expect, it } from "vitest";
import {
  buildTimelineCardSensorSnapshotViewModel,
  resolveTimelineCardVpdStageValue,
} from "@/lib/timelineSensorSnapshotViewModel";
import { classifyTimelineSensorSource } from "@/lib/timelineSensorSourceBadgeRules";
import {
  projectSavedSensorEnvelope,
  resolveStageHintSensor,
} from "@/lib/timelineReadingAtSaveRules";

/**
 * Copilot review 6356931766 on #3234 at c1c33c0b (discussion_r4934066547):
 * the card fed the projected envelope into the VPD stage hint. A saved
 * envelope with no stored source gets the card's `manual` fallback, so its
 * nested VPD earned a stage hint while the evidence drawer and the diary
 * export classify the same envelope as invalid. The stage hint now lifts
 * nested metrics only when the envelope stores its own source.
 * Synthetic fixtures only.
 */

const NOW_MS = Date.parse("2026-12-15T12:00:00.000Z");

function envelope(topLevel: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    sensor_snapshot_id: "snap-1",
    tent_id: "tent-1",
    captured_at: "2026-12-15T11:50:00.000Z",
    age_minutes: 10,
    confidence: null,
    freshness: "fresh",
    metrics: {
      temp_f: 77,
      humidity_pct: 55,
      vpd_kpa: 1.2,
      soil_moisture_pct: null,
      co2_ppm: null,
    },
    warnings: [],
    ...topLevel,
  };
}

/** Mirrors the card's stage-hint wiring in Timeline.tsx. */
function cardStageVpd(sensor: Record<string, unknown>, stageSensor: Record<string, unknown>) {
  const chipSensor = projectSavedSensorEnvelope(sensor);
  const { sensorViewModel } = buildTimelineCardSensorSnapshotViewModel(
    { sensor: chipSensor, useManualValidation: false },
    { validateManualCompatibility: true, temperatureUnit: "fahrenheit" },
  );
  const rawSource =
    typeof sensor.source === "string" && sensor.source.trim().length > 0 ? sensor.source : null;
  const badge = classifyTimelineSensorSource({
    rawSource,
    capturedAt: sensor.captured_at as string,
    now: NOW_MS,
    staleMs: 30 * 60 * 1000,
    fallback: "manual",
    context: "persisted_snapshot",
  });
  return resolveTimelineCardVpdStageValue({
    sensor: stageSensor,
    useManualValidation: false,
    sensorViewModel,
    canAssessStage: badge.canAssessStage,
    hasFutureTimestamp: false,
  });
}

describe("Timeline card VPD stage hint for saved envelopes", () => {
  it("gives no stage hint for a source-less envelope (the drawer and export call it invalid)", () => {
    const sensor = envelope();
    const drawerKind = classifyTimelineSensorSource({
      rawSource: null,
      fallback: "invalid",
      context: "persisted_snapshot",
    }).kind;
    expect(drawerKind).toBe("invalid");
    // The regression: the projected envelope would have earned a hint.
    expect(cardStageVpd(sensor, projectSavedSensorEnvelope(sensor))).toBe(1.2);
    expect(cardStageVpd(sensor, resolveStageHintSensor(sensor))).toBeNull();
  });

  it.each([
    ["blank", "   "],
    ["empty", ""],
    ["non-string", 7],
  ])("treats a %s stored source as missing", (_label, source) => {
    const sensor = envelope({ source });
    expect(resolveStageHintSensor(sensor)).toBe(sensor);
    expect(cardStageVpd(sensor, resolveStageHintSensor(sensor))).toBeNull();
  });

  it("keeps the stage hint for an envelope that stores its own manual source", () => {
    const sensor = envelope({ source: "manual" });
    expect(resolveStageHintSensor(sensor)).toEqual(projectSavedSensorEnvelope(sensor));
    expect(cardStageVpd(sensor, resolveStageHintSensor(sensor))).toBe(1.2);
  });

  it("still gives no hint for a stored live source (the persisted live fence)", () => {
    const sensor = envelope({ source: "live" });
    expect(cardStageVpd(sensor, resolveStageHintSensor(sensor))).toBeNull();
  });

  it("returns flat rows and non-envelopes unchanged (same reference)", () => {
    const flat = { source: "manual", vpd_kpa: 1.1 };
    expect(resolveStageHintSensor(flat)).toBe(flat);
    const noCapture = { metrics: { vpd_kpa: 1.2 } };
    expect(resolveStageHintSensor(noCapture)).toBe(noCapture);
    expect(resolveStageHintSensor(undefined)).toBeUndefined();
  });

  it("keeps a flat row's stage hint exactly as before", () => {
    const flat = { source: "manual", captured_at: "2026-12-15T11:50:00.000Z", vpd_kpa: 1.1 };
    expect(cardStageVpd(flat, resolveStageHintSensor(flat))).toBe(1.1);
  });
});

describe("Timeline card wiring", () => {
  it("feeds the stage hint through resolveStageHintSensor, not the chip projection", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(`${process.cwd()}/src/pages/Timeline.tsx`, "utf8");
    const call = src.slice(src.indexOf("const stageVpd = resolveTimelineCardVpdStageValue("));
    const args = call.slice(0, call.indexOf("});"));
    expect(args).toContain("sensor: resolveStageHintSensor(sensor),");
    expect(args).not.toContain("sensor: chipSensor");
  });
});
