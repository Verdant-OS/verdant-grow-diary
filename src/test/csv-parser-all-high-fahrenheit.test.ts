/**
 * A unitless temperature column whose values are all above 140 and at most 176
 * is Fahrenheit. Filtering those values as outliers must not skip the rows.
 */
import { describe, expect, it } from "vitest";
import { parseEnvironmentCSVText } from "@/lib/csvParser";

describe("csvParser all-high Fahrenheit columns", () => {
  it("imports 141, 145, and 150 as Fahrenheit instead of skipping them", () => {
    const csv = [
      "Timestamp,Temperature,RH",
      "2026-06-01T10:00:00Z,141,50",
      "2026-06-01T11:00:00Z,145,50",
      "2026-06-01T12:00:00Z,150,50",
    ].join("\n");
    const result = parseEnvironmentCSVText(csv);

    expect(result.validRows).toHaveLength(3);
    expect(result.validRows.map((row) => row.raw_temperature)).toEqual([141, 145, 150]);
    expect(result.validRows.every((row) => row.raw_temp_unit === "F")).toBe(true);
    expect(result.validRows[0].temperature_c).toBeCloseTo((141 - 32) * (5 / 9), 5);
    expect(result.validRows[1].temperature_c).toBeCloseTo((145 - 32) * (5 / 9), 5);
    expect(result.validRows[2].temperature_c).toBeCloseTo((150 - 32) * (5 / 9), 5);
  });
});
