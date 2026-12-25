/**
 * Review follow-up for issue #3220: a leading-zero comma group must not be
 * treated as thousands grouping, and a signed thousands group must still parse.
 * Synthetic fixtures only.
 */
import { describe, expect, it } from "vitest";
import { parseEnvironmentCSVText } from "@/lib/csvParser";
import { buildCoveragePreview } from "@/lib/environmentCsvImportViewModel";
import { buildSensorReadingInserts } from "@/lib/environmentCsvImportPersistence";

const ZONE = { sourceTimeZone: "UTC" } as const;
const SCOPE = { user_id: "u1", grow_id: "g1", tent_id: "t1" } as const;

describe("CSV comma grouping review follow-up for #3220", () => {
  it("does not inflate quoted Soil EC 0,015 to 15", () => {
    const csv = ["Timestamp,Temp(°C),Soil EC (mS/cm)", '2026-06-01T10:00:00Z,25,"0,015"'].join(
      "\n",
    );
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);

    expect(parsed.validRows[0]?.soil_ec).not.toBe(15);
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

  it("keeps a signed thousands-grouped +1,500 µS/cm as 1.5 mS/cm", () => {
    const csv = ["Timestamp,Temp(°C),Soil EC (µS/cm)", '2026-06-01T10:00:00Z,25,"+1,500"'].join(
      "\n",
    );
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);

    expect(parsed.errors).toEqual([]);
    expect(parsed.skippedRows).toEqual([]);
    expect(parsed.validRows[0]?.soil_ec).toBe(1.5);
    expect(preview.validRows).toBe(1);
    expect(inserts.find((row) => row.metric === "ec")?.value).toBe(1.5);
  });
});
