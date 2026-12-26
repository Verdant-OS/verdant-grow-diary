/**
 * Quick Log V2 sensor attach, fix-forward for #3230 (Seat A review 6270144890).
 * Backdated notes, the stored source label, and the save-time re-age.
 * Synthetic fixtures only. Times are UTC instants.
 */
import { describe, expect, it } from "vitest";
import {
  buildSensorSnapshot,
  type RawSensorRow,
  type SensorSnapshot,
} from "@/lib/latestSensorSnapshotRules";
import { QUICK_LOG_NO_RECENT_SENSOR_CONTEXT } from "@/lib/quickLogSnapshotAttachWindowRules";
import {
  reageSensorSnapshotForSave,
  resolveQuickLogV2SnapshotAttach,
  type ResolveQuickLogV2SnapshotAttachInput,
} from "@/lib/quickLogV2SensorContextRules";

const NOW = new Date("2026-12-09T12:00:00.000Z");

function rowsAt(capturedAt: string, source = "live"): RawSensorRow[] {
  const at = { captured_at: capturedAt, ts: capturedAt, created_at: capturedAt, source };
  return [
    { id: "t", tent_id: "tent-1", metric: "temperature_c", value: 24, ...at },
    { id: "h", tent_id: "tent-1", metric: "humidity_pct", value: 60, ...at },
    { id: "v", tent_id: "tent-1", metric: "vpd_kpa", value: 1.2, ...at },
  ];
}

function snapshotAt(capturedAt: string, source = "live", now = NOW): SensorSnapshot {
  return buildSensorSnapshot(rowsAt(capturedAt, source), { tentId: "tent-1", now });
}

function input(
  overrides: Partial<ResolveQuickLogV2SnapshotAttachInput> = {},
): ResolveQuickLogV2SnapshotAttachInput {
  return {
    tentId: "tent-1",
    loaderStatus: "ready",
    snapshot: snapshotAt("2026-12-09T11:55:00.000Z"),
    growerTypedReading: false,
    logTime: "2026-12-09T12:00:00.000Z",
    saveNow: NOW,
    ...overrides,
  };
}

describe("a backdated note on a tent with a newer reading", () => {
  it("writes neither the reading nor the marker when the reading came well after the log", () => {
    // Note backdated to 08:00; the tent's latest reading is from 11:55.
    expect(
      resolveQuickLogV2SnapshotAttach(input({ logTime: "2026-12-09T08:00:00.000Z" })),
    ).toBeNull();
  });

  it("writes neither when the reading is just over 5 minutes after the log", () => {
    // Reading 11:55:00, log 11:49:59.999: 5 minutes and 1 ms apart.
    expect(
      resolveQuickLogV2SnapshotAttach(input({ logTime: "2026-12-09T11:49:59.999Z" })),
    ).toBeNull();
  });

  it("still attaches a reading taken exactly 5 minutes after the log", () => {
    const result = resolveQuickLogV2SnapshotAttach(input({ logTime: "2026-12-09T11:50:00.000Z" }));
    expect(result?.kind).toBe("attach");
  });

  it("still attaches a reading taken before a backdated log, inside 60 minutes", () => {
    const result = resolveQuickLogV2SnapshotAttach(
      input({
        logTime: "2026-12-09T08:00:00.000Z",
        snapshot: snapshotAt("2026-12-09T07:40:00.000Z"),
      }),
    );
    if (result?.kind !== "attach") throw new Error("expected attach");
    expect(result.sensor.captured_at).toBe("2026-12-09T07:40:00.000Z");
  });

  it("still writes the marker when the tent's latest reading is older than the window", () => {
    // Latest reading 06:00, log 08:00: nothing newer exists, so 'no recent data' is true.
    const result = resolveQuickLogV2SnapshotAttach(
      input({
        logTime: "2026-12-09T08:00:00.000Z",
        snapshot: snapshotAt("2026-12-09T06:00:00.000Z"),
      }),
    );
    expect(result).toEqual({ kind: "none", sensor_context: QUICK_LOG_NO_RECENT_SENSOR_CONTEXT });
  });

  it("writes neither for a log time it cannot read", () => {
    expect(resolveQuickLogV2SnapshotAttach(input({ logTime: "not a time" }))).toBeNull();
    expect(resolveQuickLogV2SnapshotAttach(input({ logTime: new Date(Number.NaN) }))).toBeNull();
  });

  it("applies the same rule to a manual reading as to a live one", () => {
    expect(
      resolveQuickLogV2SnapshotAttach(
        input({
          logTime: "2026-12-09T08:00:00.000Z",
          snapshot: snapshotAt("2026-12-09T11:55:00.000Z", "manual"),
        }),
      ),
    ).toBeNull();
  });
});

describe("the stored source label", () => {
  it.each([
    ["imported", "csv"],
    ["import", "csv"],
    ["user", "manual"],
    ["manual_snapshot", "manual"],
  ])("stores a '%s' reading as '%s', so it attaches", (raw, stored) => {
    const result = resolveQuickLogV2SnapshotAttach(
      input({ snapshot: snapshotAt("2026-12-09T11:55:00.000Z", raw) }),
    );
    if (result?.kind !== "attach") throw new Error(`expected attach for ${raw}`);
    expect(result.sensor.source).toBe(stored);
  });

  it("keeps a live reading's source as it is", () => {
    const result = resolveQuickLogV2SnapshotAttach(input());
    if (result?.kind !== "attach") throw new Error("expected attach");
    expect(result.sensor.source).toBe("live");
  });
});

describe("reageSensorSnapshotForSave rebuilds through buildSensorSnapshot", () => {
  it("carries the snapshot id, tent and confidence", () => {
    const snapshot = buildSensorSnapshot(rowsAt("2026-12-09T11:55:00.000Z"), {
      tentId: "tent-1",
      now: NOW,
      confidence: 0.8,
    });
    const reaged = reageSensorSnapshotForSave(snapshot, new Date("2026-12-09T12:30:00.000Z"));
    expect(reaged.sensor_snapshot_id).toBe(snapshot.sensor_snapshot_id);
    expect(reaged.tent_id).toBe("tent-1");
    expect(reaged.confidence).toBe(0.8);
    expect(reaged.metrics).toEqual(snapshot.metrics);
    expect(reaged.status).toBe("stale");
  });

  it("keeps a metric that is out of range flagged, with the builder's own warning", () => {
    const rows = rowsAt("2026-12-09T11:55:00.000Z").map((r) =>
      r.metric === "humidity_pct" ? { ...r, value: 140 } : r,
    );
    const snapshot = buildSensorSnapshot(rows, { tentId: "tent-1", now: NOW });
    const later = new Date("2026-12-09T12:01:00.000Z");
    const reaged = reageSensorSnapshotForSave(snapshot, later);
    expect(reaged).toEqual(buildSensorSnapshot(rows, { tentId: "tent-1", now: later }));
    expect(reaged.warnings.some((w) => w.startsWith("humidity_pct: "))).toBe(true);
  });

  it("matches the builder for a reading with only the required metrics", () => {
    const rows = rowsAt("2026-12-09T11:55:00.000Z").filter((r) => r.metric !== "vpd_kpa");
    const later = new Date("2026-12-09T12:20:00.000Z");
    const reaged = reageSensorSnapshotForSave(
      buildSensorSnapshot(rows, { tentId: "tent-1", now: NOW }),
      later,
    );
    expect(reaged).toEqual(buildSensorSnapshot(rows, { tentId: "tent-1", now: later }));
    expect(reaged.metrics.vpd_kpa).toBeNull();
  });

  it("returns a snapshot without a capture time unchanged", () => {
    const snapshot = { ...snapshotAt("2026-12-09T11:55:00.000Z"), captured_at: null };
    expect(reageSensorSnapshotForSave(snapshot, NOW)).toBe(snapshot);
  });
});
