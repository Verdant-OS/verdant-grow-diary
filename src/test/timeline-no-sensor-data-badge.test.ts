import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  resolveTimelineNoSensorBadge,
  TIMELINE_NO_SENSOR_DATA_LABEL,
} from "@/lib/timelineCardSensorPresenceRules";

const none = (reason?: unknown) => ({
  sensor_context: { version: 1, status: "none", reason, checked_at: "2026-12-09T12:00:00.000Z" },
});

describe("resolveTimelineNoSensorBadge", () => {
  it.each([
    ["no_tent", /not linked to a tent/],
    ["not_loaded", /had not loaded/],
    ["no_data", /no sensor readings/],
    ["stale", /too old/],
    ["invalid", /failed its checks/],
    ["not_attachable", /could not be trusted/],
  ])("shows the gray badge with the recorded reason %s", (reason, detail) => {
    const badge = resolveTimelineNoSensorBadge({ details: none(reason), hasResolvedSensor: false });
    expect(badge?.label).toBe(TIMELINE_NO_SENSOR_DATA_LABEL);
    expect(badge?.label).toBe("No recent sensor data");
    expect(badge?.detail).toMatch(detail);
  });

  it.each([undefined, null, "something_new", 42])(
    "falls back to a plain detail for an unknown reason (%j)",
    (reason) => {
      expect(
        resolveTimelineNoSensorBadge({ details: none(reason), hasResolvedSensor: false })?.detail,
      ).toBe("No sensor reading was attached when this was saved.");
    },
  );

  it("shows nothing when the entry has a resolved reading, whatever the marker says", () => {
    expect(resolveTimelineNoSensorBadge({ details: none("stale"), hasResolvedSensor: true })).toBe(
      null,
    );
  });

  it.each([
    ["attached", { sensor_context: { status: "attached" } }],
    ["manual", { sensor_context: { status: "manual" } }],
  ])("shows nothing when the marker says %s", (_label, details) => {
    expect(resolveTimelineNoSensorBadge({ details, hasResolvedSensor: false })).toBeNull();
  });

  it.each([
    ["no details", null],
    ["no marker (an older entry)", { note_marker: true }],
    ["a malformed marker", { sensor_context: "none" }],
    ["an array marker", { sensor_context: ["none"] }],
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
