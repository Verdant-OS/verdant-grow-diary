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
  static fileDeviceIds(rows: readonly { raw_payload?: Record<string, string> | null }[]): {
    serials: string[];
    sensors: string[];
  } {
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
   * Warn only when a file serial or sensor id is not already stored.
   * A file that is a subset (one zone, the new controller after both
   * serials are stored, or a repeat of device B when A and B are stored)
   * stays silent. An empty tent stays silent. Confirm stays available.
   * Comparison trims and ignores case. The stored label uses stored ids
   * only, and never the file's own id.
   */
  static warning(file: GgsCsvDeviceIdSets, stored: GgsCsvDeviceIdSets): string | null {
    const fileSerials = GgsCsvDeviceMismatchRules.present(file.serials);
    const fileSensors = GgsCsvDeviceMismatchRules.present(file.sensors);
    if (fileSerials.length === 0 && fileSensors.length === 0) return null;
    const storedSerials = GgsCsvDeviceMismatchRules.present(stored.serials);
    const storedSensors = GgsCsvDeviceMismatchRules.present(stored.sensors);
    if (storedSerials.length === 0 && storedSensors.length === 0) return null;
    const missingSerials =
      storedSerials.length > 0 ? GgsCsvDeviceMismatchRules.absent(fileSerials, storedSerials) : [];
    const missingSensors =
      storedSensors.length > 0 ? GgsCsvDeviceMismatchRules.absent(fileSensors, storedSensors) : [];
    if (missingSerials.length === 0 && missingSensors.length === 0) return null;
    const fileLabel = GgsCsvDeviceMismatchRules.label(missingSerials, missingSensors);
    const storedLabel = GgsCsvDeviceMismatchRules.label(
      missingSerials.length > 0 ? GgsCsvDeviceMismatchRules.others(storedSerials, fileSerials) : [],
      missingSensors.length > 0 ? GgsCsvDeviceMismatchRules.others(storedSensors, fileSensors) : [],
    );
    const mismatch =
      missingSerials.length > 0 && missingSensors.length > 0
        ? "Those devices and sensor ids do not match."
        : missingSensors.length > 0
          ? "Those sensor ids do not match."
          : "Those devices do not match.";
    return `This file is Spider Farmer ${fileLabel}. This tent already has Spider Farmer CSV data from ${storedLabel}. ${mismatch} You can still import. The duplicate check only compares tent, source, metric, and time, so a wrong-device file can look like a full set of duplicates.`;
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

  /** Trimmed, case-folded identity. Hardware serials in the exports are hex. */
  private static key(id: string): string {
    return id.trim().toLowerCase();
  }

  private static present(ids: readonly string[]): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const id of ids) {
      const key = GgsCsvDeviceMismatchRules.key(id);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(id.trim());
    }
    return out;
  }

  private static absent(fileIds: readonly string[], storedIds: readonly string[]): string[] {
    const stored = new Set(storedIds.map((id) => GgsCsvDeviceMismatchRules.key(id)));
    return fileIds.filter((id) => !stored.has(GgsCsvDeviceMismatchRules.key(id)));
  }

  private static others(storedIds: readonly string[], fileIds: readonly string[]): string[] {
    const file = new Set(fileIds.map((id) => GgsCsvDeviceMismatchRules.key(id)));
    return storedIds.filter((id) => !file.has(GgsCsvDeviceMismatchRules.key(id)));
  }

  private static label(serials: readonly string[], sensors: readonly string[]): string {
    const serialLabel = serials.length > 0 ? serials.map((id) => `device ${id}`).join(" and ") : "";
    const sensorLabel = sensors.length > 0 ? sensors.map((id) => `sensor ${id}`).join(" and ") : "";
    if (serialLabel && sensorLabel) return `${serialLabel} (${sensorLabel})`;
    return serialLabel || sensorLabel;
  }
}
