/**
 * Regression: a Humidity (%) cell of 1 is 1% RH, and soil EC labelled µS/cm
 * converts into the app's mS/cm unit. Synthetic fixtures only.
 */
import { describe, expect, it } from "vitest";
import { parseEnvironmentCSVText } from "@/lib/csvParser";

const ZONE = { sourceTimeZone: "UTC" } as const;

describe("csvParser percent humidity and soil EC microsiemens", () => {
  it("reads Humidity (%) value 1 as 1% RH", () => {
    const csv = ["Timestamp,Temp(°C),Humidity (%)", "2026-06-01T10:00:00Z,25,1"].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    expect(parsed.errors).toEqual([]);
    expect(parsed.skippedRows).toEqual([]);
    expect(parsed.validRows[0]?.humidity_pct).toBe(1);
  });

  it("still scales a 0-1 fraction when the humidity header is not percent", () => {
    const csv = ["Timestamp,Temp(°C),Humidity", "2026-06-01T10:00:00Z,25,0.42"].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    expect(parsed.validRows[0]?.humidity_pct).toBe(42);
  });

  it("converts soil EC µS/cm 10 to 0.01 mS/cm and 1500 to 1.5 mS/cm", () => {
    const csv = [
      "Timestamp,Temp(°C),Soil EC (µS/cm)",
      "2026-06-01T10:00:00Z,25,10",
      "2026-06-01T11:00:00Z,25,1500",
    ].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    expect(parsed.errors).toEqual([]);
    expect(parsed.skippedRows).toEqual([]);
    expect(parsed.validRows.map((row) => row.soil_ec)).toEqual([0.01, 1.5]);
  });

  it("counts a rejected soil EC value in skippedRows", () => {
    const csv = [
      "Timestamp,Temp(°C),Soil EC (µS/cm)",
      "2026-06-01T10:00:00Z,25,50000",
      "2026-06-01T11:00:00Z,25,800",
    ].join("\n");
    const parsed = parseEnvironmentCSVText(csv, ZONE);
    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0]?.soil_ec).toBe(0.8);
    expect(parsed.skippedRows).toEqual([{ rowNumber: 1, reason: "invalid_soil_ec" }]);
  });
});
