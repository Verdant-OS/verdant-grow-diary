/** Pure rules behind the import conflict warning. Synthetic ids only. */
import { describe, expect, it } from "vitest";
import {
  CONTROLLER_SOIL_LABEL,
  NO_CSV_SKIPS,
  buildCsvConflictWarning,
  buildCsvNotSavedNotes,
  classifySkippedReadings,
  compareReadings,
  csvComparisonNote,
  csvProbeIdentity,
  soilProbeScopeFromPayload,
  soilProbeScopeOfRow,
  type ComparableReading,
  type CsvReadingLike,
} from "@/lib/csvImportConflictRules";
import { dedupeKeyOf } from "@/lib/csv-import/sensorReadingsBatchInsert";
import { compareCsvWithSavedReadings } from "@/lib/csvImportConflictLookup";
import { buildImportedSensorHistoryViewModel } from "@/lib/importedSensorHistoryViewModel";
import { TimelineBoundedRead } from "@/lib/timelineBoundedRead";
import { IMPORTED_SENSOR_HISTORY_SELECT } from "@/hooks/useImportedSensorHistory";
import { parseEnvironmentCSVText } from "@/lib/csvParser";

const reading = (value: number, serial?: string, sensor?: string): ComparableReading => ({
  value,
  ...csvProbeIdentity(serial, sensor),
});
const row = (value: number, sensor: string, metric = "soil_moisture_pct"): CsvReadingLike => ({
  tent_id: "t1",
  source: "csv",
  metric,
  captured_at: "2026-06-01T12:00:00.000Z",
  value,
  raw_payload: { raw_row: { deviceSerialnum: "SYN-CTRL", sensorId: sensor } },
});

describe("compareReadings", () => {
  const soil = "soil_moisture_pct";
  it.each([
    ["same value, same probe", soil, reading(60, "S", "A"), reading(60, "S", "A"), "duplicate"],
    [
      "ids that differ only by case",
      soil,
      reading(60, "s", "a "),
      reading(60, "S", "A"),
      "duplicate",
    ],
    ["same probe, different value", soil, reading(60, "S", "A"), reading(61, "S", "A"), "conflict"],
    ["a real zero against a value", soil, reading(0, "S", "A"), reading(1, "S", "A"), "conflict"],
    ["same value, different probe", soil, reading(60, "S", "A"), reading(60, "S", "B"), "conflict"],
    ["same value, different controller", soil, reading(60, "S"), reading(60, "T"), "conflict"],
    [
      "controller against one probe, soil",
      soil,
      reading(60, "S"),
      reading(60, "S", "A"),
      "conflict",
    ],
    [
      "controller against one sensor, air",
      "temperature_c",
      reading(24, "S"),
      reading(24, "S", "A"),
      "uncompared",
    ],
    ["older row with no ids", soil, reading(60), reading(60, "S", "A"), "uncompared"],
    ["older row, different value", soil, reading(50), reading(60, "S", "A"), "conflict"],
    ["neither side has ids", soil, reading(60), reading(60), "duplicate"],
    ["float round trip", soil, reading(0.1 + 0.2), reading(0.3), "duplicate"],
  ] as const)("%s", (_name, metric, kept, skipped, expected) => {
    expect(compareReadings(metric, kept, skipped)).toBe(expected);
  });
});

describe("classifySkippedReadings", () => {
  const key = dedupeKeyOf(row(1, "A"))!;
  it("compares every repeat with the reading that is kept", () => {
    const rows = [row(60, "A"), row(70, "B"), row(60, "A")];
    expect(classifySkippedReadings({ rows, saved: new Map() })).toEqual({
      duplicateCount: 1,
      conflictCount: 1,
      fileConflictCount: 1,
      uncomparedCount: 0,
    });
  });
  it("lets a saved reading win over the file's own first row", () => {
    const saved = new Map([[key, reading(50, "SYN-CTRL", "A")]]);
    const counts = classifySkippedReadings({ rows: [row(60, "A"), row(50, "A")], saved });
    expect(counts).toMatchObject({ conflictCount: 1, fileConflictCount: 0, duplicateCount: 1 });
  });
  it("never calls a saved key it couldn't read back a duplicate", () => {
    const args = { rows: [row(60, "A")], savedKeys: new Set([key]) };
    expect(classifySkippedReadings({ ...args, saved: new Map() })).toEqual({
      ...NO_CSV_SKIPS,
      uncomparedCount: 1,
    });
    // No comparison was made at all: the earlier count stands.
    expect(classifySkippedReadings({ ...args, saved: null }).duplicateCount).toBe(1);
  });
});

describe("copy", () => {
  it("says nothing when nothing conflicts", () => {
    expect(buildCsvConflictWarning(NO_CSV_SKIPS, true)).toBeNull();
    expect(buildCsvNotSavedNotes(0, 0, 0)).toEqual([]);
    expect(
      csvComparisonNote({ saved: new Map(), complete: true, counts: NO_CSV_SKIPS }),
    ).toBeNull();
  });
  it("uses the agreed sentence, and singular wording for one reading", () => {
    expect(buildCsvNotSavedNotes(123, 0, 0)).toEqual([
      "Kept your existing readings. 123 new readings had a different value or probe and were not saved.",
    ]);
    expect(buildCsvNotSavedNotes(1, 0, 1).join(" ")).toBe(
      "Kept your existing readings. 1 new reading had a different value or probe and was not saved. 1 reading could not be compared with the one Verdant kept for the same time, and was not saved.",
    );
  });
  it("never states that a controller value is an average", () => {
    expect(CONTROLLER_SOIL_LABEL).toBe(
      "Controller soil (may average multiple probes; not a single probe)",
    );
  });
});

describe("saved-reading lookup", () => {
  const rows = parseEnvironmentCSVText(
    "deviceSerialnum,sensorId,Timestamp,humidity_soil\nSYN-CTRL,SYN-A,2026-06-01T12:00:00Z,60",
  ).validRows;
  const scope = { user_id: "u", grow_id: "g", tent_id: "t1" };
  const saved = { metric: "soil_moisture_pct", captured_at: "2026-06-01T12:00:00+00:00" };

  it("matches database-style times and numeric strings", async () => {
    const result = await compareCsvWithSavedReadings(rows, scope, undefined, async () => ({
      rows: [{ ...saved, value: "60", row_serial: "SYN-CTRL", row_sensor: "SYN-A" }],
      totalCount: 1,
    }));
    expect(result).toMatchObject({
      complete: true,
      counts: { duplicateCount: 1, conflictCount: 0 },
    });
  });
  it("doesn't treat a saved row with no value as zero", async () => {
    const result = await compareCsvWithSavedReadings(rows, scope, undefined, async () => ({
      rows: [{ ...saved, value: null }],
      totalCount: 1,
    }));
    expect(result.saved.size).toBe(0);
  });
  it("reports an incomplete comparison instead of throwing", async () => {
    const fail = await compareCsvWithSavedReadings(rows, scope, undefined, () =>
      Promise.reject(new Error("offline")),
    );
    const slow = await compareCsvWithSavedReadings(
      rows,
      scope,
      undefined,
      () => new Promise(() => {}),
      5,
    );
    expect([fail.complete, slow.complete]).toEqual([false, false]);
  });
});

describe("controller soil scope in history", () => {
  const item = (metric: string, soil_probe_scope?: "controller_level" | "single_probe") => ({
    id: `${metric}-${soil_probe_scope}`,
    source: "csv",
    metric,
    value: 60,
    captured_at: "2026-06-01T12:00:00Z",
    soil_probe_scope,
  });
  const notes = (...readings: ReturnType<typeof item>[]) =>
    buildImportedSensorHistoryViewModel({ readings } as never).recentRows.map(
      (r) => r.soilScopeNote,
    );

  it("labels only controller-level soil, and leaves older rows as they were", () => {
    expect(notes(item("soil_moisture_pct", "controller_level"))).toEqual([CONTROLLER_SOIL_LABEL]);
    expect(notes(item("soil_moisture_pct", "single_probe"))).toEqual([null]);
    expect(notes(item("soil_moisture_pct"))).toEqual([null]);
    expect(notes(item("humidity_pct", "controller_level"))).toEqual([null]);
  });
  it("carries the stored scope through the history read", () => {
    expect(IMPORTED_SENSOR_HISTORY_SELECT).toContain(
      "soil_probe_scope:raw_payload->>soil_probe_scope",
    );
    const payload = TimelineBoundedRead.importedHistoryPayload({
      source: "csv",
      csv_import: "true",
      soil_probe_scope: "controller_level",
    } as never);
    expect(soilProbeScopeFromPayload(payload)).toBe("controller_level");
  });
  it("reads no scope from a row that names no device", () => {
    expect(soilProbeScopeOfRow({})).toBeNull();
    expect(soilProbeScopeOfRow(null)).toBeNull();
    expect(soilProbeScopeFromPayload({ soil_probe_scope: "controller_aggregate" })).toBeNull();
  });
});
