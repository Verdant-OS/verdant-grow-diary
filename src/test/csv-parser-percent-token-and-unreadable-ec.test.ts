/**
 * Seat A follow-up: pct headers and a % sign on the cell are percent, and an
 * unreadable soil EC cell is counted without dropping temperature or RH.
 * Synthetic fixtures only.
 */
import { describe, expect, it } from "vitest";
import { parseEnvironmentCSVText } from "@/lib/csvParser";
import { buildCoveragePreview } from "@/lib/environmentCsvImportViewModel";

const ZONE = { sourceTimeZone: "UTC" } as const;

describe("csvParser percent tokens and unreadable soil EC", () => {
  it("reads humidity_pct values 1 and 0.5 as percent", () => {
    const csv = [
      "Timestamp,Temp(°C),humidity_pct",
      "2026-06-01T10:00:00Z,25,1",
      "2026-06-01T10:05:00Z,25,0.5",
    ].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    expect(parsed.skippedRows).toEqual([]);
    expect(parsed.validRows.map((row) => row.humidity_pct)).toEqual([1, 0.5]);
  });

  it("reads a 1% cell under a plain Humidity header as 1%", () => {
    const csv = ["Timestamp,Temp(°C),Humidity", "2026-06-01T10:00:00Z,25,1%"].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    expect(parsed.skippedRows).toEqual([]);
    expect(parsed.validRows[0]?.humidity_pct).toBe(1);
  });

  it("keeps temp and RH when a soil EC cell is unreadable and counts that cell", () => {
    const csv = [
      "Timestamp,Temp(°C),Humidity,Soil EC (mS/cm)",
      "2026-06-01T10:00:00Z,25,55,--",
      "2026-06-01T10:05:00Z,24,54,N/A",
    ].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    expect(parsed.validRows).toHaveLength(2);
    expect(parsed.validRows.map((row) => row.temperature_c)).toEqual([25, 24]);
    expect(parsed.validRows.map((row) => row.humidity_pct)).toEqual([55, 54]);
    expect(parsed.validRows.map((row) => row.soil_ec)).toEqual([null, null]);
    expect(parsed.skippedRows).toEqual([]);
    expect(parsed.unreadableSoilEcCells).toBe(2);
  });

  it("does not call an imported row skipped when its soil EC cell is unreadable", () => {
    const csv = ["Timestamp,Temp(°C),Soil EC (mS/cm)", "2026-06-01T10:00:00Z,25,--"].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0]?.soil_ec).toBeNull();
    expect(parsed.skippedRows).toEqual([]);
    expect(preview.validRows).toBe(1);
    expect(preview.skippedRows).toBe(0);
    expect(preview.partialMessage).toBeNull();
  });

  it("skips an EC-only unreadable row once", () => {
    const csv = ["Timestamp,Soil EC (mS/cm)", "2026-06-01T10:00:00Z,--"].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    const preview = buildCoveragePreview(parsed);
    expect(parsed.validRows).toEqual([]);
    expect(parsed.skippedRows).toEqual([{ rowNumber: 1, reason: "invalid_soil_ec" }]);
    expect(preview.validRows).toBe(0);
    expect(preview.skippedRows).toBe(1);
    expect(preview.partialMessage).toBeNull();
  });
});
