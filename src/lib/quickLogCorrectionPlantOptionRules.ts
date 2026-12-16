/**
 * Pure rules for the Plant picker in the "Correct this Quick Log entry" dialog.
 *
 * Audit finding (2026-12-14 QA run, QA-SYNTH grow): the picker listed every
 * active plant the account owns, so an entry on a test grow could be moved
 * onto a real plant in another grow. The server function only checks that the
 * chosen plant is owned and has a grow; it does not check that the plant is in
 * the entry's own grow. This picker is the only fence, so it fails closed.
 *
 * Scope rule:
 *   - The picker offers active plants whose `grow_id` equals the ENTRY'S OWN
 *     grow, and nothing else. A plant with no `grow_id` is never offered: the
 *     server rejects it as a target, and its grow cannot be proven.
 *   - The entry's own grow is the `grow_id` saved on the entry's own row
 *     (`grow_events` for a grow event, `diary_entries` for a diary entry),
 *     read by the entry's id. Nothing a screen passes in stands in for it:
 *     the Timeline passes the ACTIVE grow for an entry whose loaded shape has
 *     no grow (review finding on PR #3258), and history panels pass no grow at
 *     all. A tent or a current plant is not used either: a tent can be
 *     reused by a later grow and a plant can be rehomed after the entry was
 *     saved.
 *   - No readable entry row, or a row with no grow → no options.
 *   - The entry's tent never narrows the list. Plants move between tents
 *     during a grow (veg to flower), so a tent filter on the plant's current
 *     tent would hide the right plant for an older entry.
 *
 * Read-only, pure logic. No React, no Supabase, no I/O, no clock, no writes.
 */
import { isInactiveQuickLogPlant } from "@/lib/quickLogPlantOptionRules";

export const QUICKLOG_CORRECTION_PLANT_OPTIONS_QUERY_KEY = "quicklog_correction_plants";

export const QUICKLOG_CORRECTION_UNNAMED_PLANT_LABEL = "Unnamed plant";

/** Which saved entry is being corrected. Same ids as the Quick Log entry handle. */
export interface QuickLogCorrectionEntryRef {
  growEventId?: string | null;
  diaryEntryId?: string | null;
}

export interface NormalizedQuickLogCorrectionEntryRef {
  growEventId: string | null;
  diaryEntryId: string | null;
}

export type QuickLogCorrectionEntryTable = "grow_events" | "diary_entries";

/** One read of the entry's own row. */
export interface QuickLogCorrectionEntryLookup {
  table: QuickLogCorrectionEntryTable;
  id: string;
}

/** The part of the entry's own row the picker needs. */
export interface QuickLogCorrectionEntryRow {
  grow_id?: string | null;
}

export interface QuickLogCorrectionPlantCandidate {
  id?: string | null;
  name?: string | null;
  grow_id?: string | null;
  tent_id?: string | null;
  is_archived?: boolean | null;
  archived_at?: string | null;
  merged_into_plant_id?: string | null;
}

export interface QuickLogCorrectionPlantOption {
  id: string;
  name: string;
}

function normalizeId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeQuickLogCorrectionEntryRef(
  ref: QuickLogCorrectionEntryRef | null | undefined,
): NormalizedQuickLogCorrectionEntryRef {
  return {
    growEventId: normalizeId(ref?.growEventId),
    diaryEntryId: normalizeId(ref?.diaryEntryId),
  };
}

/** False when no saved entry is named: there is no row to read a grow from. */
export function hasQuickLogCorrectionEntryRef(
  ref: QuickLogCorrectionEntryRef | null | undefined,
): boolean {
  const normalized = normalizeQuickLogCorrectionEntryRef(ref);
  return normalized.growEventId !== null || normalized.diaryEntryId !== null;
}

/**
 * The entry rows to read, in order: the grow event first, then the diary
 * entry. The first row that exists gives the entry's grow.
 */
export function listQuickLogCorrectionEntryLookups(
  ref: QuickLogCorrectionEntryRef | null | undefined,
): QuickLogCorrectionEntryLookup[] {
  const normalized = normalizeQuickLogCorrectionEntryRef(ref);
  const lookups: QuickLogCorrectionEntryLookup[] = [];
  if (normalized.growEventId !== null) {
    lookups.push({ table: "grow_events", id: normalized.growEventId });
  }
  if (normalized.diaryEntryId !== null) {
    lookups.push({ table: "diary_entries", id: normalized.diaryEntryId });
  }
  return lookups;
}

/** The entry's own grow, from the entry's own row. Null when there is none. */
export function resolveQuickLogCorrectionEntryGrowId(
  entryRow: QuickLogCorrectionEntryRow | null | undefined,
): string | null {
  if (!entryRow || typeof entryRow !== "object") return null;
  return normalizeId(entryRow.grow_id);
}

function optionLabel(name: unknown): string {
  if (typeof name !== "string") return QUICKLOG_CORRECTION_UNNAMED_PLANT_LABEL;
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed : QUICKLOG_CORRECTION_UNNAMED_PLANT_LABEL;
}

function compareOptions(a: QuickLogCorrectionPlantOption, b: QuickLogCorrectionPlantOption) {
  const left = a.name.toLowerCase();
  const right = b.name.toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

/**
 * The plants the Correct dialog may offer for an entry in `entryGrowId`.
 *
 * Keeps only active plants whose `grow_id` is exactly that grow. Rows with no
 * id, a duplicate id, no grow, or another grow are dropped. Sorted by name,
 * then id, so two plants with one name keep a fixed order.
 */
export function selectQuickLogCorrectionPlantOptions(
  plants: ReadonlyArray<QuickLogCorrectionPlantCandidate | null | undefined> | null | undefined,
  entryGrowId: string | null | undefined,
): QuickLogCorrectionPlantOption[] {
  const growId = normalizeId(entryGrowId);
  if (growId === null || !Array.isArray(plants)) return [];
  const rows: ReadonlyArray<QuickLogCorrectionPlantCandidate | null | undefined> = plants;
  const seen = new Set<string>();
  const options: QuickLogCorrectionPlantOption[] = [];
  for (const plant of rows) {
    if (!plant || typeof plant !== "object") continue;
    const id = normalizeId(plant.id);
    if (id === null || seen.has(id)) continue;
    if (normalizeId(plant.grow_id) !== growId) continue;
    if (isInactiveQuickLogPlant({ ...plant, id })) continue;
    seen.add(id);
    options.push({ id, name: optionLabel(plant.name) });
  }
  return options.sort(compareOptions);
}

/**
 * React Query key for the picker. It carries the entry's own ids, so a list
 * read for one entry is never reused for another entry.
 */
export function buildQuickLogCorrectionPlantOptionsQueryKey(
  ownerId: string | null | undefined,
  ref: QuickLogCorrectionEntryRef | null | undefined,
  opening: number | null = null,
): readonly [string, string | null, string | null, string | null, number | null] {
  const normalized = normalizeQuickLogCorrectionEntryRef(ref);
  return [
    QUICKLOG_CORRECTION_PLANT_OPTIONS_QUERY_KEY,
    normalizeId(ownerId),
    normalized.growEventId,
    normalized.diaryEntryId,
    typeof opening === "number" && Number.isFinite(opening) ? opening : null,
  ] as const;
}

/** Shown when a picked plant is not in the list the dialog currently offers. */
export const QUICKLOG_CORRECTION_PLANT_NOT_OFFERED_COPY =
  "The plant list changed. Pick the plant again.";

export type QuickLogCorrectionPlantPick =
  | { kind: "keep_current" }
  | { kind: "move"; plantId: string }
  | { kind: "not_offered" }
  | { kind: "replay_unconfirmed" };

/**
 * What a submitted plant pick means. Nothing picked, or the entry's current
 * plant, keeps the plant. Any other plant is a move only when it is in the
 * list the dialog offers right now; otherwise it is "not_offered" and must not
 * be sent (no list, a list still being read, or a list that no longer has it).
 *
 * A retry of a change that could not be confirmed is "replay_unconfirmed": the
 * form is frozen and the first request is sent again as it was, so the pick is
 * not judged against a list read since, and is never refused or reset.
 */
export function resolveQuickLogCorrectionPlantPick(input: {
  pickedPlantId: string | null | undefined;
  currentPlantId: string | null | undefined;
  offered: readonly { id?: string | null }[] | null | undefined;
  retryingUnconfirmed?: boolean | null;
}): QuickLogCorrectionPlantPick {
  if (input.retryingUnconfirmed === true) return { kind: "replay_unconfirmed" };
  const picked = normalizeId(input.pickedPlantId);
  if (picked === null || picked === normalizeId(input.currentPlantId)) {
    return { kind: "keep_current" };
  }
  const offered = Array.isArray(input.offered) ? input.offered : [];
  for (const option of offered) {
    if (option && normalizeId(option.id) === picked) return { kind: "move", plantId: picked };
  }
  return { kind: "not_offered" };
}
