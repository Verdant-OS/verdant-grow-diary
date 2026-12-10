/**
 * Characterization of today's generic 1-minute air-export CSV dialect.
 * Header: Timestamp, Temperature (°F), Relative Humidity (%), VPD (kPa).
 * Wall-clock minutes, every cell quoted. No source change in this slice.
 *
 * Case 7 documents that CsvImportVendorIdentity.detect returns null for this
 * filename and header. A later slice that starts detecting a vendor for this
 * dialect must update that assertion deliberately.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { dedupeKeyOf } from "@/lib/csv-import/sensorReadingsBatchInsert";
import { CsvImportVendorIdentity } from "@/lib/csvImportVendorIdentity";
import { parseEnvironmentCSVText, type ParsedEnvironmentRow } from "@/lib/csvParser";
import {
  buildSensorReadingInserts,
  CSV_SENSOR_SOURCE,
  type CsvInsertScope,
} from "@/lib/environmentCsvImportPersistence";
import { SaturatedReadingRunRules } from "@/lib/saturatedReadingRunRules";

const FIXTURE_PATH = resolve(
  __dirname,
  "../../fixtures/sensor-csv/generic_1min_air_export_excerpt.csv",
);
const FIXTURE_TEXT = readFileSync(FIXTURE_PATH, "utf8");
const FILE_NAME = "generic_1min_air_export_excerpt.csv";
const HEADERS = ["Timestamp", "Temperature (°F)", "Relative Humidity (%)", "VPD (kPa)"] as const;
const CHICAGO = { sourceTimeZone: "America/Chicago" } as const;
const ROW_COUNT = 240;
const SCOPE: CsvInsertScope = {
  user_id: "user-generic-air",
  grow_id: "grow-generic-air",
  tent_id: "tent-generic-air",
  plant_id: null,
};

class GenericAirExportProbe {
  static headerLine(): string {
    return `"${HEADERS.join('","')}"`;
  }

  static dataLines(text: string): string[] {
    return text.replace(/\n$/, "").split("\n").slice(1);
  }

  static quotedRow(timestamp: string, tempF: string, rh: string, vpd: string): string {
    return `"${timestamp}","${tempF}","${rh}","${vpd}"`;
  }

  static withExtraRows(text: string, rows: readonly string[]): string {
    const body = text.endsWith("\n") ? text : `${text}\n`;
    return `${body}${rows.join("\n")}\n`;
  }

  static fahrenheitToCelsius(fahrenheit: number): number {
    return (fahrenheit - 32) / 1.8;
  }

  static timesFourHundredIsInteger(celsius: number): boolean {
    const scaled = celsius * 400;
    return Math.abs(scaled - Math.round(scaled)) < 1e-6;
  }

  static identicalTemperatureRunLengths(rows: readonly ParsedEnvironmentRow[]): number[] {
    const lengths: number[] = [];
    let run = 1;
    for (let i = 1; i < rows.length; i += 1) {
      const prev = rows[i - 1].raw_temperature;
      const next = rows[i].raw_temperature;
      if (prev != null && prev === next) {
        run += 1;
        continue;
      }
      if (run > 1) lengths.push(run);
      run = 1;
    }
    if (run > 1) lengths.push(run);
    return lengths;
  }
}

describe("generic 1-minute air export", () => {
  it("leaves every row unresolved without a zone and accepts America/Chicago", () => {
    const unzoned = parseEnvironmentCSVText(FIXTURE_TEXT);
    expect(unzoned.errors).toEqual([]);
    expect(unzoned.validRows).toHaveLength(0);
    expect(unzoned.skippedRows).toHaveLength(0);
    expect(unzoned.unresolvedTimeRows).toHaveLength(ROW_COUNT);
    expect(
      unzoned.unresolvedTimeRows?.every((row) => row.reason === "needs_source_time_zone"),
    ).toBe(true);

    const parsed = parseEnvironmentCSVText(FIXTURE_TEXT, CHICAGO);
    expect(parsed.errors).toEqual([]);
    expect(parsed.skippedRows).toHaveLength(0);
    expect(parsed.unresolvedTimeRows).toEqual([]);
    expect(parsed.validRows).toHaveLength(ROW_COUNT);
    expect(parsed.validRows[0].captured_at).toBe("2026-12-09T06:00:00.000Z");
    expect(parsed.detectedColumns).toMatchObject({
      timestamp: "Timestamp",
      temperature: "Temperature (°F)",
      humidity: "Relative Humidity (%)",
      vpd: "VPD (kPa)",
    });
  });

  it("reads °F from the header and stores unrounded Celsius", () => {
    const parsed = parseEnvironmentCSVText(FIXTURE_TEXT, CHICAGO);
    expect(parsed.isAmbiguous).toBe(false);
    expect(parsed.validRows[0].raw_temp_unit).toBe("F");
    for (const row of parsed.validRows) {
      expect(row.raw_temp_unit).toBe("F");
      expect(row.raw_temperature).not.toBeNull();
      const expected = GenericAirExportProbe.fahrenheitToCelsius(row.raw_temperature as number);
      expect(row.temperature_c).toBeCloseTo(expected, 9);
      expect(GenericAirExportProbe.timesFourHundredIsInteger(row.temperature_c as number)).toBe(
        true,
      );
    }
  });

  it("keeps the 98.5010 °F peak and skips only an out-of-range temperature", () => {
    const parsed = parseEnvironmentCSVText(FIXTURE_TEXT, CHICAGO);
    const peak = parsed.validRows.find((row) => row.raw_payload.Timestamp === "2026-12-09 02:13");
    expect(peak).toBeDefined();
    expect(peak?.raw_temperature).toBe(98.501);
    expect(peak?.temperature_c).toBeCloseTo(36.945, 6);
    expect(parsed.skippedRows.some((row) => row.reason === "invalid_temperature")).toBe(false);

    const hot = GenericAirExportProbe.withExtraRows(FIXTURE_TEXT, [
      GenericAirExportProbe.quotedRow("2026-12-09 04:00", "176.2", "50.0000", "1.5000"),
    ]);
    const hotParsed = parseEnvironmentCSVText(hot, CHICAGO);
    expect(hotParsed.validRows).toHaveLength(ROW_COUNT);
    expect(hotParsed.skippedRows).toEqual([
      { rowNumber: ROW_COUNT + 1, reason: "invalid_temperature" },
    ]);

    const highVpd = GenericAirExportProbe.withExtraRows(FIXTURE_TEXT, [
      GenericAirExportProbe.quotedRow("2026-12-09 04:01", "80.0000", "50.0000", "10.5000"),
    ]);
    const highVpdParsed = parseEnvironmentCSVText(highVpd, CHICAGO);
    const kept = highVpdParsed.validRows.find(
      (row) => row.raw_payload.Timestamp === "2026-12-09 04:01",
    );
    expect(highVpdParsed.skippedRows).toEqual([]);
    expect(kept).toBeDefined();
    expect(kept?.raw_payload["VPD (kPa)"]).toBe("10.5000");
    expect(kept?.vpd_source).toBe("derived");
    expect(kept?.vpd_kpa).not.toBeCloseTo(10.5, 6);
  });

  it("derives VPD from a blank VPD cell and keeps temperature when RH is blank", () => {
    const text = GenericAirExportProbe.withExtraRows(FIXTURE_TEXT, [
      GenericAirExportProbe.quotedRow("2026-12-09 04:10", "80.0000", "50.0000", ""),
      GenericAirExportProbe.quotedRow("2026-12-09 04:11", "81.0000", "", "1.2500"),
    ]);
    const parsed = parseEnvironmentCSVText(text, CHICAGO);
    const blankVpd = parsed.validRows.find(
      (row) => row.raw_payload.Timestamp === "2026-12-09 04:10",
    );
    const blankRh = parsed.validRows.find(
      (row) => row.raw_payload.Timestamp === "2026-12-09 04:11",
    );
    expect(blankVpd?.vpd_source).toBe("derived");
    expect(blankVpd?.vpd_kpa).not.toBeNull();
    expect(blankVpd?.temperature_c).not.toBeNull();
    expect(blankRh?.humidity_pct).toBeNull();
    expect(blankRh?.temperature_c).not.toBeNull();
    expect(blankRh?.raw_temp_unit).toBe("F");
  });

  it("builds three csv history inserts per valid row", () => {
    const parsed = parseEnvironmentCSVText(FIXTURE_TEXT, CHICAGO);
    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);
    expect(inserts).toHaveLength(ROW_COUNT * 3);
    const byCapture = new Map<string, typeof inserts>();
    for (const insert of inserts) {
      const group = byCapture.get(insert.captured_at) ?? [];
      group.push(insert);
      byCapture.set(insert.captured_at, group);
    }
    expect(byCapture.size).toBe(ROW_COUNT);
    for (const group of byCapture.values()) {
      expect(group.map((insert) => insert.metric).sort()).toEqual([
        "humidity_pct",
        "temperature_c",
        "vpd_kpa",
      ]);
      for (const insert of group) {
        expect(insert.source).toBe(CSV_SENSOR_SOURCE);
        expect(insert.source).toBe("csv");
        expect(insert.raw_payload.raw_row).toEqual({
          Timestamp: expect.any(String),
          "Temperature (°F)": expect.any(String),
          "Relative Humidity (%)": expect.any(String),
          "VPD (kPa)": expect.any(String),
        });
        expect(Object.keys(insert.raw_payload.raw_row)).toHaveLength(4);
        expect(insert.raw_payload.time_provenance).toBeDefined();
        expect(insert.raw_payload.time_provenance?.basis).toBe("source_time_zone");
      }
      const vpd = group.find((insert) => insert.metric === "vpd_kpa");
      expect(vpd?.raw_payload.vpd_source).toBe("csv");
    }
  });

  it("repeats the same dedupe keys when inserts are built twice", () => {
    const parsed = parseEnvironmentCSVText(FIXTURE_TEXT, CHICAGO);
    const first = buildSensorReadingInserts(parsed.validRows, SCOPE)
      .map((row) => dedupeKeyOf(row))
      .filter((key): key is string => key != null);
    const second = buildSensorReadingInserts(parsed.validRows, SCOPE)
      .map((row) => dedupeKeyOf(row))
      .filter((key): key is string => key != null);
    expect(first).toHaveLength(ROW_COUNT * 3);
    expect(new Set(first).size).toBe(first.length);
    expect(new Set(second)).toEqual(new Set(first));
    expect(second).toHaveLength(first.length);
  });

  it("does not detect a vendor for this filename and header", () => {
    // Characterization of today's behavior. A later slice that detects a
    // vendor for this dialect must update this assertion deliberately.
    expect(CsvImportVendorIdentity.detect(FILE_NAME, HEADERS)).toBeNull();
    expect(GenericAirExportProbe.headerLine()).toContain("Temperature (°F)");
  });

  it("does not flag a short identical-temperature run as saturated", () => {
    expect(SaturatedReadingRunRules.minimumRunLength).toBe(12);
    const parsed = parseEnvironmentCSVText(FIXTURE_TEXT, CHICAGO);
    const lengths = GenericAirExportProbe.identicalTemperatureRunLengths(parsed.validRows);
    expect(lengths.length).toBeGreaterThan(0);
    expect(Math.max(...lengths)).toBeLessThanOrEqual(3);
    expect(Math.max(...lengths)).toBeGreaterThanOrEqual(2);

    const samples = parsed.validRows.map((row, index) => ({
      value: row.raw_temperature,
      at: row.raw_payload.Timestamp ?? null,
      index,
    }));
    expect(SaturatedReadingRunRules.findRuns("humidity_pct", samples)).toEqual([]);

    const twoAtRail = [0, 1].map((index) => ({
      value: 100 as number | null,
      at: `2026-12-09 05:0${index}`,
      index,
    }));
    expect(SaturatedReadingRunRules.findRuns("humidity_pct", twoAtRail)).toEqual([]);
  });
});
