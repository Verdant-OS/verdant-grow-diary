/**
 * Reads device serials and sensor ids already stored for one tent.
 * Selects raw_payload only.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  GgsCsvDeviceMismatchRules,
  type GgsCsvDeviceIdSets,
} from "@/lib/ggsCsvDeviceMismatchRules";

const PROBE_LIMIT = 1;
const MAX_EXTRA = 20;

type DeviceProbeQuery = {
  select(columns: string): DeviceProbeQuery;
  eq(column: string, value: string): DeviceProbeQuery;
  or(filters: string): DeviceProbeQuery;
  order(column: string, options: { ascending: boolean }): DeviceProbeQuery;
  range?(from: number, to: number): DeviceProbeQuery;
  limit(count: number): Promise<{
    data: { raw_payload: unknown }[] | null;
    error: { message: string } | null;
  }>;
};

type ScanEnd = "complete" | "capped" | "failed";

type DeviceProbeClient = {
  from(table: "sensor_readings"): DeviceProbeQuery;
};

export class GgsCsvPriorDeviceLookup {
  static readonly lookupTimeoutMs = 8_000;
  static readonly pendingNote = "Checking devices already stored on this tent.";
  static readonly unknownNote = "Could not check prior devices. You can still import.";
  static readonly lookupStatusTestId = "csv-import-device-lookup";

  static async probe(
    client: DeviceProbeClient,
    tentId: string,
    filter: string,
    limit: number,
    offset = 0,
  ): Promise<{ raw_payload: unknown }[] | null> {
    let query = client
      .from("sensor_readings")
      .select("raw_payload")
      .eq("tent_id", tentId)
      .eq("source", "csv")
      .or(filter)
      .order("id", { ascending: true });
    if (offset > 0) {
      if (!query.range) return null;
      query = query.range(offset, offset + limit - 1);
    }
    const { data, error } = await query.limit(limit);
    if (error || !data) return null;
    return data;
  }

  static async storedDeviceIds(
    tentId: string,
    file: GgsCsvDeviceIdSets,
    client: DeviceProbeClient = supabase as unknown as DeviceProbeClient,
  ): Promise<GgsCsvDeviceIdSets> {
    const empty = { serials: [] as string[], sensors: [] as string[], complete: true };
    const unknown = { serials: [] as string[], sensors: [] as string[], complete: false };
    const tent = tentId.trim();
    const serials = [...file.serials];
    const sensors = [...file.sensors];
    if (!tent || (serials.length === 0 && sensors.length === 0)) return empty;
    if (serials.length > 0 && !GgsCsvDeviceMismatchRules.differentSerialOrFilter(serials)) {
      return empty;
    }
    if (sensors.length > 0 && !GgsCsvDeviceMismatchRules.differentSensorOrFilter(sensors)) {
      return empty;
    }

    const foundSerials: string[] = [];
    const foundSensors: string[] = [];
    const absorb = (rows: { raw_payload: unknown }[]) => {
      const ids = GgsCsvDeviceMismatchRules.uniqueStoredDeviceIds(
        rows.map((row) => row.raw_payload),
      );
      for (const id of ids.serials) if (!foundSerials.includes(id)) foundSerials.push(id);
      for (const id of ids.sensors) if (!foundSensors.includes(id)) foundSensors.push(id);
    };

    for (const id of serials) {
      const filter = GgsCsvDeviceMismatchRules.serialEqualityOrFilter(id);
      if (!filter) return unknown;
      const rows = await GgsCsvPriorDeviceLookup.probe(client, tent, filter, PROBE_LIMIT);
      if (!rows) return unknown;
      absorb(rows);
    }

    const excludedSerials = new Set<string>(serials);
    const serialScan = await GgsCsvPriorDeviceLookup.collectBeyond(
      client,
      tent,
      excludedSerials,
      "serial",
      absorb,
    );
    if (serialScan !== "complete") return unknown;

    const excludedSensors = new Set<string>(sensors);
    for (const id of sensors) {
      const filter = GgsCsvDeviceMismatchRules.sensorEqualityOrFilter(id);
      if (!filter) return unknown;
      const rows = await GgsCsvPriorDeviceLookup.probe(client, tent, filter, PROBE_LIMIT);
      if (!rows) return unknown;
      absorb(rows);
    }
    const sensorScan = await GgsCsvPriorDeviceLookup.collectBeyond(
      client,
      tent,
      excludedSensors,
      "sensor",
      absorb,
    );
    if (sensorScan !== "complete") return unknown;

    return { serials: foundSerials, sensors: foundSensors, complete: true };
  }

  /** Skip blank id cells and keep scanning. A blank row is not the end of the tent. */
  private static async collectBeyond(
    client: DeviceProbeClient,
    tentId: string,
    excluded: Set<string>,
    kind: "serial" | "sensor",
    absorb: (rows: { raw_payload: unknown }[]) => void,
  ): Promise<ScanEnd> {
    let offset = 0;
    for (let n = 0; n < MAX_EXTRA; n += 1) {
      const filter =
        kind === "serial"
          ? GgsCsvDeviceMismatchRules.differentSerialOrFilter([...excluded])
          : GgsCsvDeviceMismatchRules.differentSensorOrFilter([...excluded]);
      if (!filter) return "complete";
      const rows = await GgsCsvPriorDeviceLookup.probe(client, tentId, filter, PROBE_LIMIT, offset);
      if (!rows) return "failed";
      if (rows.length === 0) return "complete";
      const ids = GgsCsvDeviceMismatchRules.uniqueStoredDeviceIds(
        rows.map((row) => row.raw_payload),
      );
      const fresh = (kind === "serial" ? ids.serials : ids.sensors).filter(
        (id) => !excluded.has(id),
      );
      absorb(rows);
      if (fresh.length === 0) {
        offset += rows.length;
        continue;
      }
      offset = 0;
      let stopped = false;
      for (const id of fresh) {
        const usable =
          kind === "serial"
            ? GgsCsvDeviceMismatchRules.serialEqualityOrFilter(id)
            : GgsCsvDeviceMismatchRules.sensorEqualityOrFilter(id);
        if (!usable) {
          stopped = true;
          break;
        }
        excluded.add(id);
      }
      if (stopped) return "failed";
    }
    return "capped";
  }
}
