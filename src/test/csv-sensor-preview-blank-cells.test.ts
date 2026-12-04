import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { detectFlags, parseCsvText, suggestMappings } from "@/lib/csvSensorPreviewRules";

const SOIL = readFileSync(
  resolve(__dirname, "../../fixtures/sensor-csv/ggs_app_export_soil_only.csv"),
  "utf8",
);

function flagsFor(csv: string) {
  const { headers, rows } = parseCsvText(csv);
  return detectFlags(headers, rows, suggestMappings(headers));
}

/**
 * Soil-only GGS export plus a humidity column whose cells are empty or
 * whitespace. The timestamp and soil columns keep those rows in the sample.
 */
function soilWithBlankHumidity(): string {
  const lines = SOIL.trim().split(/\r?\n/);
  return [
    `${lines[0]},Humidity`,
    ...lines.slice(1).map((line, index) => `${line}${index % 2 === 0 ? "," : ",   "}`),
  ].join("\n");
}

describe("csv sensor preview blank cells", () => {
  it("does not treat a blank humidity column on a soil-only GGS export as stuck at 0", () => {
    const flags = flagsFor(soilWithBlankHumidity());
    expect(flags.some((flag) => flag.code === "humidity_stuck")).toBe(false);
  });

  it("still flags a humidity column whose readings are really 0", () => {
    const flags = flagsFor("humidity\n0\n0\n0\n");
    expect(flags.some((flag) => flag.code === "humidity_stuck")).toBe(true);
    expect(flags.find((flag) => flag.code === "humidity_stuck")?.message).toMatch(/stuck at 0/);
  });

  it("does not turn blank pH cells into zeros", () => {
    const flags = flagsFor(
      "pH,timestamp\n,2026-01-01T00:00\n   ,2026-01-01T01:00\n\t,2026-01-01T02:00\n",
    );
    expect(flags.some((flag) => flag.code === "ph_out_of_range")).toBe(false);
  });

  it("still flags a pH column whose readings are really 0", () => {
    const flags = flagsFor("pH\n0\n0\n0\n");
    expect(flags.some((flag) => flag.code === "ph_out_of_range")).toBe(true);
  });

  it("does not turn blank EC cells into zeros", () => {
    const flags = flagsFor(
      "EC uS/cm,timestamp\n,2026-01-01T00:00\n ,2026-01-01T01:00\n\t,2026-01-01T02:00\n",
    );
    expect(flags.some((flag) => flag.code === "ec_unit_ambiguous")).toBe(false);
  });
});
