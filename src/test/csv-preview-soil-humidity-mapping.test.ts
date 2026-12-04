/**
 * Preview mapping must follow the parser: soil humidity is VWC, air humidity
 * stays relative humidity. GGS exports use Humi and HumiSoil.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnvironmentCSVText } from "@/lib/csvParser";
import { suggestMapping } from "@/lib/csvSensorPreviewRules";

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

  it("maps soil and water temperature headers to temperature, not vwc", () => {
    expect(suggestMapping("Humidity Soil Temp").field).toBe("temperature");
    expect(suggestMapping("Soil Water Temp").field).toBe("temperature");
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
