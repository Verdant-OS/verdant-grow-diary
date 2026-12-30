/**
 * Timeline quick filter pills: All, Photos, Water/Feed, Issues and one pill per
 * active plant.
 *
 * Works only over rows the page already loaded. Every pill maps to a stored
 * field:
 *  - Water/Feed: the effective care type `watering` or `feeding` (with the
 *    `water` / `feed` spellings the history panels already read).
 *  - Issues: the Quick Log issue (`observation` + `details.subtype: "issue"`)
 *    plus the symptom types `symptoms`, `pest_disease` and `diagnosis`.
 *  - Photos: decided by the caller's existing photo rule.
 *  - Plant: exact `plant_id`.
 *
 * Pure: no React, no Supabase, no fetch, no clock.
 */
import {
  resolveTimelineCardPlaceLabels,
  timelineEventTypeOptionLabel,
  type TimelineEvidenceRow,
} from "@/lib/timelineEvidenceFilterRules";
import { resolveEffectiveQuickLogCareType } from "@/lib/environmentCheckTimelineViewModel";
import { SYMPTOM_EVENT_TYPES } from "@/lib/timelineEntryClassification";
import { resolveTimelineDiaryEntryStage } from "@/lib/growDiaryTimelineRules";

export type TimelineQuickFilterCategory = "all" | "photo" | "waterfeed" | "issue";
export type TimelineQuickLogKind = "waterfeed" | "issue";

const CARE_TYPE_ALIASES: Readonly<Record<string, string>> = { water: "watering", feed: "feeding" };

export interface TimelineQuickFilterRow extends TimelineEvidenceRow {
  entry_at: string | null;
  entry_type?: string | null;
  details: Record<string, unknown> | null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Stored care type of a loaded row, with the legacy spellings folded in. */
function timelineQuickFilterCareType(
  row: { entry_type?: unknown; details?: unknown } | null | undefined,
): string | null {
  const type = resolveEffectiveQuickLogCareType(row);
  if (!type) return null;
  return Object.hasOwn(CARE_TYPE_ALIASES, type) ? CARE_TYPE_ALIASES[type] : type;
}

/** Which category pill a row belongs to, or null when it is neither. */
export function timelineQuickLogKind(
  row: { entry_type?: unknown; details?: unknown } | null | undefined,
): TimelineQuickLogKind | null {
  const type = timelineQuickFilterCareType(row);
  if (type === "watering" || type === "feeding") return "waterfeed";
  if (type === "issue" || (type !== null && SYMPTOM_EVENT_TYPES.has(type))) return "issue";
  return null;
}

/** The pill category behind the page's event filter; null for the other event chips. */
export function timelineQuickFilterCategory(
  eventFilter: string,
): TimelineQuickFilterCategory | null {
  return eventFilter === "all" ||
    eventFilter === "photo" ||
    eventFilter === "waterfeed" ||
    eventFilter === "issue"
    ? eventFilter
    : null;
}

/** One shape for diary rows and Quick Log activity rows. Nothing is invented. */
export function toTimelineQuickFilterRow(row: {
  id: string;
  note?: string | null;
  stage?: string | null;
  plant_id?: string | null;
  tent_id?: string | null;
  entry_at?: string | null;
  entry_type?: string | null;
  details?: unknown;
}): TimelineQuickFilterRow {
  const details =
    row.details && typeof row.details === "object" && !Array.isArray(row.details)
      ? (row.details as Record<string, unknown>)
      : null;
  return {
    id: row.id,
    note: row.note ?? null,
    stage: resolveTimelineDiaryEntryStage({ stage: row.stage ?? null, details }),
    plant_id: row.plant_id ?? null,
    tent_id: row.tent_id ?? null,
    entry_at: row.entry_at ?? null,
    entry_type: row.entry_type ?? null,
    details,
  };
}

/** Active plant fields the pills read. Rows come from the app's shared plant list. */
export interface TimelineActivePlant {
  id: string;
  name: string;
  growId: string | null;
  tentId: string | null;
  stage: string | null;
  startedAt: string | null;
}

/**
 * The owner's own, non-archived, named plants from the app's shared plant
 * list. The owner check is explicit because that list is bounded only by RLS.
 * Null means the list is not available, which is not the same as no plants.
 */
export function readTimelineActivePlants(
  rows: unknown,
  userId: string | null,
): TimelineActivePlant[] | null {
  if (!Array.isArray(rows) || !userId) return null;
  const plants: TimelineActivePlant[] = [];
  const seen = new Set<string>();
  for (const value of rows) {
    if (!value || typeof value !== "object") continue;
    const row = value as Record<string, unknown>;
    const id = text(row.id);
    const name = text(row.name);
    if (!id || !name || seen.has(id)) continue;
    if (row.user_id !== userId || row.is_archived === true) continue;
    seen.add(id);
    plants.push({
      id,
      name,
      growId: text(row.grow_id) || null,
      tentId: text(row.tent_id) || null,
      stage: text(row.stage) || null,
      startedAt: text(row.started_at) || null,
    });
  }
  return plants;
}

/**
 * Stage of one tent from the shared tents list Quick Log already loads.
 * Null when that list or tent is unavailable. A blank stage stays null so
 * the header can fall through to the grow.
 */
export function readTimelineTentStage(
  rows: unknown,
  tentId: string | null,
  growId: string | null,
): { stage: string | null } | null {
  if (!Array.isArray(rows) || !tentId) return null;
  for (const value of rows) {
    if (!value || typeof value !== "object") continue;
    const row = value as Record<string, unknown>;
    if (text(row.id) !== tentId) continue;
    const rowGrowId = text(row.grow_id);
    if (growId && rowGrowId && rowGrowId !== growId) return null;
    return { stage: text(row.stage) || null };
  }
  return null;
}

export interface TimelinePlantPill {
  id: string;
  label: string;
}

/**
 * One pill per active plant in the picked tent, or in the whole grow when no
 * tent is picked. A plant that is already picked keeps its pill even when it
 * is archived or outside that list, so the active filter is never invisible.
 * Plants that share a name also show their tent.
 */
export function buildTimelinePlantPills(input: {
  activePlants: readonly TimelineActivePlant[] | null;
  growId: string | null;
  tentId: string | null;
  selectedPlantId: string | null;
  plantNamesById: ReadonlyMap<string, string> | null;
  plantTentIdsById: ReadonlyMap<string, string> | null;
  tentNamesById: ReadonlyMap<string, string> | null;
}): TimelinePlantPill[] {
  const picked: { id: string; name: string; tentId: string | null }[] = [];
  for (const plant of input.growId ? (input.activePlants ?? []) : []) {
    // A legacy plant without its own grow counts through its tent's grow,
    // which is what the plant-to-tent directory already proves.
    const inGrow = plant.growId
      ? plant.growId === input.growId
      : (input.plantTentIdsById?.has(plant.id) ?? false);
    if (!inGrow) continue;
    if (input.tentId && plant.tentId !== input.tentId) continue;
    picked.push({ id: plant.id, name: plant.name, tentId: plant.tentId });
  }
  const selectedId = text(input.selectedPlantId);
  if (selectedId && !picked.some((plant) => plant.id === selectedId)) {
    const name = text(input.plantNamesById?.get(selectedId));
    picked.push({
      id: selectedId,
      name: name || "Selected plant",
      tentId: input.plantTentIdsById?.get(selectedId) ?? null,
    });
  }
  const nameCounts = new Map<string, number>();
  for (const plant of picked) nameCounts.set(plant.name, (nameCounts.get(plant.name) ?? 0) + 1);
  return picked
    .map((plant) => {
      const tentName = plant.tentId ? text(input.tentNamesById?.get(plant.tentId)) : "";
      const shared = (nameCounts.get(plant.name) ?? 0) > 1;
      return {
        id: plant.id,
        label: shared && tentName ? `${plant.name} (${tentName})` : plant.name,
      };
    })
    .sort(
      (a, b) =>
        a.label.localeCompare(b.label, "en", { numeric: true }) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
}

function timeOf(row: TimelineQuickFilterRow): number {
  const parsed = row.entry_at ? Date.parse(row.entry_at) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

/** Newest first. Rows without a readable time go last; ties break by id. */
function newestFirst(rows: readonly TimelineQuickFilterRow[]): TimelineQuickFilterRow[] {
  return [...rows].sort((a, b) => {
    const at = timeOf(a);
    const bt = timeOf(b);
    if (at !== bt) return bt > at ? 1 : -1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export interface TimelineQuickFilterMatches {
  matches: TimelineQuickFilterRow[];
  /**
   * With a plant and a category picked: the newest matching log saved for that
   * plant's whole tent. It is not the plant's own log, so it is reported
   * beside the matches and never counted in them.
   */
  latestWholeTent: TimelineQuickFilterRow | null;
}

/**
 * Apply the pills to rows the page already loaded. `rows` must not be filtered
 * by plant yet, so the whole-tent log can be found.
 */
export function matchTimelineQuickFilter(input: {
  rows: readonly TimelineQuickFilterRow[];
  category: TimelineQuickFilterCategory;
  plantId: string | null;
  /** The picked plant's current tent. */
  plantTentId: string | null;
  isPhoto: (row: TimelineQuickFilterRow) => boolean;
}): TimelineQuickFilterMatches {
  const inCategory = input.rows.filter((row) => {
    if (input.category === "all") return true;
    if (input.category === "photo") return input.isPhoto(row);
    return timelineQuickLogKind(row) === input.category;
  });
  const plantId = text(input.plantId);
  if (!plantId) return { matches: newestFirst(inCategory), latestWholeTent: null };
  const plantTentId = text(input.plantTentId);
  const wholeTent =
    input.category !== "all" && plantTentId
      ? newestFirst(
          inCategory.filter((row) => !text(row.plant_id) && text(row.tent_id) === plantTentId),
        )
      : [];
  return {
    matches: newestFirst(inCategory.filter((row) => text(row.plant_id) === plantId)),
    latestWholeTent: wholeTent[0] ?? null,
  };
}

export type TimelineOlderLogsState = "none" | "loadable" | "unknown";

/** Whether older rows exist that the page has not loaded, over every lane checked. */
export function timelineOlderLogsState(
  lanes: ReadonlyArray<{ loaded: number; total: number | null }>,
): TimelineOlderLogsState {
  if (lanes.some((lane) => lane.total !== null && lane.total > lane.loaded)) return "loadable";
  return lanes.some((lane) => lane.total === null) ? "unknown" : "none";
}

export interface TimelineQuickFilterResultItem {
  id: string;
  typeLabel: string;
  entryAt: string | null;
  target: string | null;
  note: string | null;
}

/** Display fields for one matching row. */
export function buildTimelineQuickFilterItem(
  row: TimelineQuickFilterRow,
  names: {
    plantNamesById: ReadonlyMap<string, string> | null;
    tentNamesById: ReadonlyMap<string, string> | null;
  },
): TimelineQuickFilterResultItem {
  const place = resolveTimelineCardPlaceLabels({
    plantId: row.plant_id,
    tentId: row.tent_id,
    details: row.details,
    plantNamesById: names.plantNamesById,
    tentNamesById: names.tentNamesById,
  });
  return {
    id: row.id,
    typeLabel: timelineEventTypeOptionLabel(timelineQuickFilterCareType(row) ?? "note"),
    entryAt: row.entry_at,
    target: place.plantName ?? (place.tentName ? `${place.tentName}, whole tent` : null),
    note: text(row.note) || null,
  };
}
