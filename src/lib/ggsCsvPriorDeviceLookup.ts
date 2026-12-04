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
  limit(count: number): Promise<{
    data: { raw_payload: unknown }[] | null;
    error: { message: string } | null;
  }>;
};

type DeviceProbeClient = {
  from(table: "sensor_readings"): DeviceProbeQuery;
};

export class GgsCsvPriorDeviceLookup {
  static async probe(
    client: DeviceProbeClient,
    tentId: string,
    filter: string,
    limit: number,
  ): Promise<{ raw_payload: unknown }[] | null> {
    const { data, error } = await client
      .from("sensor_readings")
      .select("raw_payload")
      .eq("tent_id", tentId)
      .eq("source", "csv")
      .or(filter)
      .limit(limit);
    if (error || !data) return null;
    return data;
  }

  static async storedDeviceIds(
    tentId: string,
    file: GgsCsvDeviceIdSets,
    client: DeviceProbeClient = supabase as unknown as DeviceProbeClient,
  ): Promise<{ serials: string[]; sensors: string[] }> {
    const empty = { serials: [] as string[], sensors: [] as string[] };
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
      if (!filter) return empty;
      const rows = await GgsCsvPriorDeviceLookup.probe(client, tent, filter, PROBE_LIMIT);
      if (!rows) return empty;
      absorb(rows);
    }

    const excludedSerials = new Set<string>(serials);
    for (let n = 0; n < MAX_EXTRA; n += 1) {
      const filter = GgsCsvDeviceMismatchRules.differentSerialOrFilter([...excludedSerials]);
      if (!filter) break;
      const rows = await GgsCsvPriorDeviceLookup.probe(client, tent, filter, PROBE_LIMIT);
      if (!rows) return empty;
      if (rows.length === 0) break;
      const fresh = GgsCsvDeviceMismatchRules.uniqueStoredDeviceIds(
        rows.map((row) => row.raw_payload),
      ).serials.filter((id) => !excludedSerials.has(id));
      absorb(rows);
      if (fresh.length === 0) break;
      let stopped = false;
      for (const id of fresh) {
        if (!GgsCsvDeviceMismatchRules.serialEqualityOrFilter(id)) {
          stopped = true;
          break;
        }
        excludedSerials.add(id);
      }
      if (stopped) break;
    }

    const excludedSensors = new Set<string>(sensors);
    for (const id of sensors) {
      const filter = GgsCsvDeviceMismatchRules.sensorEqualityOrFilter(id);
      if (!filter) return empty;
      const rows = await GgsCsvPriorDeviceLookup.probe(client, tent, filter, PROBE_LIMIT);
      if (!rows) return empty;
      absorb(rows);
    }
    for (let n = 0; n < MAX_EXTRA; n += 1) {
      const filter = GgsCsvDeviceMismatchRules.differentSensorOrFilter([...excludedSensors]);
      if (!filter) break;
      const rows = await GgsCsvPriorDeviceLookup.probe(client, tent, filter, PROBE_LIMIT);
      if (!rows) return empty;
      if (rows.length === 0) break;
      const fresh = GgsCsvDeviceMismatchRules.uniqueStoredDeviceIds(
        rows.map((row) => row.raw_payload),
      ).sensors.filter((id) => !excludedSensors.has(id));
      absorb(rows);
      if (fresh.length === 0) break;
      let stopped = false;
      for (const id of fresh) {
        if (!GgsCsvDeviceMismatchRules.sensorEqualityOrFilter(id)) {
          stopped = true;
          break;
        }
        excludedSensors.add(id);
      }
      if (stopped) break;
    }

    return { serials: foundSerials, sensors: foundSensors };
  }
}
