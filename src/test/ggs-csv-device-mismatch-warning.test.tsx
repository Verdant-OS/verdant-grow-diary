/**
 * Spider Farmer GGS device mismatch is a review warning only.
 * Prior device ids come from stored raw_payload, not a new column.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { parseEnvironmentCSVText } from "@/lib/csvParser";
import { buildRegistryCsvInsertRows } from "@/lib/registryCsvInsertRowsAdapter";
import { GgsCsvDeviceMismatchRules } from "@/lib/ggsCsvDeviceMismatchRules";
import { GgsCsvPriorDeviceLookup } from "@/lib/ggsCsvPriorDeviceLookup";
import { EnvironmentCsvImportModal } from "@/components/EnvironmentCsvImportModal";

const ROOT = resolve(__dirname, "../..");
const readFixture = (name: string) =>
  readFileSync(resolve(ROOT, "fixtures/sensor-csv", name), "utf8");

const DEVICE_B = readFixture("spider_farmer_ggs_device_b_synthetic.csv");
const DEVICE_A = readFixture("spider_farmer_ggs_device_a_synthetic.csv");
const NO_DEVICE = readFixture("environment_no_room_id_synthetic.csv");

function storedPayload(serial: string, sensor: string) {
  return {
    csv_import: true,
    source_app: "spider_farmer",
    device_serial: serial,
    sensor_id: sensor,
    raw_row: { deviceSerialnum: serial, sensorId: sensor },
  };
}

describe("GgsCsvDeviceMismatchRules", () => {
  it("reads device serial and sensor id from a Spider Farmer export and stores both on raw_payload", () => {
    const parsed = parseEnvironmentCSVText(DEVICE_B);
    expect(parsed.validRows[0]?.raw_payload.deviceSerialnum).toBe("SYNTHETIC-DEVICE-B");
    expect(parsed.validRows[0]?.raw_payload.sensorId).toBe("SYNTHETIC-SENSOR-B");
    const built = buildRegistryCsvInsertRows({
      csvText: DEVICE_B,
      sourceApp: "spider_farmer",
      tentId: "tent-1",
      importBatchId: "batch-1",
    });
    expect(built.rows[0]?.raw_payload.device_serial).toBe("SYNTHETIC-DEVICE-B");
    expect(built.rows[0]?.raw_payload.sensor_id).toBe("SYNTHETIC-SENSOR-B");
    expect(built.rows[0]?.raw_payload.raw_row.deviceSerialnum).toBe("SYNTHETIC-DEVICE-B");
    const file = GgsCsvDeviceMismatchRules.fileDeviceIds(parsed.validRows);
    expect(file).toEqual({ serials: ["SYNTHETIC-DEVICE-B"], sensors: ["SYNTHETIC-SENSOR-B"] });
  });

  it("warns when the file device differs from a device already stored on the tent", () => {
    const file = GgsCsvDeviceMismatchRules.fileDeviceIds(parseEnvironmentCSVText(DEVICE_B).validRows);
    const stored = GgsCsvDeviceMismatchRules.storedDeviceIds(storedPayload("SYNTHETIC-DEVICE-A", "SYNTHETIC-SENSOR-A"));
    expect(stored.serials).toEqual(["SYNTHETIC-DEVICE-A"]);
    expect(stored.sensors).toEqual(["SYNTHETIC-SENSOR-A"]);
    const warning = GgsCsvDeviceMismatchRules.warning(file, {
      serials: ["SYNTHETIC-DEVICE-A"],
      sensors: ["SYNTHETIC-SENSOR-A"],
    });
    expect(warning).toContain("SYNTHETIC-DEVICE-B");
    expect(warning).toContain("SYNTHETIC-DEVICE-A");
    expect(warning).toContain("SYNTHETIC-SENSOR-B");
    expect(warning).toContain("SYNTHETIC-SENSOR-A");
  });

  it("stays silent when the stored device matches the file", () => {
    const file = GgsCsvDeviceMismatchRules.fileDeviceIds(parseEnvironmentCSVText(DEVICE_A).validRows);
    expect(
      GgsCsvDeviceMismatchRules.warning(file, {
        serials: ["SYNTHETIC-DEVICE-A"],
        sensors: ["SYNTHETIC-SENSOR-A"],
      }),
    ).toBeNull();
  });

  it("stays silent when the tent has no device-tagged CSV data", () => {
    const file = GgsCsvDeviceMismatchRules.fileDeviceIds(parseEnvironmentCSVText(DEVICE_B).validRows);
    expect(
      GgsCsvDeviceMismatchRules.warning(file, { serials: [], sensors: [] }),
    ).toBeNull();
  });

  it("leaves a file with no device id unchanged", () => {
    const parsed = parseEnvironmentCSVText(NO_DEVICE);
    expect(parsed.validRows.length).toBeGreaterThan(0);
    expect(GgsCsvDeviceMismatchRules.fileDeviceIds(parsed.validRows)).toEqual({
      serials: [],
      sensors: [],
    });
    expect(
      GgsCsvDeviceMismatchRules.warning(
        { serials: [], sensors: [] },
        { serials: ["SYNTHETIC-DEVICE-A"], sensors: ["SYNTHETIC-SENSOR-A"] },
      ),
    ).toBeNull();
  });
});

describe("GgsCsvPriorDeviceLookup", () => {
  it("returns stored serials and sensors found by equality and exclusion", async () => {
    const calls: string[] = [];
    const client = {
      from(table: "sensor_readings") {
        expect(table).toBe("sensor_readings");
        let filter = "";
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          or(filters: string) {
            filter = filters;
            calls.push(filters);
            return this;
          },
          limit() {
            if (filter.includes("device_serial.eq.SYNTHETIC-DEVICE-B")) {
              return Promise.resolve({ data: [], error: null });
            }
            if (filter.includes("device_serial.neq.SYNTHETIC-DEVICE-B")) {
              return Promise.resolve({
                data: [{ raw_payload: storedPayload("SYNTHETIC-DEVICE-A", "SYNTHETIC-SENSOR-A") }],
                error: null,
              });
            }
            return Promise.resolve({ data: [], error: null });
          },
        };
      },
    };
    const ids = await GgsCsvPriorDeviceLookup.storedDeviceIds(
      "tent-1",
      { serials: ["SYNTHETIC-DEVICE-B"], sensors: ["SYNTHETIC-SENSOR-B"] },
      client,
    );
    expect(calls[0]).toContain("device_serial.eq.SYNTHETIC-DEVICE-B");
    expect(ids.serials).toEqual(["SYNTHETIC-DEVICE-A"]);
    expect(ids.sensors).toEqual(["SYNTHETIC-SENSOR-A"]);
  });
});

async function openFile(
  csv: string,
  name: string,
  lookup?: (ids: { serials: readonly string[]; sensors: readonly string[] }) => Promise<{
    serials: readonly string[];
    sensors: readonly string[];
  }>,
) {
  const onConfirm = vi.fn().mockResolvedValue({ insertedCount: 1, error: null });
  render(
    <EnvironmentCsvImportModal
      open
      onOpenChange={() => {}}
      onConfirm={onConfirm}
      lookupDifferentGgsDeviceIds={lookup}
    />,
  );
  const input = screen.getByTestId("csv-import-file-input") as HTMLInputElement;
  Object.defineProperty(input, "files", {
    value: [new File([csv], name, { type: "text/csv" })],
  });
  fireEvent.change(input);
  await waitFor(() => expect(screen.getByTestId("csv-import-preview")).toBeTruthy());
  return onConfirm;
}

describe("import review device warning", () => {
  it("names both devices before confirm and still allows import", async () => {
    const lookup = vi.fn().mockResolvedValue({
      serials: ["SYNTHETIC-DEVICE-A"],
      sensors: ["SYNTHETIC-SENSOR-A"],
    });
    const onConfirm = await openFile(DEVICE_B, "spider_farmer_ggs_device_b_synthetic.csv", lookup);
    const warning = await screen.findByTestId("csv-import-device-mismatch");
    expect(warning.textContent).toContain("SYNTHETIC-DEVICE-B");
    expect(warning.textContent).toContain("SYNTHETIC-DEVICE-A");
    expect(screen.getByTestId("csv-import-confirm")).toHaveProperty("disabled", false);
    fireEvent.click(screen.getByTestId("csv-import-confirm"));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
  });

  it("shows no warning for the same device, no prior device, or a file without a device id", async () => {
    const same = vi.fn().mockResolvedValue({
      serials: ["SYNTHETIC-DEVICE-A"],
      sensors: ["SYNTHETIC-SENSOR-A"],
    });
    await openFile(DEVICE_A, "spider_farmer_ggs_device_a_synthetic.csv", same);
    await waitFor(() => expect(same).toHaveBeenCalled());
    expect(screen.queryByTestId("csv-import-device-mismatch")).toBeNull();
    cleanup();

    const none = vi.fn().mockResolvedValue({ serials: [], sensors: [] });
    await openFile(DEVICE_B, "spider_farmer_ggs_device_b_synthetic.csv", none);
    await waitFor(() => expect(none).toHaveBeenCalled());
    expect(screen.queryByTestId("csv-import-device-mismatch")).toBeNull();
    cleanup();

    const untouched = vi.fn();
    await openFile(NO_DEVICE, "environment_no_room_id_synthetic.csv", untouched);
    expect(untouched).not.toHaveBeenCalled();
    expect(screen.queryByTestId("csv-import-device-mismatch")).toBeNull();
  });
});
