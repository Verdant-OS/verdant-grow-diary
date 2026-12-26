/**
 * Quick Log V2 sensor attach: an unreadable log time writes neither the
 * reading nor the no-recent marker (#3236 follow-up, Seat A P3 on the guard
 * in `resolveQuickLogV2SnapshotAttach`).
 *
 * Seat A found that removing the guard left every test green, because the
 * cases tried also stopped later: at the save-time re-age (a reading whose own
 * capture time cannot be read becomes empty) or at the backdate check (any
 * reading captured after 00:05 UTC on 1 January 1970 is "more than 5 minutes
 * after" a missing log time). The case that reaches the guard on its own is a
 * reading stamped at the epoch, which a device whose clock was never set can
 * send: it passes both later checks, and the window wiring still counts it as
 * loaded, so without the guard the note would get the "no recent sensor data"
 * marker although its own time is unknown.
 *
 * Synthetic fixtures only. Times are UTC instants.
 */
import { describe, expect, it } from "vitest";
import {
  buildSensorSnapshot,
  type RawSensorRow,
  type SensorSnapshot,
} from "@/lib/latestSensorSnapshotRules";
import {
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

function snapshotAt(capturedAt: string, source = "live"): SensorSnapshot {
  return buildSensorSnapshot(rowsAt(capturedAt, source), { tentId: "tent-1", now: NOW });
}

/** A reading from a device whose clock was never set (stamped at the epoch). */
const EPOCH_CLOCK_READING = "1970-01-01T00:01:00.000Z";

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

const UNREADABLE_LOG_TIMES: ReadonlyArray<[string, string | Date]> = [
  ["an empty string", ""],
  ["text that is not a time", "yesterday-ish"],
  ["an invalid Date", new Date(Number.NaN)],
];

describe("a note whose log time cannot be read", () => {
  it.each(UNREADABLE_LOG_TIMES)(
    "writes no marker for %s, even with a reading from an unset device clock",
    (_label, logTime) => {
      // Without the guard this input reaches the window wiring, which counts the
      // reading as loaded and returns the no-recent marker.
      expect(
        resolveQuickLogV2SnapshotAttach(
          input({ logTime, snapshot: snapshotAt(EPOCH_CLOCK_READING) }),
        ),
      ).toBeNull();
    },
  );

  it.each(UNREADABLE_LOG_TIMES)("writes neither for %s with a fresh reading", (_label, logTime) => {
    expect(resolveQuickLogV2SnapshotAttach(input({ logTime }))).toBeNull();
  });

  it.each(UNREADABLE_LOG_TIMES)(
    "writes neither for %s with a reading older than 60 minutes",
    (_label, logTime) => {
      expect(
        resolveQuickLogV2SnapshotAttach(
          input({ logTime, snapshot: snapshotAt("2026-12-09T09:00:00.000Z") }),
        ),
      ).toBeNull();
    },
  );
});

describe("control: the same readings with a readable log time", () => {
  it("still attaches a fresh reading, so the cases above test the log time and nothing else", () => {
    const result = resolveQuickLogV2SnapshotAttach(input());
    expect(result?.kind).toBe("attach");
  });

  it("still writes the marker for a reading from an unset device clock", () => {
    // Pins that the epoch reading survives the re-age and counts as loaded, so the
    // first case above reaches the guard rather than stopping earlier.
    const result = resolveQuickLogV2SnapshotAttach(
      input({ snapshot: snapshotAt(EPOCH_CLOCK_READING) }),
    );
    expect(result?.kind).toBe("none");
  });

  it("still writes the marker for a reading older than 60 minutes", () => {
    const result = resolveQuickLogV2SnapshotAttach(
      input({ snapshot: snapshotAt("2026-12-09T09:00:00.000Z") }),
    );
    expect(result?.kind).toBe("none");
  });
});
