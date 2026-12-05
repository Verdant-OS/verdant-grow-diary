/**
 * Preview mapping must follow the parser: soil humidity is VWC, air humidity
 * stays relative humidity. GGS exports use Humi and HumiSoil.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnvironmentCSVText } from "@/lib/csvParser";
import {
  buildCsvPreview,
  buildCsvTimelinePreviewRows,
  suggestMapping,
} from "@/lib/csvSensorPreviewRules";

const ROOT = resolve(__dirname, "../..");
const read = (name: string) => readFileSync(resolve(ROOT, "fixtures/sensor-csv", name), "utf8");

const GGS = [
  "ggs_app_export_air_only.csv",
  "ggs_app_export_soil_only.csv",
  "ggs_app_export_air_soil_tent_a.csv",
  "ggs_app_export_air_soil_tent_b.csv",
] as const;

describe("csv preview soil humidity mapping", () => {
  it("maps soil humidity headers to vwc and air humidity headers to humidity", () => {
    expect(suggestMapping("humidity_soil").field).toBe("vwc");
    expect(suggestMapping("HumiSoil").field).toBe("vwc");
    expect(suggestMapping("soil_humidity").field).toBe("vwc");
    expect(suggestMapping("substrate humidity").field).toBe("vwc");
    expect(suggestMapping("Humidity").field).toBe("humidity");
    expect(suggestMapping("Humi").field).toBe("humidity");
    expect(suggestMapping("Relative Humidity").field).toBe("humidity");
    expect(suggestMapping("RH").field).toBe("humidity");
  });

  it("maps pore-water EC and pH to ec and ph, not vwc", () => {
    expect(suggestMapping("Substrate pore water EC (mS/cm)").field).toBe("ec");
    expect(suggestMapping("Soil pore water EC").field).toBe("ec");
    expect(suggestMapping("Substrate water pH").field).toBe("ph");
  });

  it("maps soil and substrate temperature to substrate_temperature and leaves water temperature unmapped", () => {
    for (const header of ["Soil Temp (C)", "Soil Temp (°C)", "Soil Temp ℃", "Soil Temp C"]) {
      expect(suggestMapping(header).field, header).toBe("substrate_temperature");
    }
    for (const header of ["Soil Temp", "Soil Temperature", "Substrate Temp"]) {
      expect(suggestMapping(header).field, header).toBeNull();
    }
    expect(suggestMapping("Humidity Soil Temp").field).toBeNull();
    expect(suggestMapping("Soil Water Temp").field).toBeNull();
    expect(suggestMapping("Soil Temp Humidity").field).toBeNull();
    expect(suggestMapping("Water Temp").field).toBeNull();
    expect(suggestMapping("Reservoir Water Temp").field).toBeNull();
    expect(suggestMapping("Air Temp (C)").field).toBe("temperature");
  });

  it("keeps a temperature qualifier on a soil-moisture header as vwc", () => {
    expect(suggestMapping("Soil Moisture Temp Compensated").field).toBe("vwc");
    expect(suggestMapping("Soil Water Content Temp Compensated").field).toBe("vwc");
    expect(suggestMapping("Soil Humidity Temp Compensated").field).toBe("vwc");
  });

  it("leaves configured soil temperature headers unmapped", () => {
    expect(suggestMapping("soil_temp_target_c").field).toBeNull();
    expect(suggestMapping("soil_temp_alarm_c").field).toBeNull();
  });

  it("maps water content to vwc only for soil and substrate headers", () => {
    expect(suggestMapping("Leaf Water Content (%)").field).toBeNull();
    expect(suggestMapping("Reservoir Water Content (L)").field).toBeNull();
  });

  it("leaves water potential, tension, suction, and pressure unmapped", () => {
    expect(suggestMapping("Substrate Water Potential").field).toBeNull();
    expect(suggestMapping("Soil Water Potential").field).toBeNull();
    expect(suggestMapping("Soil Water Tension").field).toBeNull();
    expect(suggestMapping("Substrate Water Pressure (kPa)").field).toBeNull();
  });

  it("leaves configured soil moisture headers unmapped", () => {
    for (const header of [
      "HumiSoilTarget",
      "HumiSoil_target_pct",
      "HumiSoil_alarm",
      "Soil Humidity Target",
      "soil_humidity_setpoint",
      "Soil Moisture Target",
      "Soil Moisture Alarm",
      "Soil VWC Limit",
      "Soil Water Content Target",
    ]) {
      expect(suggestMapping(header).field, header).toBeNull();
    }
  });

  it("lets EC and pH win over a temperature qualifier on soil and substrate headers", () => {
    expect(suggestMapping("Soil EC Temp Compensated").field).toBe("ec");
    expect(suggestMapping("Soil EC (Temp Compensated)").field).toBe("ec");
    expect(suggestMapping("Soil EC (25C temp comp)").field).toBe("ec");
    expect(suggestMapping("Substrate EC Temp").field).toBe("ec");
    expect(suggestMapping("Substrate pH Temperature Compensated").field).toBe("ph");
  });

  it("leaves Fahrenheit soil and substrate temperature headers unmapped", () => {
    for (const header of [
      "Soil Temp (F)",
      "Soil Temp (°F)",
      "Soil Temperature(℉)",
      "Soil Temp F",
      "Substrate Temp (F)",
    ]) {
      expect(suggestMapping(header).field, header).toBeNull();
    }
  });

  it("keeps the air temperature column when a soil temperature column is present", () => {
    const preview = buildCsvPreview(
      "timestamp,Air Temp,Soil Temp,Soil Temp (C)\n2026-06-01T10:00,24.1,78,22.0\n",
      "air-soil.csv",
    );
    expect(preview.ok).toBe(true);
    const air = preview.mappings.find((m) => m.header === "Air Temp");
    const soil = preview.mappings.find((m) => m.header === "Soil Temp");
    const soilC = preview.mappings.find((m) => m.header === "Soil Temp (C)");
    expect(air?.field).toBe("temperature");
    expect(soil?.field).toBeNull();
    expect(soilC?.field).toBe("substrate_temperature");
    expect(preview.flags.some((f) => f.code === "temp_unit_ambiguous")).toBe(false);
    const row = buildCsvTimelinePreviewRows(preview, 10)[0];
    expect(row.values.temperature).toBe("24.1");
    expect(row.values.substrate_temperature).toBe("22.0");
  });

  it("leaves numbered bare Humi headers unmapped", () => {
    expect(suggestMapping("Humi1").field).toBeNull();
    expect(suggestMapping("Humi 2").field).toBeNull();
  });

  it("maps soil humidity headers that carry a unit suffix or probe number to vwc", () => {
    expect(suggestMapping("Humidity Soil (%)").field).toBe("vwc");
    expect(suggestMapping("soil_humidity_pct").field).toBe("vwc");
    expect(suggestMapping("Soil Humidity 1").field).toBe("vwc");
    expect(suggestMapping("HumiSoil2").field).toBe("vwc");
    expect(suggestMapping("Soilmoisture CH1(%)").field).toBe("vwc");
  });

  it("keeps air humidity off vwc", () => {
    for (const header of ["Humidity", "Humi", "Relative Humidity", "RH", "humidity_pct"]) {
      expect(suggestMapping(header).field).not.toBe("vwc");
    }
  });

  it("agrees with the parser on GGS fixture humidity columns", () => {
    for (const name of GGS) {
      const text = read(name);
      const headers = text.split(/\r?\n/)[0].split(",");
      const parsed = parseEnvironmentCSVText(text, { sourceTimeZone: "America/Chicago" });
      const air = parsed.detectedColumns.humidity;
      if (air) {
        expect(suggestMapping(air).field, name).toBe("humidity");
        expect(parsed.validRows[0].humidity_pct, name).not.toBeNull();
      }
      if (headers.includes("HumiSoil")) {
        expect(suggestMapping("HumiSoil").field, name).toBe("vwc");
        expect(parsed.validRows[0].soil_moisture_pct, name).not.toBeNull();
        expect(parsed.detectedColumns.humidity, name).not.toBe("HumiSoil");
      }
    }
  });
});
