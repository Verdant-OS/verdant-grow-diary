/**
 * csvImportConflictRules — pure comparison of CSV readings that share a saved
 * reading's dedupe key (tent, source, metric, time).
 *
 * The dedupe key names neither the value nor the probe, so a second probe's
 * readings look like repeats. These rules tell a true repeat from a conflict,
 * and keep "could not compare" as its own outcome. Warning and counting only:
 * nothing here changes the dedupe key, blocks an import, or picks a winner.
 *
 * No React, no Supabase, no clock.
 */
import { dedupeKeyOf, type DedupeKeyParts } from "@/lib/csv-import/sensorReadingsBatchInsert";

// ---------- soil probe scope ----------

export const SOIL_PROBE_SCOPE_CONTROLLER = "controller_level" as const;
export const SOIL_PROBE_SCOPE_SINGLE = "single_probe" as const;
export type SoilProbeScope = typeof SOIL_PROBE_SCOPE_CONTROLLER | typeof SOIL_PROBE_SCOPE_SINGLE;

/** The export doesn't say how the controller combines probes, so this never claims an average. */
export const CONTROLLER_SOIL_LABEL =
  "Controller soil (may average multiple probes; not a single probe)" as const;

const SOIL_METRICS: ReadonlySet<string> = new Set(["soil_temp_c", "soil_moisture_pct", "ec"]);

export function isSoilMetric(metric: string | null | undefined): boolean {
  return !!metric && SOIL_METRICS.has(metric);
}

export interface CsvProbeIdentity {
  serial: string | null;
  sensor: string | null;
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim().toLowerCase() || null;
}

/** Trimmed, case-folded ids, as the device mismatch check compares them. */
export function csvProbeIdentity(serial: unknown, sensor: unknown): CsvProbeIdentity {
  return { serial: text(serial), sensor: text(sensor) };
}

/** Null when the row names neither a probe nor a controller. */
export function soilProbeScopeOf(identity: CsvProbeIdentity): SoilProbeScope | null {
  if (identity.sensor) return SOIL_PROBE_SCOPE_SINGLE;
  return identity.serial ? SOIL_PROBE_SCOPE_CONTROLLER : null;
}

/** Scope of one parsed or stored original row (`raw_row`). */
export function soilProbeScopeOfRow(
  row: Record<string, unknown> | null | undefined,
): SoilProbeScope | null {
  return soilProbeScopeOf(csvProbeIdentity(row?.deviceSerialnum, row?.sensorId));
}

export function soilProbeScopeFromPayload(payload: unknown): SoilProbeScope | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const scope = (payload as Record<string, unknown>).soil_probe_scope;
  return scope === SOIL_PROBE_SCOPE_CONTROLLER || scope === SOIL_PROBE_SCOPE_SINGLE ? scope : null;
}

/** Scope of a history row, from the extracted field or the payload it carries. */
export function soilProbeScopeOfReading(row: object): SoilProbeScope | null {
  return (
    soilProbeScopeFromPayload(row) ??
    soilProbeScopeFromPayload((row as { raw_payload?: unknown }).raw_payload)
  );
}

// ---------- comparison ----------

export interface ComparableReading extends CsvProbeIdentity {
  value: number;
}

/** Saved readings found for this file, keyed by `dedupeKeyOf`. */
export type SavedReadings = ReadonlyMap<string, ComparableReading>;

export type ReadingMatch = "duplicate" | "conflict" | "uncompared";

/** Absorbs float round-trips only. Any real difference stays a conflict. */
function sameValue(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
}

export function compareReadings(
  metric: string,
  kept: ComparableReading,
  skipped: ComparableReading,
): ReadingMatch {
  if (!sameValue(kept.value, skipped.value)) return "conflict";
  if (kept.sensor && skipped.sensor) {
    return kept.sensor === skipped.sensor ? "duplicate" : "conflict";
  }
  if (kept.serial && skipped.serial && kept.serial !== skipped.serial) return "conflict";
  const keptScope = soilProbeScopeOf(kept);
  const skippedScope = soilProbeScopeOf(skipped);
  if (keptScope === skippedScope) return "duplicate";
  // One side names a single probe and the other only its controller.
  if (keptScope && skippedScope && isSoilMetric(metric)) return "conflict";
  return "uncompared";
}

export interface CsvSkipCounts {
  duplicateCount: number;
  /** Every skipped reading with a different value or probe. */
  conflictCount: number;
  /** The part of conflictCount that clashed with an earlier row in the same file. */
  fileConflictCount: number;
  uncomparedCount: number;
}

export const NO_CSV_SKIPS: CsvSkipCounts = {
  duplicateCount: 0,
  conflictCount: 0,
  fileConflictCount: 0,
  uncomparedCount: 0,
};

export interface CsvReadingLike extends DedupeKeyParts {
  value: number;
  raw_payload: { raw_row: Record<string, string> };
}

export function comparableFromCsvReading(row: CsvReadingLike): ComparableReading {
  const raw = row.raw_payload.raw_row;
  return { value: row.value, ...csvProbeIdentity(raw?.deviceSerialnum, raw?.sensorId) };
}

/**
 * Classify the readings an import skips. Mirrors `filterDuplicateRows`: a saved
 * reading wins over the file, and otherwise the first reading in the file wins.
 *
 * - `saved`: readings actually read back. Null means the caller made no
 *   comparison, and a saved key then counts as a duplicate as it always has.
 * - `savedKeys`: keys known to be saved, including any `saved` doesn't hold.
 *   Those can't be compared, so they are never called duplicates.
 * - `wasInserted`: readings this import wrote, when it has run.
 */
export function classifySkippedReadings<TRow extends CsvReadingLike>(args: {
  rows: readonly TRow[];
  saved: SavedReadings | null;
  savedKeys?: ReadonlySet<string>;
  wasInserted?: (row: TRow) => boolean;
}): CsvSkipCounts {
  const { rows, saved, savedKeys, wasInserted } = args;
  const counts = { ...NO_CSV_SKIPS };
  const firstInFile = new Map<string, ComparableReading>();
  const insertedKeys = new Set<string>();
  for (const row of rows) {
    const key = dedupeKeyOf(row);
    if (key === null) continue;
    const reading = comparableFromCsvReading(row);
    if (wasInserted?.(row)) {
      firstInFile.set(key, reading);
      insertedKeys.add(key);
      continue;
    }
    const savedReading = saved?.get(key);
    // A later read also returns what this import just wrote; that is not an earlier saved reading.
    const isSaved =
      savedReading !== undefined || (savedKeys?.has(key) === true && !insertedKeys.has(key));
    const kept = savedReading ?? (isSaved ? undefined : firstInFile.get(key));
    if (!kept) {
      if (!isSaved) firstInFile.set(key, reading);
      else if (saved) counts.uncomparedCount += 1;
      else counts.duplicateCount += 1;
      continue;
    }
    const match = compareReadings(row.metric, kept, reading);
    if (match === "duplicate") counts.duplicateCount += 1;
    else if (match === "uncompared") counts.uncomparedCount += 1;
    else {
      counts.conflictCount += 1;
      if (!savedReading) counts.fileConflictCount += 1;
    }
  }
  return counts;
}

/** What the preview found. Passed back on Confirm so the finish count agrees with it. */
export interface CsvImportComparison {
  saved: SavedReadings;
  /** False when the saved readings could not all be read. */
  complete: boolean;
  counts: CsvSkipCounts;
}

// ---------- copy ----------

export const CSV_CONFLICT_WARNING_TEST_ID = "csv-import-conflict-warning" as const;
export const CSV_COMPARISON_STATUS_TEST_ID = "csv-import-comparison-status" as const;
export const CSV_COMPARISON_PENDING_COPY = "Comparing this file with your saved readings." as const;
export const CSV_COMPARISON_UNKNOWN_COPY =
  "Could not compare this file with all of your saved readings. You can still import. The finish message will say if any readings could not be compared." as const;
export const CSV_CONFLICT_OTHER_DEVICE_COPY =
  "This file is also from a different device, sensor or room than this tent’s earlier Spider Farmer imports." as const;

function readings(n: number): string {
  return `${n} reading${n === 1 ? "" : "s"}`;
}

/** One warning for every conflict in the file, shown before Confirm. Null when there is none. */
export function buildCsvConflictWarning(
  counts: CsvSkipCounts,
  fromOtherDevice: boolean,
): string[] | null {
  if (counts.conflictCount === 0) return null;
  const lines: string[] = [];
  const savedConflicts = counts.conflictCount - counts.fileConflictCount;
  if (savedConflicts > 0) {
    const one = savedConflicts === 1;
    lines.push(
      `${readings(savedConflicts)} in this file ${one ? "has" : "have"} a different value or probe than the reading you already saved for the same time. Your saved readings stay. ${one ? "This one" : `These ${savedConflicts}`} won’t be saved.`,
    );
  }
  if (counts.fileConflictCount > 0) {
    const one = counts.fileConflictCount === 1;
    lines.push(
      `${readings(counts.fileConflictCount)} in this file ${one ? "has" : "have"} a different value or probe than an earlier row for the same time. Verdant keeps the first one in the file. ${one ? "This one" : `These ${counts.fileConflictCount}`} won’t be saved.`,
    );
  }
  if (fromOtherDevice) lines.push(CSV_CONFLICT_OTHER_DEVICE_COPY);
  lines.push("You can import the rest, or cancel and check that this is the right file and tent.");
  return lines;
}

/** The one status line beside the warning. Null when everything was compared. */
export function csvComparisonNote(comparison: CsvImportComparison | null): string | null {
  if (!comparison) return CSV_COMPARISON_PENDING_COPY;
  if (!comparison.complete) return CSV_COMPARISON_UNKNOWN_COPY;
  const n = comparison.counts.uncomparedCount;
  if (n === 0) return null;
  return `${readings(n)} in this file ${n === 1 ? "has" : "have"} the same value as ${n === 1 ? "one" : "ones"} Verdant keeps for the same time, but only one side names its probe. ${n === 1 ? "It" : "They"} could not be compared and won’t be saved.`;
}

/** Finish-message sentences for skipped readings that are not duplicates. */
export function buildCsvNotSavedNotes(
  conflictCount: number,
  fileConflictCount: number,
  uncomparedCount: number,
): string[] {
  const notes: string[] = [];
  const savedConflicts = conflictCount - fileConflictCount;
  if (savedConflicts > 0) {
    notes.push(
      `Kept your existing readings. ${savedConflicts} new ${savedConflicts === 1 ? "reading" : "readings"} had a different value or probe and ${savedConflicts === 1 ? "was" : "were"} not saved.`,
    );
  }
  if (fileConflictCount > 0) {
    notes.push(
      `Kept the first reading for each time in this file. ${fileConflictCount} later ${fileConflictCount === 1 ? "reading" : "readings"} had a different value or probe and ${fileConflictCount === 1 ? "was" : "were"} not saved.`,
    );
  }
  if (uncomparedCount > 0) {
    notes.push(
      `${readings(uncomparedCount)} could not be compared with the ${uncomparedCount === 1 ? "one" : "ones"} Verdant kept for the same time, and ${uncomparedCount === 1 ? "was" : "were"} not saved.`,
    );
  }
  return notes;
}
