import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  resolveTimelineNoSensorBadge,
  TIMELINE_NO_SENSOR_DATA_LABEL,
} from "@/lib/timelineCardSensorPresenceRules";

// The marker #3233's save step writes when a snapshot was in hand but none
// fell inside its attach window.
const noRecent = (windowMinutes?: unknown) => ({
  sensor_context: { status: "no_recent_sensor_data", window_minutes: windowMinutes },
});

describe("resolveTimelineNoSensorBadge", () => {
  it("shows the gray badge with the saved window", () => {
    const badge = resolveTimelineNoSensorBadge({ details: noRecent(60), hasResolvedSensor: false });
    expect(badge?.label).toBe(TIMELINE_NO_SENSOR_DATA_LABEL);
    expect(badge?.label).toBe("No recent sensor data");
    expect(badge?.detail).toBe(
      "No sensor reading from within 60 minutes of this log's time was saved with it.",
    );
  });

  it("says 1 minute, not 1 minutes", () => {
    expect(
      resolveTimelineNoSensorBadge({ details: noRecent(1), hasResolvedSensor: false })?.detail,
    ).toMatch(/within 1 minute of/);
  });

  it.each([undefined, null, 0, -5, 1.5, 100000, "60", Number.NaN])(
    "uses a plain detail when the window is missing or not a sane whole number (%j)",
    (windowMinutes) => {
      expect(
        resolveTimelineNoSensorBadge({ details: noRecent(windowMinutes), hasResolvedSensor: false })
          ?.detail,
      ).toBe("No sensor reading was attached when this was saved.");
    },
  );

  it("shows nothing when the entry has a resolved reading, whatever the marker says", () => {
    expect(resolveTimelineNoSensorBadge({ details: noRecent(60), hasResolvedSensor: true })).toBe(
      null,
    );
  });

  it.each([
    ["an attached marker", { sensor_context: { status: "attached" } }],
    ["a manual marker", { sensor_context: { status: "manual" } }],
    ["the superseded #3230 shape", { sensor_context: { status: "none", reason: "stale" } }],
  ])("shows nothing for %s", (_label, details) => {
    expect(resolveTimelineNoSensorBadge({ details, hasResolvedSensor: false })).toBeNull();
  });

  it.each([
    ["no details", null],
    ["no marker (an older entry)", { note_marker: true }],
    ["a malformed marker", { sensor_context: "no_recent_sensor_data" }],
    ["an array marker", { sensor_context: ["no_recent_sensor_data"] }],
  ])("shows nothing for %s, because the app cannot tell", (_label, details) => {
    expect(
      resolveTimelineNoSensorBadge({
        details: details as Record<string, unknown> | null,
        hasResolvedSensor: false,
      }),
    ).toBeNull();
  });
});

describe("Timeline card wiring", () => {
  const page = readFileSync(resolve(__dirname, "../pages/Timeline.tsx"), "utf8");

  it("renders the gray badge only when no reading resolved", () => {
    expect(page).toContain("resolveTimelineNoSensorBadge({");
    expect(page).toContain("hasResolvedSensor: Boolean(sensor)");
    expect(page).toContain('data-testid="timeline-no-sensor-data"');
  });

  it("labels the snapshot pill by source instead of calling every reading manual", () => {
    expect(page).toMatch(/sourceBadge\.kind === "manual"\s*\?\s*"Manual snapshot"/);
    expect(page).toContain('"Imported snapshot"');
    expect(page).toContain('"Sensor snapshot"');
  });
});
