/**
 * Synthetic-only vendor identity tests for the Spider Farmer device/sensor CSV
 * export dialect (`deviceSerialnum` + `Timestamp` + a Spider Farmer soil or air
 * header). All identifiers, filenames, and readings are made up.
 */
import { describe, expect, it } from "vitest";
import { CsvImportVendorIdentity } from "@/lib/csvImportVendorIdentity";
import { CSV_SOURCE_TAG, parseEnvironmentCSV } from "@/lib/csvParser";
import {
  buildSensorReadingInserts,
  CSV_SENSOR_SOURCE,
  type CsvInsertScope,
} from "@/lib/environmentCsvImportPersistence";

const CHICAGO = { sourceTimeZone: "America/Chicago" } as const;
const SCOPE: CsvInsertScope = {
  user_id: "user-synthetic-1",
  grow_id: "grow-synthetic-1",
  tent_id: "tent-synthetic-1",
  plant_id: null,
};

const HASHED_FILENAME = "a9b8c7d6e5f43210.csv";
const THP_SOIL_FILENAME = "thp_data_sensor_export_20270101000000.csv";

const SYNTHETIC_SOIL_EXPORT_HEADERS = [
  "\uFEFFdeviceSerialnum",
  "roomId",
  "sensorId",
  "temperature(°C)",
  "humidity",
  "vpd",
  "temperature(°F)",
  "co2",
  "Timestamp",
  "temperature_soil_f(°F)",
  "temperature_soil(°C)",
  "humidity_soil",
  "ec_soil",
] as const;

const SYNTHETIC_SOIL_ONLY_CSV = [
  SYNTHETIC_SOIL_EXPORT_HEADERS.join(","),
  "SYNTHETIC-CTRL-001,SYNTHETIC-ROOM-1,SYNTHETIC-PROBE-01,,,,,,2026-12-20 18:00:00,72.5,22.5,48.2,0.65",
  "SYNTHETIC-CTRL-001,SYNTHETIC-ROOM-1,SYNTHETIC-PROBE-01,,,,,,2026-12-20 18:05:00,72.7,22.6,48.0,0.66",
].join("\n");

const SYNTHETIC_AIR_EXPORT_CSV = [
  "\uFEFFdeviceSerialnum,temperature(°C),humidity,vpd,temperature(°F),co2,Timestamp,ppfd",
  "SYNTHETIC-CTRL-001,24.5,58.0,1.29,76.1,440,2026-12-20 18:00:00,520",
].join("\n");

describe("Spider Farmer device export vendor identity", () => {
  it("labels a soil export with a hashed or generic THP filename as Spider Farmer and keeps source csv", async () => {
    expect(
      CsvImportVendorIdentity.matchesSpiderFarmerDeviceExport(SYNTHETIC_SOIL_EXPORT_HEADERS),
    ).toBe(true);
    expect(CsvImportVendorIdentity.detect(HASHED_FILENAME, SYNTHETIC_SOIL_EXPORT_HEADERS)).toBe(
      "spider_farmer",
    );
    expect(CsvImportVendorIdentity.detect(THP_SOIL_FILENAME, SYNTHETIC_SOIL_EXPORT_HEADERS)).toBe(
      "spider_farmer",
    );

    const file = new File([SYNTHETIC_SOIL_ONLY_CSV], HASHED_FILENAME, { type: "text/csv" });
    const parsed = await parseEnvironmentCSV(file, CHICAGO);
    expect(parsed.errors).toEqual([]);
    expect(parsed.validRows).toHaveLength(2);
    expect(parsed.validRows[0].source_app).toBe("spider_farmer");
    expect(parsed.validRows[0].source_tag).toBe(CSV_SOURCE_TAG);
    expect(parsed.validRows[0].temperature_c).toBeNull();
    expect(parsed.validRows[0].humidity_pct).toBeNull();
    expect(parsed.validRows[0].soil_temp_c).toBe(22.5);
    expect(parsed.validRows[0].soil_moisture_pct).toBe(48.2);
    expect(parsed.validRows[0].soil_ec).toBe(0.65);

    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);
    expect(inserts).toHaveLength(6);
    expect(inserts.every((row) => row.source === CSV_SENSOR_SOURCE)).toBe(true);
    expect(inserts.every((row) => row.source === "csv")).toBe(true);
    expect(inserts.every((row) => row.raw_payload.source_app === "spider_farmer")).toBe(true);
    expect(CsvImportVendorIdentity.badgeForRows(inserts)).toBe("CSV · Spider Farmer");
  });

  it("labels a Spider Farmer air export with a hashed filename as Spider Farmer while keeping source csv", async () => {
    const file = new File([SYNTHETIC_AIR_EXPORT_CSV], HASHED_FILENAME, { type: "text/csv" });
    const parsed = await parseEnvironmentCSV(file, CHICAGO);
    expect(parsed.errors).toEqual([]);
    expect(parsed.validRows).toHaveLength(1);
    expect(parsed.validRows[0].source_app).toBe("spider_farmer");
    expect(parsed.validRows[0].source_tag).toBe("csv");

    const inserts = buildSensorReadingInserts(parsed.validRows, SCOPE);
    expect(inserts.every((row) => row.source === "csv")).toBe(true);
    expect(CsvImportVendorIdentity.badgeForRows(inserts)).toBe("CSV · Spider Farmer");
  });

  it("leaves matchesGgsAppExport unchanged and requires deviceSerialnum, Timestamp, and a Spider Farmer metric header together", () => {
    expect(CsvImportVendorIdentity.matchesGgsAppExport(["Timestamp", "humidity", "ec_soil"])).toBe(
      false,
    );
    expect(CsvImportVendorIdentity.matchesGgsAppExport(SYNTHETIC_SOIL_EXPORT_HEADERS)).toBe(false);

    // Generic Timestamp + humidity and other non-device exports stay unlabeled.
    expect(CsvImportVendorIdentity.detect(HASHED_FILENAME, ["Timestamp", "humidity"])).toBeNull();
    expect(
      CsvImportVendorIdentity.detect("generic_export.csv", [
        "Timestamp",
        "Temperature (°F)",
        "Relative Humidity (%)",
        "VPD (kPa)",
      ]),
    ).toBeNull();
    expect(
      CsvImportVendorIdentity.detect(HASHED_FILENAME, ["Timestamp", "humidity", "ec_soil"]),
    ).toBeNull();
    expect(
      CsvImportVendorIdentity.detect(HASHED_FILENAME, ["Timestamp", "humidity_soil", "ec_soil"]),
    ).toBeNull();

    // Missing a Spider Farmer soil or air header stays unlabeled.
    expect(
      CsvImportVendorIdentity.detect(HASHED_FILENAME, ["deviceSerialnum", "Timestamp"]),
    ).toBeNull();
    expect(
      CsvImportVendorIdentity.detect(HASHED_FILENAME, [
        "deviceSerialnum",
        "roomId",
        "sensorId",
        "Timestamp",
      ]),
    ).toBeNull();

    // Missing Timestamp stays unlabeled.
    expect(
      CsvImportVendorIdentity.detect(HASHED_FILENAME, [
        "deviceSerialnum",
        "humidity_soil",
        "ec_soil",
      ]),
    ).toBeNull();
  });

  it("keeps AC Infinity and Vivosun detection unchanged", () => {
    const genericHeaders = ["Timestamp", "Temperature (°F)", "Relative Humidity (%)"];
    expect(CsvImportVendorIdentity.detect("AC Infinity.csv", genericHeaders)).toBe("ac_infinity");
    expect(
      CsvImportVendorIdentity.detect("ac-infinity-export.csv", SYNTHETIC_SOIL_EXPORT_HEADERS),
    ).toBe("ac_infinity");
    expect(CsvImportVendorIdentity.detect("not-ac-infinity.csv", genericHeaders)).toBeNull();

    expect(CsvImportVendorIdentity.detect("vivosun-tent-log.csv", genericHeaders)).toBe("vivosun");
    expect(
      CsvImportVendorIdentity.detect("vivosun-export.csv", SYNTHETIC_SOIL_EXPORT_HEADERS),
    ).toBe("vivosun");
  });

  it("labels already-saved rows without source_app only when their saved headers match", () => {
    const matchingSavedRow = {
      source: "csv",
      raw_payload: {
        csv_import: true,
        source_tag: "csv",
        import_file_name: HASHED_FILENAME,
        raw_row: {
          deviceSerialnum: "SYNTHETIC-CTRL-001",
          Timestamp: "2026-12-20 18:00:00",
          humidity_soil: "48.2",
          ec_soil: "0.65",
        },
      },
    };
    const matchingBomSavedRow = {
      source: "csv",
      raw_payload: {
        csv_import: true,
        source_tag: "csv",
        raw_row: {
          "\uFEFFdeviceSerialnum": "SYNTHETIC-CTRL-001",
          Timestamp: "2026-12-20 18:00:00",
          "temperature(°C)": "24.5",
        },
      },
    };
    const genericSavedRow = {
      source: "csv",
      raw_payload: {
        csv_import: true,
        source_tag: "csv",
        import_file_name: HASHED_FILENAME,
        raw_row: {
          Timestamp: "2026-12-20 18:00:00",
          humidity: "55.0",
        },
      },
    };
    const metadataOnlySavedRow = {
      source: "csv",
      raw_payload: {
        csv_import: true,
        source_tag: "csv",
        import_file_name: HASHED_FILENAME,
        raw_row: {
          deviceSerialnum: "SYNTHETIC-CTRL-001",
          roomId: "SYNTHETIC-ROOM-1",
          Timestamp: "2026-12-20 18:00:00",
        },
      },
    };
    const noRawRowSavedRow = {
      source: "csv",
      raw_payload: {
        csv_import: true,
        source_tag: "csv",
        import_file_name: HASHED_FILENAME,
      },
    };

    expect(CsvImportVendorIdentity.fromStoredRow(matchingSavedRow)).toBe("Spider Farmer");
    expect(CsvImportVendorIdentity.badgeForRows([matchingSavedRow])).toBe("CSV · Spider Farmer");

    expect(CsvImportVendorIdentity.fromStoredRow(matchingBomSavedRow)).toBe("Spider Farmer");
    expect(CsvImportVendorIdentity.badgeForRows([matchingBomSavedRow])).toBe("CSV · Spider Farmer");

    expect(CsvImportVendorIdentity.fromStoredRow(genericSavedRow)).toBeNull();
    expect(CsvImportVendorIdentity.badgeForRows([genericSavedRow])).toBe("CSV");

    expect(CsvImportVendorIdentity.fromStoredRow(metadataOnlySavedRow)).toBeNull();
    expect(CsvImportVendorIdentity.badgeForRows([metadataOnlySavedRow])).toBe("CSV");

    expect(CsvImportVendorIdentity.fromStoredRow(noRawRowSavedRow)).toBeNull();
    expect(CsvImportVendorIdentity.badgeForRows([noRawRowSavedRow])).toBe("CSV");
  });
});
