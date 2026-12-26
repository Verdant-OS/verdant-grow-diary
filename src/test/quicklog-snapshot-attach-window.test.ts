/**
 * Quick Log attach window: newest live/manual/csv snapshot whose captured
 * time is in [log_time - 60 min, log_time + 5 min]. The Live label stays
 * on the 15-minute canon.
 */
import { describe, expect, it } from "vitest";
import { resolveLatestSensorSnapshot } from "@/lib/latestSensorSnapshotRules";
import {
  QUICK_LOG_NO_RECENT_SENSOR_CONTEXT,
  selectQuickLogSnapshotForAttach,
  type QuickLogSnapshotAttachCandidate,
} from "@/lib/quickLogSnapshotAttachWindowRules";
import {
  LIVE_CURRENT_STATE_STALE_MS,
  MANUAL_CURRENT_STATE_STALE_MS,
  resolveCurrentStateStaleWindowMs,
} from "@/lib/sensorTruthCanon";

const LOG = new Date("2026-12-09T18:00:00.000Z");

function iso(minutesFromLog: number, log: Date = LOG): string {
  return new Date(log.getTime() + minutesFromLog * 60_000).toISOString();
}

function candidate(
  source: string,
  minutesFromLog: number,
  extra: Record<string, unknown> = {},
  log: Date = LOG,
): QuickLogSnapshotAttachCandidate & { id: string; badge_label: string } {
  return {
    id: `${source}-${minutesFromLog}`,
    source,
    captured_at: iso(minutesFromLog, log),
    status: "fresh_non_live",
    badge_label: `${source} • as of ${Math.abs(minutesFromLog)} min`,
    ...extra,
  };
}

describe("quick log snapshot attach window", () => {
  it("attaches at 59 and 60 minutes before the log and rejects 61", () => {
    expect(selectQuickLogSnapshotForAttach([candidate("live", -59)], LOG).kind).toBe("attach");
    expect(selectQuickLogSnapshotForAttach([candidate("live", -60)], LOG).kind).toBe("attach");
    const tooOld = selectQuickLogSnapshotForAttach([candidate("live", -61)], LOG);
    expect(tooOld.kind).toBe("none");
  });

  it("allows 5 minutes of future skew and rejects 6", () => {
    expect(selectQuickLogSnapshotForAttach([candidate("csv", 5)], LOG).kind).toBe("attach");
    const skewed = selectQuickLogSnapshotForAttach([candidate("csv", 6)], LOG);
    expect(skewed.kind).toBe("none");
  });

  it("a backdated log uses the log time, not now", () => {
    const now = new Date("2026-12-09T18:00:00.000Z");
    const logTime = new Date(now.getTime() - 3 * 60 * 60_000);
    const nearLog = candidate("manual", -20, {}, logTime);
    const nearNow = candidate("live", -10, {}, now);
    const selected = selectQuickLogSnapshotForAttach([nearNow, nearLog], logTime);
    expect(selected.kind).toBe("attach");
    if (selected.kind === "attach") {
      expect(selected.snapshot).toBe(nearLog);
      expect(selected.snapshot.source).toBe("manual");
    }
    expect(selectQuickLogSnapshotForAttach([nearNow], logTime).kind).toBe("none");
  });

  it("rejects demo, sim, unknown, and invalid sources", () => {
    for (const source of ["demo", "sim", "unknown", "invalid", "ecowitt", ""]) {
      const selected = selectQuickLogSnapshotForAttach([candidate(source, -5)], LOG);
      expect(selected.kind, source).toBe("none");
    }
  });

  it("stores the no-recent marker when nothing qualifies and does not attach a sensor", () => {
    const selected = selectQuickLogSnapshotForAttach(
      [candidate("demo", -5), candidate("live", -61)],
      LOG,
    );
    expect(selected).toEqual({
      kind: "none",
      sensor_context: { status: "no_recent_sensor_data", window_minutes: 60 },
    });
    expect(selected).toEqual({
      kind: "none",
      sensor_context: QUICK_LOG_NO_RECENT_SENSOR_CONTEXT,
    });
    expect(selected).not.toHaveProperty("snapshot");
  });

  it("picks the newest qualifying snapshot", () => {
    const older = candidate("live", -50, { id: "older" });
    const newer = candidate("csv", -10, { id: "newer" });
    const futureDemo = candidate("demo", 1, { id: "demo" });
    const selected = selectQuickLogSnapshotForAttach([older, futureDemo, newer], LOG);
    expect(selected.kind).toBe("attach");
    if (selected.kind === "attach") expect(selected.snapshot).toBe(newer);
  });

  it("does not upgrade a 40-minute live reading to the Live label, and manual stays manual", () => {
    expect(resolveCurrentStateStaleWindowMs("live")).toBe(LIVE_CURRENT_STATE_STALE_MS);
    expect(LIVE_CURRENT_STATE_STALE_MS).toBe(15 * 60 * 1000);
    expect(resolveCurrentStateStaleWindowMs("manual")).toBe(MANUAL_CURRENT_STATE_STALE_MS);
    expect(MANUAL_CURRENT_STATE_STALE_MS).toBe(24 * 60 * 60 * 1000);

    const captured = iso(-40);
    const resolved = resolveLatestSensorSnapshot(
      [
        {
          id: "temp",
          metric: "temperature_c",
          value: 24,
          source: "live",
          captured_at: captured,
        },
        {
          id: "rh",
          metric: "humidity_pct",
          value: 55,
          source: "live",
          captured_at: captured,
        },
      ],
      LOG.toISOString(),
    );
    expect(resolved.status).not.toBe("fresh_live");
    expect(resolved.badge_label.startsWith("Live")).toBe(false);

    const selected = selectQuickLogSnapshotForAttach(
      [{ ...resolved, badge_label: resolved.badge_label }],
      LOG,
    );
    expect(selected.kind).toBe("attach");
    if (selected.kind === "attach") {
      expect(selected.snapshot.source).toBe("live");
      expect(selected.snapshot.badge_label.startsWith("Live")).toBe(false);
      expect(selected.snapshot.status).not.toBe("fresh_live");
    }

    const manualResolved = resolveLatestSensorSnapshot(
      [
        {
          id: "temp-m",
          metric: "temperature_c",
          value: 24,
          source: "manual",
          captured_at: iso(-10),
        },
        {
          id: "rh-m",
          metric: "humidity_pct",
          value: 50,
          source: "manual",
          captured_at: iso(-10),
        },
      ],
      LOG.toISOString(),
    );
    expect(manualResolved.status).not.toBe("fresh_live");
    expect(manualResolved.badge_label.startsWith("Live")).toBe(false);
    const manualSelected = selectQuickLogSnapshotForAttach([manualResolved], LOG);
    expect(manualSelected.kind).toBe("attach");
    if (manualSelected.kind === "attach") {
      expect(manualSelected.snapshot.source).toBe("manual");
      expect(manualSelected.snapshot.badge_label.startsWith("Live")).toBe(false);
    }
  });
});
