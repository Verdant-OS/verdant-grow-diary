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
    const file = GgsCsvDeviceMismatchRules.fileDeviceIds(
      parseEnvironmentCSVText(DEVICE_B).validRows,
    );
    const stored = GgsCsvDeviceMismatchRules.storedDeviceIds(
      storedPayload("SYNTHETIC-DEVICE-A", "SYNTHETIC-SENSOR-A"),
    );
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
    const file = GgsCsvDeviceMismatchRules.fileDeviceIds(
      parseEnvironmentCSVText(DEVICE_A).validRows,
    );
    expect(
      GgsCsvDeviceMismatchRules.warning(file, {
        serials: ["SYNTHETIC-DEVICE-A"],
        sensors: ["SYNTHETIC-SENSOR-A"],
      }),
    ).toBeNull();
  });

  it("warns only for a file id that is not already stored", () => {
    expect(
      GgsCsvDeviceMismatchRules.warning(
        { serials: ["B"], sensors: ["SB"] },
        { serials: ["A", "B"], sensors: ["SA", "SB"] },
      ),
    ).toBeNull();
    const named = GgsCsvDeviceMismatchRules.warning(
      { serials: ["C"], sensors: ["SC"] },
      { serials: ["A", "B"], sensors: ["SA", "SB"] },
    );
    expect(named).toContain("device C");
    expect(named).not.toMatch(/already has[\s\S]*device C/);
    expect(
      GgsCsvDeviceMismatchRules.warning(
        { serials: ["NEW"], sensors: [] },
        { serials: ["OLD", "NEW"], sensors: [] },
      ),
    ).toBeNull();
    expect(
      GgsCsvDeviceMismatchRules.warning(
        { serials: ["ZONE-1"], sensors: ["Z1"] },
        { serials: ["ZONE-1", "ZONE-2"], sensors: ["Z1", "Z2"] },
      ),
    ).toBeNull();
    expect(
      GgsCsvDeviceMismatchRules.warning(
        { serials: ["FIRST"], sensors: ["S"] },
        { serials: [], sensors: [] },
      ),
    ).toBeNull();
  });

  it("names the stored device when the file adds another device beside it", () => {
    const warning = GgsCsvDeviceMismatchRules.warning(
      { serials: ["A", "B"], sensors: [] },
      { serials: ["A"], sensors: [] },
    );
    expect(warning).toContain("device B");
    expect(warning).toContain("already has Spider Farmer CSV data from device A");
    expect(warning).not.toContain("from .");
  });

  it("names the stored sensor when a GGS Pro file adds a zone beside it", () => {
    const warning = GgsCsvDeviceMismatchRules.warning(
      { serials: [], sensors: ["S1", "S2"] },
      { serials: [], sensors: ["S1"] },
    );
    expect(warning).toContain("sensor S2");
    expect(warning).toContain("already has Spider Farmer CSV data from sensor S1");
    expect(warning).not.toContain("from .");
  });

  it("uses sensor-id wording when the serial matches and the sensor id does not", () => {
    const warning = GgsCsvDeviceMismatchRules.warning(
      { serials: ["A"], sensors: ["S2"] },
      { serials: ["A"], sensors: ["S1"] },
    );
    expect(warning).toContain("sensor S2");
    expect(warning).toContain("sensor S1");
    expect(warning).not.toContain("devices do not match");
    expect(warning).toContain("sensor ids do not match");
  });

  it("does not borrow the file sensor id when the tent has a serial and no stored sensor", () => {
    const warning = GgsCsvDeviceMismatchRules.warning(
      { serials: ["B"], sensors: ["S-FILE"] },
      { serials: ["A"], sensors: [] },
    );
    expect(warning).toContain("device B");
    expect(warning).toContain("device A");
    expect(warning).not.toContain("S-FILE");
  });

  it("treats trimmed and case-different ids as the same device", () => {
    expect(
      GgsCsvDeviceMismatchRules.warning(
        { serials: [" 80F1b2b8091c "], sensors: [" 383938370d30393 "] },
        { serials: ["80F1B2B8091C"], sensors: ["383938370D30393"] },
      ),
    ).toBeNull();
  });

  it("accepts serials and sensor ids from the real Spider Farmer and GGS export fixtures", () => {
    const files = [
      "spider_farmer_primary_sparse_20260612214427.csv",
      "spider_farmer_primary_full_20260612214443.csv",
      "spider_farmer_sensor_only_20260612214453.csv",
      "ggs_app_export_air_only.csv",
      "ggs_app_export_air_soil_tent_a.csv",
      "ggs_app_export_air_soil_tent_b.csv",
      "ggs_app_export_soil_only.csv",
    ];
    const ids: string[] = [];
    for (const name of files) {
      const lines = readFixture(name)
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .filter((line) => line.length > 0);
      const headers = lines[0].split(",");
      const columns = ["deviceSerialnum", "sensorId"]
        .map((header) => headers.indexOf(header))
        .filter((index) => index >= 0);
      for (const line of lines.slice(1)) {
        const cells = line.split(",");
        for (const index of columns) {
          const id = (cells[index] ?? "").trim();
          if (id) ids.push(id);
        }
      }
    }
    expect(ids).toContain("80F1B2B8091C");
    expect(ids).toContain("383938370D30393");
    const unique = [...new Set(ids)];
    expect(unique.length).toBeGreaterThan(0);
    for (const id of unique) {
      expect(
        GgsCsvDeviceMismatchRules.serialEqualityOrFilter(id) ??
          GgsCsvDeviceMismatchRules.sensorEqualityOrFilter(id),
      ).not.toBeNull();
    }
  });

  it("stays silent when the tent has no device-tagged CSV data", () => {
    const file = GgsCsvDeviceMismatchRules.fileDeviceIds(
      parseEnvironmentCSVText(DEVICE_B).validRows,
    );
    expect(GgsCsvDeviceMismatchRules.warning(file, { serials: [], sensors: [] })).toBeNull();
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
          order() {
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

  it("keeps scanning when an exclusion row has a blank id", async () => {
    const client = {
      from() {
        let filter = "";
        let offset = 0;
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          or(filters: string) {
            filter = filters;
            return this;
          },
          order() {
            return this;
          },
          range(from: number) {
            offset = from;
            return this;
          },
          limit() {
            if (filter.includes("device_serial.neq.FILE") && offset === 0) {
              return Promise.resolve({
                data: [{ raw_payload: { device_serial: "   ", sensor_id: "" } }],
                error: null,
              });
            }
            if (filter.includes("device_serial.neq.FILE") && offset === 1) {
              return Promise.resolve({
                data: [{ raw_payload: storedPayload("STORED-OTHER", "SENSOR-OTHER") }],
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
      { serials: ["FILE"], sensors: [] },
      client,
    );
    expect(ids.serials).toContain("STORED-OTHER");
    expect(ids.complete).not.toBe(false);
  });

  it("orders each page by id and treats a capped scan as unknown", async () => {
    const orders: Array<{ column: string; ascending: boolean }> = [];
    const client = {
      from() {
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
            return this;
          },
          order(column: string, options: { ascending: boolean }) {
            orders.push({ column, ascending: options.ascending });
            return this;
          },
          limit() {
            if (filter.includes("device_serial.neq.") || filter.includes("device_serial.not.in.")) {
              return Promise.resolve({
                data: [{ raw_payload: storedPayload(`EXTRA-${orders.length}`, "S") }],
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
      { serials: ["FILE"], sensors: [] },
      client,
    );
    expect(orders.length).toBeGreaterThan(0);
    expect(orders.every((order) => order.column === "id" && order.ascending)).toBe(true);
    expect(ids.complete).toBe(false);
    expect(ids.serials).toEqual([]);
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

  it("disables confirm while the prior-device lookup is running and enables it after", async () => {
    let settle: (value: { serials: string[]; sensors: string[] }) => void = () => {};
    const lookup = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          settle = resolve;
        }),
    );
    const onConfirm = await openFile(DEVICE_B, "spider_farmer_ggs_device_b_synthetic.csv", lookup);
    await waitFor(() =>
      expect(screen.getByTestId("csv-import-confirm")).toHaveProperty("disabled", true),
    );
    expect(screen.getByTestId("csv-import-device-lookup").textContent).toContain(
      "Checking devices already stored on this tent.",
    );
    fireEvent.click(screen.getByTestId("csv-import-confirm"));
    expect(onConfirm).not.toHaveBeenCalled();
    settle({ serials: ["SYNTHETIC-DEVICE-A"], sensors: ["SYNTHETIC-SENSOR-A"] });
    await waitFor(() =>
      expect(screen.getByTestId("csv-import-confirm")).toHaveProperty("disabled", false),
    );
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

  it("re-enables confirm when the prior-device lookup fails", async () => {
    const lookup = vi.fn().mockRejectedValue(new Error("lookup down"));
    await openFile(DEVICE_B, "spider_farmer_ggs_device_b_synthetic.csv", lookup);
    await waitFor(() =>
      expect(screen.getByTestId("csv-import-confirm")).toHaveProperty("disabled", false),
    );
    expect(screen.queryByTestId("csv-import-device-mismatch")).toBeNull();
    expect(screen.getByTestId("csv-import-device-lookup").textContent).toContain(
      "Could not check prior devices.",
    );
  });

  it("re-enables confirm when the prior-device lookup does not finish", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const lookup = vi.fn().mockImplementation(() => new Promise(() => {}));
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
      value: [
        new File([DEVICE_B], "spider_farmer_ggs_device_b_synthetic.csv", { type: "text/csv" }),
      ],
    });
    fireEvent.change(input);
    await vi.advanceTimersByTimeAsync(0);
    await waitFor(() => expect(screen.getByTestId("csv-import-preview")).toBeTruthy());
    await waitFor(() =>
      expect(screen.getByTestId("csv-import-confirm")).toHaveProperty("disabled", true),
    );
    await vi.advanceTimersByTimeAsync(GgsCsvPriorDeviceLookup.lookupTimeoutMs);
    await waitFor(() =>
      expect(screen.getByTestId("csv-import-confirm")).toHaveProperty("disabled", false),
    );
    expect(screen.queryByTestId("csv-import-device-mismatch")).toBeNull();
    expect(screen.getByTestId("csv-import-device-lookup").textContent).toContain(
      "Could not check prior devices.",
    );
    vi.useRealTimers();
  });
});
