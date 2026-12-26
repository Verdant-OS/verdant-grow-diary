/**
 * Issue #3220: quoted decimal-comma EC must not inflate, and a standalone
 * Time column with a leading invalid timestamp must keep later valid rows.
 * Synthetic fixtures only.
 */
import { describe, expect, it } from "vitest";
import { parseEnvironmentCSVText } from "@/lib/csvParser";
import { buildCoveragePreview } from "@/lib/environmentCsvImportViewModel";
import { buildSensorReadingInserts } from "@/lib/environmentCsvImportPersistence";

const ZONE = { sourceTimeZone: "UTC" } as const;
const SCOPE = { user_id: "u1", grow_id: "g1", tent_id: "t1" } as const;

describe("csvParser #3220 decimal-comma EC and leading invalid Time", () => {
  it("does not inflate quoted Soil EC 1,5 to 15 and warns on that row", () => {
    const csv = ["Timestamp,Temp(°C),Soil EC (mS/cm)", '2026-06-01T10:00:00Z,25,"1,5"'].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);

    expect(parsed.errors).toEqual([]);
    expect(parsed.validRows[0]?.soil_ec).not.toBe(15);
    expect(parsed.validRows[0]?.soil_ec ?? null).toBeNull();
    expect(inserts.some((row) => row.metric === "ec" && row.value === 15)).toBe(false);
    expect(inserts.some((row) => row.metric === "ec")).toBe(false);
    expect(parsed.rowWarnings).toEqual([
      {
        rowNumber: 1,
        reason: "ambiguous_comma_grouping",
        field: "soil_ec",
      },
    ]);
    expect(preview.rowWarnings).toEqual(parsed.rowWarnings);
    expect(preview.validRows).toBe(1);
  });

  it("keeps thousands-grouped 1,500 µS/cm as 1.5 mS/cm in parser, preview, and inserts", () => {
    const csv = ["Timestamp,Temp(°C),Soil EC (µS/cm)", '2026-06-01T10:00:00Z,25,"1,500"'].join(
      "\n",
    );
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);

    expect(parsed.errors).toEqual([]);
    expect(parsed.skippedRows).toEqual([]);
    expect(parsed.validRows[0]?.soil_ec).toBe(1.5);
    expect(preview.validRows).toBe(1);
    expect(preview.skippedRows).toBe(0);
    expect(inserts.find((row) => row.metric === "ec")?.value).toBe(1.5);
  });

  it("still reads an explicit 1% humidity cell as 1% RH", () => {
    const csv = ["Timestamp,Temp(°C),Humidity", "2026-06-01T10:00:00Z,25,1%"].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);

    expect(parsed.skippedRows).toEqual([]);
    expect(parsed.validRows[0]?.humidity_pct).toBe(1);
    expect(preview.validRows).toBe(1);
    expect(inserts.find((row) => row.metric === "humidity_pct")?.value).toBe(1);
  });

  it("keeps a later valid Time row when the first standalone Time cell is N/A", () => {
    const csv = ["Time,Temp(°C),Humidity", "N/A,25,55", "2026-06-01T10:00:00Z,24,54"].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);

    expect(parsed.errors).toEqual([]);
    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0]?.rowNumber).toBe(2);
    expect(parsed.validRows[0]?.temperature_c).toBe(24);
    expect(parsed.validRows[0]?.humidity_pct).toBe(54);
    expect(parsed.skippedRows).toEqual([{ rowNumber: 1, reason: "invalid_timestamp" }]);
    expect(preview.validRows).toBe(1);
    expect(preview.skippedRows).toBe(1);
    expect(inserts.some((row) => row.metric === "temperature_c" && row.value === 24)).toBe(true);
    expect(inserts.every((row) => row.captured_at === parsed.validRows[0]?.captured_at)).toBe(true);
  });
});
