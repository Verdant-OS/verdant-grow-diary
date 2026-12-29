/**
 * One implausible temperature must not flip a Celsius column to Fahrenheit.
 * Repro: a unitless Temperature column with 24 and a single 999 currently
 * infers °F, so 24 is stored as about -4.4 °C.
 */
import { describe, expect, it } from "vitest";
import { parseEnvironmentCSVText } from "@/lib/csvParser";

describe("csvParser temperature unit outliers", () => {
  it("does not treat Celsius 24 as Fahrenheit because one value is 999", () => {
    const csv = [
      "Timestamp,Temperature,RH",
      "2026-06-01T10:00:00Z,24,50",
      "2026-06-01T11:00:00Z,999,50",
    ].join("\n");
    const result = parseEnvironmentCSVText(csv);

    const kept = result.validRows.find((row) => row.raw_temperature === 24);
    expect(kept).toBeDefined();
    expect(kept!.temperature_c).toBe(24);
    expect(kept!.temperature_c).not.toBeCloseTo(-4.4, 1);
    expect(kept!.raw_temp_unit).not.toBe("F");
  });
});
