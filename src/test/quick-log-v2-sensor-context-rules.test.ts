import { describe, expect, it } from "vitest";
import { buildSensorSnapshot, type RawSensorRow } from "@/lib/latestSensorSnapshotRules";
import { QUICK_LOG_NO_RECENT_SENSOR_CONTEXT } from "@/lib/quickLogSnapshotAttachWindowRules";
import { buildQuickLogV2SavePayload } from "@/lib/quickLogV2SavePayload";
import {
  resolveQuickLogV2SnapshotAttach,
  type ResolveQuickLogV2SnapshotAttachInput,
} from "@/lib/quickLogV2SensorContextRules";
import { presentTimelineDiaryEntryDetails } from "@/lib/timelineDiaryEntryDetailPresentationRules";

// Synthetic fixtures only. Times are UTC; the log time is what decides the window.
const NOW = new Date("2026-12-09T12:00:00.000Z");
const LOG_TIME = "2026-12-09T12:00:00.000Z";

function row(overrides: Partial<RawSensorRow> = {}): RawSensorRow {
  return {
    id: "row-temperature",
    tent_id: "tent-1",
    metric: "temperature_c",
    value: 24,
    source: "live",
    quality: "ok",
    captured_at: "2026-12-09T11:55:00.000Z",
    ts: "2026-12-09T11:55:00.000Z",
    created_at: "2026-12-09T11:55:00.000Z",
    raw_payload: null,
    ...overrides,
  };
}

function rowsAt(capturedAt: string, source = "live"): RawSensorRow[] {
  const at = { captured_at: capturedAt, ts: capturedAt, created_at: capturedAt, source };
  return [
    row({ id: "t", metric: "temperature_c", value: 24, ...at }),
    row({ id: "h", metric: "humidity_pct", value: 60, ...at }),
    row({ id: "v", metric: "vpd_kpa", value: 1.2, ...at }),
  ];
}

function snapshotAt(capturedAt: string, source = "live", now = NOW) {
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
    logTime: LOG_TIME,
    ...overrides,
  };
}

describe("resolveQuickLogV2SnapshotAttach", () => {
  it("attaches an in-window reading as the save envelope with its own capture time", () => {
    const result = resolveQuickLogV2SnapshotAttach(input());
    expect(result?.kind).toBe("attach");
    if (result?.kind !== "attach") throw new Error("expected attach");
    expect(result.sensor.captured_at).toBe("2026-12-09T11:55:00.000Z");
    expect(result.sensor.tent_id).toBe("tent-1");
    expect((result.sensor.metrics as Record<string, unknown>).vpd_kpa).toBe(1.2);
  });

  it("keeps a missing metric null instead of inventing it", () => {
    const rows = rowsAt("2026-12-09T11:55:00.000Z").filter((r) => r.metric !== "vpd_kpa");
    const result = resolveQuickLogV2SnapshotAttach(
      input({ snapshot: buildSensorSnapshot(rows, { tentId: "tent-1", now: NOW }) }),
    );
    if (result?.kind !== "attach") throw new Error("expected attach");
    expect((result.sensor.metrics as Record<string, unknown>).vpd_kpa ?? null).toBeNull();
  });

  it("writes #3233's marker, exactly, for a loaded reading older than 60 minutes", () => {
    const result = resolveQuickLogV2SnapshotAttach(
      input({ snapshot: snapshotAt("2026-12-09T10:30:00.000Z") }),
    );
    expect(result).toEqual({ kind: "none", sensor_context: QUICK_LOG_NO_RECENT_SENSOR_CONTEXT });
  });

  it("writes the marker for a demo reading inside the window, since demo never attaches", () => {
    const result = resolveQuickLogV2SnapshotAttach(
      input({ snapshot: snapshotAt("2026-12-09T11:55:00.000Z", "demo") }),
    );
    expect(result?.kind).toBe("none");
  });

  it("uses the log's own time: a backdated note attaches the reading taken near it", () => {
    const backdated = "2026-12-09T08:00:00.000Z";
    const near = resolveQuickLogV2SnapshotAttach(
      input({ snapshot: snapshotAt("2026-12-09T07:40:00.000Z"), logTime: backdated }),
    );
    expect(near?.kind).toBe("attach");
    const freshButFar = resolveQuickLogV2SnapshotAttach(
      input({ snapshot: snapshotAt("2026-12-09T11:55:00.000Z"), logTime: backdated }),
    );
    expect(freshButFar?.kind).toBe("none");
  });

  it("does not depend on the machine's time zone, only on the instants", () => {
    const sameInstant = resolveQuickLogV2SnapshotAttach(
      input({ logTime: "2026-12-09T06:00:00.000-06:00" }),
    );
    expect(sameInstant?.kind).toBe("attach");
  });

  it("writes nothing when the grower typed a reading, so the typed one stays the record", () => {
    expect(resolveQuickLogV2SnapshotAttach(input({ growerTypedReading: true }))).toBeNull();
  });

  it("writes nothing without a tent", () => {
    expect(resolveQuickLogV2SnapshotAttach(input({ tentId: null }))).toBeNull();
    expect(resolveQuickLogV2SnapshotAttach(input({ tentId: "" }))).toBeNull();
  });

  it.each(["idle", "loading", "empty", "error"] as const)(
    "writes no marker while the loader is %s, because that is not 'no recent data'",
    (loaderStatus) => {
      expect(resolveQuickLogV2SnapshotAttach(input({ loaderStatus }))).toBeNull();
    },
  );

  it("writes nothing for a null or empty snapshot", () => {
    expect(resolveQuickLogV2SnapshotAttach(input({ snapshot: null }))).toBeNull();
    expect(
      resolveQuickLogV2SnapshotAttach(
        input({ snapshot: buildSensorSnapshot([], { tentId: "tent-1", now: NOW }) }),
      ),
    ).toBeNull();
  });

  it("never produces a sensor_context shape other than #3233's marker", () => {
    const cases = [
      input(),
      input({ snapshot: snapshotAt("2026-12-09T10:30:00.000Z") }),
      input({ snapshot: snapshotAt("2026-12-09T11:55:00.000Z", "demo") }),
      input({ snapshot: snapshotAt("2026-12-09T11:55:00.000Z", "csv") }),
    ];
    for (const c of cases) {
      const result = resolveQuickLogV2SnapshotAttach(c);
      if (result?.kind === "none") {
        expect(result.sensor_context).toEqual({
          status: "no_recent_sensor_data",
          window_minutes: 60,
        });
      }
    }
  });
});

describe("Quick Log V2 save payload with snapshotAttach", () => {
  function build(snapshotAttach: ReturnType<typeof resolveQuickLogV2SnapshotAttach>) {
    const result = buildQuickLogV2SavePayload({
      resolved: { ok: true, targetType: "plant", targetId: "plant-1", tentId: "tent-1" },
      action: "note",
      volumeMl: "",
      note: "Leaves praying",
      temperatureC: "",
      humidityPct: "",
      vpdKpa: "",
      occurredAt: LOG_TIME,
      idempotencyKey: "quicklog-v2-test-key-1",
      snapshotAttach,
    });
    if (!result.ok) throw new Error(`expected ok, got ${result.reason}`);
    return result.payload.p_details ?? {};
  }

  it("puts the attached envelope at details.sensor and writes no marker", () => {
    const details = build(resolveQuickLogV2SnapshotAttach(input()));
    expect((details.sensor as Record<string, unknown>)?.captured_at).toBe(
      "2026-12-09T11:55:00.000Z",
    );
    expect(details.sensor_context).toBeUndefined();
  });

  it("puts #3233's marker at details.sensor_context and no sensor", () => {
    const details = build(
      resolveQuickLogV2SnapshotAttach(input({ snapshot: snapshotAt("2026-12-09T10:30:00.000Z") })),
    );
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toEqual(QUICK_LOG_NO_RECENT_SENSOR_CONTEXT);
  });
});

describe("Timeline detail drawer with the sensor_context marker", () => {
  it("does not list sensor_context as a raw detail row", () => {
    const rows = presentTimelineDiaryEntryDetails(
      {
        sensor_context: { status: "no_recent_sensor_data", window_minutes: 60 },
        note_kind: "observation",
      },
      "fahrenheit",
    );
    const text = JSON.stringify(rows);
    expect(text).not.toContain("sensor_context");
    expect(text).not.toContain("no_recent_sensor_data");
  });
});
