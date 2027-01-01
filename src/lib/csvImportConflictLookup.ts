/**
 * csvImportConflictLookup — read-only preview lookup of the readings a tent
 * already holds at a CSV file's own timestamps.
 *
 * Separate from the dedupe path on purpose. The dedupe query
 * (`SENSOR_READINGS_DEDUPE_SELECT_COLUMNS`) never selects a value or
 * raw_payload, and this lookup doesn't change that: it runs before Confirm, and
 * again before a retry when an insert's reply was lost. It decides no insert,
 * and only feeds the warning and the finish message.
 *
 * Scope: tent, source = csv, the file's metrics and timestamps, under the
 * signed-in grower's RLS. It selects the value and the probe ids, never the
 * whole raw_payload, and never writes.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  dedupeKeyOf,
  summarizeDedupeScope,
  type DedupeKeyParts,
} from "@/lib/csv-import/sensorReadingsBatchInsert";
import { collectCandidateCsvSensorPresenceKeys } from "@/lib/csvSensorPresenceService";
import {
  buildSensorReadingInserts,
  CSV_SENSOR_SOURCE,
  type CsvInsertScope,
  type SensorReadingInsert,
} from "@/lib/environmentCsvImportPersistence";
import {
  classifySkippedReadings,
  csvProbeIdentity,
  type ComparableReading,
  type CsvImportComparison,
} from "@/lib/csvImportConflictRules";
import type { ParsedEnvironmentRow } from "@/lib/csvParser";

export const CSV_CONFLICT_LOOKUP_TIMEOUT_MS = 15_000;

export const CSV_CONFLICT_LOOKUP_SELECT =
  "metric,captured_at,value,row_serial:raw_payload->raw_row->>deviceSerialnum,row_sensor:raw_payload->raw_row->>sensorId,device_serial:raw_payload->>device_serial,sensor_id:raw_payload->>sensor_id" as const;

export interface SavedReadingRow {
  metric: string;
  captured_at: string;
  value: number | string | null;
  row_serial?: string | null;
  row_sensor?: string | null;
  device_serial?: string | null;
  sensor_id?: string | null;
}

export interface SavedReadingsQuery {
  tentId: string;
  metrics: readonly string[];
  capturedAts: readonly string[];
  from: number;
  to: number;
}

export type ReadSavedReadingsPage = (
  query: SavedReadingsQuery,
) => Promise<{ rows: readonly SavedReadingRow[]; totalCount: number | null }>;

const selectSavedReadings = () =>
  supabase.from("sensor_readings").select(CSV_CONFLICT_LOOKUP_SELECT, { count: "exact" });

async function readFilteredPage(
  scoped: ReturnType<typeof selectSavedReadings>,
  query: SavedReadingsQuery,
): ReturnType<ReadSavedReadingsPage> {
  const { data, error, count } = await scoped
    .in("metric", [...query.metrics])
    .in("captured_at", [...query.capturedAts])
    .order("captured_at")
    .order("metric")
    .range(query.from, query.to);
  if (error || !data) throw new Error("Saved CSV readings unavailable");
  return { rows: data as unknown as SavedReadingRow[], totalCount: count ?? null };
}

const readPreviewPage: ReadSavedReadingsPage = (query) =>
  readFilteredPage(
    selectSavedReadings().eq("tent_id", query.tentId).eq("source", CSV_SENSOR_SOURCE),
    query,
  );

/** Same scope as the preview's read, filtered in the form the duplicate check uses. */
const readRetryPage: ReadSavedReadingsPage = (query) =>
  readFilteredPage(
    selectSavedReadings().in("tent_id", [query.tentId]).in("source", [CSV_SENSOR_SOURCE]),
    query,
  );

/**
 * Read what a tent holds at these readings' metrics and times. Never rejects: a
 * failed or slow read keeps what was read and reports `complete: false`.
 */
export async function readSavedReadings(
  inserts: readonly SensorReadingInsert[],
  tentId: string,
  isCancelled: () => boolean,
  readPage: ReadSavedReadingsPage = readRetryPage,
  timeoutMs = CSV_CONFLICT_LOOKUP_TIMEOUT_MS,
): Promise<{ saved: Map<string, ComparableReading>; complete: boolean }> {
  const saved = new Map<string, ComparableReading>();
  const metrics = summarizeDedupeScope(inserts)?.metrics ?? [];
  let stopped = false;

  const readAll = async (): Promise<boolean> => {
    // The existing bounded pager: 100 timestamps a read, 4 reads at a time.
    await collectCandidateCsvSensorPresenceKeys(
      inserts.map((insert) => insert.captured_at),
      async (capturedAts, from, to) => {
        const page = await readPage({ tentId, metrics, capturedAts, from, to });
        const keyed = page.rows.map((row) => {
          const parts: DedupeKeyParts = {
            tent_id: tentId,
            source: CSV_SENSOR_SOURCE,
            metric: row.metric,
            captured_at: row.captured_at,
          };
          const key = dedupeKeyOf(parts);
          const value = row.value == null ? NaN : Number(row.value);
          if (key && Number.isFinite(value) && !stopped) {
            saved.set(key, {
              value,
              ...csvProbeIdentity(
                row.row_serial || row.device_serial,
                row.row_sensor || row.sensor_id,
              ),
            });
          }
          return parts;
        });
        return { rows: keyed, totalCount: page.totalCount };
      },
      () => !stopped && !isCancelled(),
    );
    return !stopped && !isCancelled();
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const complete =
    metrics.length === 0
      ? true
      : await Promise.race([
          readAll().catch(() => false),
          new Promise<boolean>((resolve) => {
            timer = setTimeout(() => resolve(false), timeoutMs);
          }),
        ]);
  clearTimeout(timer);
  stopped = true;
  return { saved, complete };
}

/** Compare a parsed file with the tent's saved CSV readings. Never rejects. */
export async function compareCsvWithSavedReadings(
  rows: readonly ParsedEnvironmentRow[],
  scope: CsvInsertScope,
  isCancelled: () => boolean = () => false,
  readPage: ReadSavedReadingsPage = readPreviewPage,
  timeoutMs?: number,
): Promise<CsvImportComparison> {
  const inserts = buildSensorReadingInserts(rows, scope);
  const read = await readSavedReadings(inserts, scope.tent_id, isCancelled, readPage, timeoutMs);
  return { ...read, counts: classifySkippedReadings({ rows: inserts, saved: read.saved }) };
}
