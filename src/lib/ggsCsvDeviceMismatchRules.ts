/**
 * Warning-only comparison of a Spider Farmer GGS CSV device against
 * device ids already stored on the tent. Does not change the dedupe key
 * and does not block import.
 *
 * Prior devices live in sensor_readings.raw_payload: the CSV parser keeps
 * the export cells on raw_payload.deviceSerialnum and raw_payload.sensorId,
 * and the registry adapter writes device_serial, sensor_id, and the same
 * cells on raw_row. No extra column is required.
 */

export const GGS_CSV_DEVICE_MISMATCH_TEST_ID = "csv-import-device-mismatch" as const;

const DEVICE_TOKEN = /^[A-Za-z0-9_-]{1,64}$/;

export type GgsCsvDeviceIdSets = {
  serials: readonly string[];
  sensors: readonly string[];
};

export class GgsCsvDeviceMismatchRules {
  /** Non-empty device serial and sensor cells on parsed rows. First-seen order. */
  static fileDeviceIds(
    rows: readonly { raw_payload?: Record<string, string> | null }[],
  ): { serials: string[]; sensors: string[] } {
    const serials: string[] = [];
    const sensors: string[] = [];
    const seenSerial = new Set<string>();
    const seenSensor = new Set<string>();
    for (const row of rows) {
      const serial = GgsCsvDeviceMismatchRules.cell(row.raw_payload?.deviceSerialnum);
      const sensor = GgsCsvDeviceMismatchRules.cell(row.raw_payload?.sensorId);
      if (serial && !seenSerial.has(serial)) {
        seenSerial.add(serial);
        serials.push(serial);
      }
      if (sensor && !seenSensor.has(sensor)) {
        seenSensor.add(sensor);
        sensors.push(sensor);
      }
    }
    return { serials, sensors };
  }

  /** Device ids carried on one stored raw_payload. Blank values are ignored. */
  static storedDeviceIds(payload: unknown): { serials: string[]; sensors: string[] } {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return { serials: [], sensors: [] };
    }
    const record = payload as Record<string, unknown>;
    const serials: string[] = [];
    const sensors: string[] = [];
    const push = (bucket: string[], value: unknown) => {
      if (typeof value !== "string") return;
      const id = value.trim();
      if (!id || bucket.includes(id)) return;
      bucket.push(id);
    };
    const rawRow = record.raw_row;
    if (rawRow && typeof rawRow === "object" && !Array.isArray(rawRow)) {
      const row = rawRow as Record<string, unknown>;
      push(serials, row.deviceSerialnum);
      push(sensors, row.sensorId);
    }
    push(serials, record.device_serial);
    push(sensors, record.sensor_id);
    return { serials, sensors };
  }

  static uniqueStoredDeviceIds(storedPayloads: readonly unknown[]): {
    serials: string[];
    sensors: string[];
  } {
    const serials: string[] = [];
    const sensors: string[] = [];
    for (const payload of storedPayloads) {
      const ids = GgsCsvDeviceMismatchRules.storedDeviceIds(payload);
      for (const id of ids.serials) if (!serials.includes(id)) serials.push(id);
      for (const id of ids.sensors) if (!sensors.includes(id)) sensors.push(id);
    }
    return { serials, sensors };
  }

  /**
   * Warn when the tent already has a device serial or sensor id and that
   * set is not equal to the file's. A file with no device id, or a tent
   * with none stored, stays silent. Confirm stays available either way.
   */
  static warning(file: GgsCsvDeviceIdSets, stored: GgsCsvDeviceIdSets): string | null {
    const fileSerials = [...file.serials];
    const fileSensors = [...file.sensors];
    if (fileSerials.length === 0 && fileSensors.length === 0) return null;
    const storedSerials = [...stored.serials];
    const storedSensors = [...stored.sensors];
    if (storedSerials.length === 0 && storedSensors.length === 0) return null;
    const serialDiffers =
      fileSerials.length > 0 &&
      storedSerials.length > 0 &&
      !GgsCsvDeviceMismatchRules.sameSet(fileSerials, storedSerials);
    const sensorDiffers =
      fileSensors.length > 0 &&
      storedSensors.length > 0 &&
      !GgsCsvDeviceMismatchRules.sameSet(fileSensors, storedSensors);
    if (!serialDiffers && !sensorDiffers) return null;
    const fileLabel = GgsCsvDeviceMismatchRules.label(fileSerials, fileSensors);
    const storedLabel = GgsCsvDeviceMismatchRules.label(
      serialDiffers ? storedSerials : fileSerials,
      sensorDiffers ? storedSensors : fileSensors,
    );
    return `This file is Spider Farmer ${fileLabel}. This tent already has Spider Farmer CSV data from ${storedLabel}. Those devices do not match. You can still import. The duplicate check only compares tent, source, metric, and time, so a wrong-device file can look like a full set of duplicates.`;
  }

  static serialEqualityOrFilter(serial: string): string | null {
    if (!DEVICE_TOKEN.test(serial)) return null;
    return `raw_payload->>device_serial.eq.${serial},raw_payload->raw_row->>deviceSerialnum.eq.${serial}`;
  }

  static sensorEqualityOrFilter(sensor: string): string | null {
    if (!DEVICE_TOKEN.test(sensor)) return null;
    return `raw_payload->>sensor_id.eq.${sensor},raw_payload->raw_row->>sensorId.eq.${sensor}`;
  }

  static differentSerialOrFilter(serials: readonly string[]): string | null {
    if (serials.length === 0) return null;
    if (!serials.every((id) => DEVICE_TOKEN.test(id))) return null;
    if (serials.length === 1) {
      const id = serials[0];
      return `raw_payload->>device_serial.neq.${id},raw_payload->raw_row->>deviceSerialnum.neq.${id}`;
    }
    const list = serials.join(",");
    return `raw_payload->>device_serial.not.in.(${list}),raw_payload->raw_row->>deviceSerialnum.not.in.(${list})`;
  }

  static differentSensorOrFilter(sensors: readonly string[]): string | null {
    if (sensors.length === 0) return null;
    if (!sensors.every((id) => DEVICE_TOKEN.test(id))) return null;
    if (sensors.length === 1) {
      const id = sensors[0];
      return `raw_payload->>sensor_id.neq.${id},raw_payload->raw_row->>sensorId.neq.${id}`;
    }
    const list = sensors.join(",");
    return `raw_payload->>sensor_id.not.in.(${list}),raw_payload->raw_row->>sensorId.not.in.(${list})`;
  }

  private static cell(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
  }

  private static sameSet(left: readonly string[], right: readonly string[]): boolean {
    if (left.length !== right.length) return false;
    return left.every((id) => right.includes(id));
  }

  private static label(serials: readonly string[], sensors: readonly string[]): string {
    const serialLabel =
      serials.length > 0 ? serials.map((id) => `device ${id}`).join(" and ") : "";
    const sensorLabel =
      sensors.length > 0 ? sensors.map((id) => `sensor ${id}`).join(" and ") : "";
    if (serialLabel && sensorLabel) return `${serialLabel} (${sensorLabel})`;
    return serialLabel || sensorLabel;
  }
}
