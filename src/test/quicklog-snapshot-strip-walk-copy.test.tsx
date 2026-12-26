/**
 * GuidedGrowWalkPanel mounts the strip as
 * <QuickLogSensorSnapshotStrip tentId={tentId} attached={false} />.
 * That surface has no log, so the Quick Log attach-window sentences
 * must stay off unless the caller opts in.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import QuickLogSensorSnapshotStrip from "@/components/QuickLogSensorSnapshotStrip";
import { EMPTY_SENSOR_SNAPSHOT, type SensorSnapshot } from "@/lib/latestSensorSnapshotRules";
import {
  QUICK_LOG_IN_WINDOW_ATTACH_COPY,
  QUICK_LOG_NO_RECENT_READING_COPY,
} from "@/lib/quickLogSnapshotAttachWindowRules";

const snapState = vi.hoisted(() => ({ snapshot: null as SensorSnapshot | null }));

vi.mock("@/lib/sensor", async (orig) => {
  const real = await orig<typeof import("@/lib/sensor")>();
  return {
    ...real,
    useLatestTentSensorSnapshot: () => ({
      status: "ready" as const,
      snapshot: snapState.snapshot,
      lastUpdatedAt: 0,
    }),
  };
});

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function snap(partial: Partial<SensorSnapshot>): SensorSnapshot {
  return {
    ...EMPTY_SENSOR_SNAPSHOT,
    sensor_snapshot_id: "s1",
    tent_id: "t1",
    captured_at: minutesAgo(40),
    age_minutes: 40,
    source: "live",
    confidence: null,
    freshness: "stale",
    status: "stale",
    badge_label: "Stale • as of 40m ago • source: live",
    metrics: {
      temp_f: 75,
      humidity_pct: 55,
      vpd_kpa: 1.1,
      soil_moisture_pct: null,
      co2_ppm: null,
    },
    metricDetails: { ...EMPTY_SENSOR_SNAPSHOT.metricDetails },
    warnings: [],
    ...partial,
  };
}

function mountAsWalk() {
  return render(<QuickLogSensorSnapshotStrip tentId="t1" attached={false} />);
}

afterEach(() => cleanup());

describe("sensor strip outside Quick Log", () => {
  it("does not show attach or no-recent copy for a 40-minute live snapshot", () => {
    snapState.snapshot = snap({});
    mountAsWalk();
    const strip = screen.getByTestId("quicklog-sensor-snapshot-strip");
    expect(strip.textContent ?? "").not.toContain(QUICK_LOG_IN_WINDOW_ATTACH_COPY);
    expect(strip.textContent ?? "").not.toContain(QUICK_LOG_NO_RECENT_READING_COPY);
    expect(screen.queryByTestId("quicklog-sensor-snapshot-window-copy")).toBeNull();
  });

  it("does not show attach or no-recent copy for a 90-minute manual snapshot", () => {
    snapState.snapshot = snap({
      captured_at: minutesAgo(90),
      age_minutes: 90,
      source: "manual",
      badge_label: "Stale • as of 90m ago • source: manual",
    });
    mountAsWalk();
    const strip = screen.getByTestId("quicklog-sensor-snapshot-strip");
    expect(strip.textContent ?? "").not.toContain(QUICK_LOG_IN_WINDOW_ATTACH_COPY);
    expect(strip.textContent ?? "").not.toContain(QUICK_LOG_NO_RECENT_READING_COPY);
  });

  it("shows the attach sentence only when Quick Log opts in", () => {
    snapState.snapshot = snap({});
    render(
      <QuickLogSensorSnapshotStrip
        tentId="t1"
        attached={false}
        showAttachWindowCopy
        attachLogTime={new Date()}
      />,
    );
    expect(screen.getByTestId("quicklog-sensor-snapshot-window-copy").textContent).toBe(
      QUICK_LOG_IN_WINDOW_ATTACH_COPY,
    );
  });
});
