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
 *   - The entry's own grow is, in order: the grow id the caller read from the
 *     entry, else the grow of the entry's tent, else the grow of the plant the
 *     entry is on now. No grow → no options.
 *   - The entry's tent is used to FIND the grow, not to narrow the list. Plants
 *     move between tents during a grow (veg to flower), so a tent filter on the
 *     plant's current tent would hide the right plant for an older entry.
 *
 * Read-only, pure logic. No React, no Supabase, no I/O, no clock, no writes.
 */
import { isInactiveQuickLogPlant } from "@/lib/quickLogPlantOptionRules";

export const QUICKLOG_CORRECTION_PLANT_OPTIONS_QUERY_KEY = "quicklog_correction_plants";

export const QUICKLOG_CORRECTION_UNNAMED_PLANT_LABEL = "Unnamed plant";

/** What the dialog knows about the entry being corrected. */
export interface QuickLogCorrectionEntryScope {
  /** The entry's own grow, when the caller read one from the entry. */
  growId?: string | null;
  /** The entry's tent, when it has one. */
  tentId?: string | null;
  /** The plant the entry is on now, when it has one. */
  currentPlantId?: string | null;
}

export interface NormalizedQuickLogCorrectionEntryScope {
  growId: string | null;
  tentId: string | null;
  currentPlantId: string | null;
}

/** Grow ids read for the entry. Each is null when unknown. */
export interface QuickLogCorrectionGrowFacts {
  /** From the entry itself. */
  entryGrowId?: string | null;
  /** The grow of the entry's tent. */
  entryTentGrowId?: string | null;
  /** The grow of the plant the entry is on now. */
  currentPlantGrowId?: string | null;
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

export function normalizeQuickLogCorrectionEntryScope(
  scope: QuickLogCorrectionEntryScope | null | undefined,
): NormalizedQuickLogCorrectionEntryScope {
  return {
    growId: normalizeId(scope?.growId),
    tentId: normalizeId(scope?.tentId),
    currentPlantId: normalizeId(scope?.currentPlantId),
  };
}

/** False when the entry names no grow, tent or plant: there is nothing to scope by. */
export function hasQuickLogCorrectionEntryScope(
  scope: QuickLogCorrectionEntryScope | null | undefined,
): boolean {
  const normalized = normalizeQuickLogCorrectionEntryScope(scope);
  return (
    normalized.growId !== null || normalized.tentId !== null || normalized.currentPlantId !== null
  );
}

/**
 * The entry's own grow: the entry's grow id, else its tent's grow, else the
 * grow of the plant it is on. Null when none is known.
 */
export function resolveQuickLogCorrectionEntryGrowId(
  facts: QuickLogCorrectionGrowFacts | null | undefined,
): string | null {
  return (
    normalizeId(facts?.entryGrowId) ??
    normalizeId(facts?.entryTentGrowId) ??
    normalizeId(facts?.currentPlantGrowId)
  );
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
 * React Query key for the picker. It carries the entry's scope, so a list read
 * for one entry is never reused for an entry in another grow.
 */
export function buildQuickLogCorrectionPlantOptionsQueryKey(
  ownerId: string | null | undefined,
  scope: QuickLogCorrectionEntryScope | null | undefined,
): readonly [string, string | null, string | null, string | null, string | null] {
  const normalized = normalizeQuickLogCorrectionEntryScope(scope);
  return [
    QUICKLOG_CORRECTION_PLANT_OPTIONS_QUERY_KEY,
    normalizeId(ownerId),
    normalized.growId,
    normalized.tentId,
    normalized.currentPlantId,
  ] as const;
}
