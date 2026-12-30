/**
 * Review follow-up for #3220: a standalone Time column may be enabled by a
 * later full datetime, but a date-only Time cell must not become midnight.
 * Synthetic fixtures only.
 */
import { describe, expect, it } from "vitest";
import { parseEnvironmentCSVText } from "@/lib/csvParser";
import { buildCoveragePreview } from "@/lib/environmentCsvImportViewModel";
import { buildSensorReadingInserts } from "@/lib/environmentCsvImportPersistence";

const ZONE = { sourceTimeZone: "UTC" } as const;
const SCOPE = { user_id: "u1", grow_id: "g1", tent_id: "t1" } as const;

function parseMixed(timeCells: readonly [string, string]) {
  const csv = ["Time,Temp(°C),Humidity", `${timeCells[0]},25,55`, `${timeCells[1]},24,54`].join(
    "\n",
  );
  const parsed = parseEnvironmentCSVText(csv, ZONE);
  const preview = buildCoveragePreview(parsed);
  const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);
  return { parsed, preview, inserts };
}

describe("standalone Time date-only cells stay unreadable", () => {
  it("skips a leading ISO date-only Time cell and keeps the later datetime row", () => {
    const { parsed, preview, inserts } = parseMixed(["2026-06-01", "2026-06-02T10:00:00Z"]);

    expect(parsed.errors).toEqual([]);
    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0]?.rowNumber).toBe(2);
    expect(parsed.validRows[0]?.captured_at).toBe("2026-06-02T10:00:00.000Z");
    expect(parsed.skippedRows).toEqual([{ rowNumber: 1, reason: "invalid_timestamp" }]);
    expect(preview.validRows).toBe(1);
    expect(preview.skippedRows).toBe(1);
    expect(inserts.every((row) => row.captured_at === "2026-06-02T10:00:00.000Z")).toBe(true);
    expect(inserts.some((row) => row.captured_at.startsWith("2026-06-01T00:00:00"))).toBe(false);
  });

  it("skips a trailing ISO date-only Time cell after a full datetime", () => {
    const { parsed, preview, inserts } = parseMixed(["2026-06-02T10:00:00Z", "2026-06-01"]);

    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0]?.rowNumber).toBe(1);
    expect(parsed.skippedRows).toEqual([{ rowNumber: 2, reason: "invalid_timestamp" }]);
    expect(preview.validRows).toBe(1);
    expect(inserts.some((row) => row.captured_at.startsWith("2026-06-01T00:00:00"))).toBe(false);
  });

  it("skips a US slash date-only Time cell and keeps the later datetime row", () => {
    const { parsed, preview, inserts } = parseMixed(["06/01/2026", "2026-06-02T10:00:00Z"]);

    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0]?.rowNumber).toBe(2);
    expect(parsed.skippedRows).toEqual([{ rowNumber: 1, reason: "invalid_timestamp" }]);
    expect(preview.validRows).toBe(1);
    expect(inserts.some((row) => row.captured_at.startsWith("2026-06-01T00:00:00"))).toBe(false);
  });

  it("skips a trailing US slash date-only Time cell after a full datetime", () => {
    const { parsed, preview, inserts } = parseMixed(["2026-06-02T10:00:00Z", "06/01/2026"]);

    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0]?.rowNumber).toBe(1);
    expect(parsed.skippedRows).toEqual([{ rowNumber: 2, reason: "invalid_timestamp" }]);
    expect(preview.validRows).toBe(1);
    expect(inserts.some((row) => row.captured_at.startsWith("2026-06-01T00:00:00"))).toBe(false);
  });

  it("still skips a leading N/A Time cell as invalid_timestamp", () => {
    const { parsed, preview, inserts } = parseMixed(["N/A", "2026-06-01T10:00:00Z"]);

    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0]?.rowNumber).toBe(2);
    expect(parsed.skippedRows).toEqual([{ rowNumber: 1, reason: "invalid_timestamp" }]);
    expect(preview.validRows).toBe(1);
    expect(inserts.some((row) => row.metric === "temperature_c" && row.value === 24)).toBe(true);
  });

  it("still rejects quoted Soil EC 1.234,56 instead of inflating it", () => {
    const csv = ["Timestamp,Temp(°C),Soil EC (mS/cm)", '2026-06-01T10:00:00Z,25,"1.234,56"'].join(
      "\n",
    );
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);

    expect(parsed.validRows[0]?.soil_ec ?? null).toBeNull();
    expect(inserts.some((row) => row.metric === "ec")).toBe(false);
    expect(parsed.rowWarnings).toEqual([
      {
        rowNumber: 1,
        reason: "ambiguous_comma_grouping",
        field: "soil_ec",
      },
    ]);
    expect(preview.rowWarnings).toEqual(parsed.rowWarnings);
  });

  it("still combines a Date column with a clock-only Time column", () => {
    const csv = "Date,Time,Temp(°C),Humidity\n2026-06-01,10:00,25,55\n";
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);

    expect(parsed.errors).toEqual([]);
    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0]?.captured_at).toBe("2026-06-01T10:00:00.000Z");
    expect(preview.validRows).toBe(1);
    expect(inserts.some((row) => row.metric === "temperature_c")).toBe(true);
  });
});
