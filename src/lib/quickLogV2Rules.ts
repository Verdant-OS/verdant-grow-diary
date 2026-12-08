/**
 * QuickLog v2 — pure target/scope derivation.
 * No I/O, no JSX, deterministic.
 */

import { isInactiveQuickLogPlant } from "./quickLogPlantOptionRules";

export type QuickLogV2TargetType = "tent" | "plant";
export type QuickLogV2Action = "water" | "note" | "feed";

export interface QuickLogV2TargetOption {
  type: QuickLogV2TargetType;
  id: string;
  label: string;
  tentId: string | null;
  growId: string | null;
  /** True when the option's grow is archived and was admitted for notes. */
  growArchived?: boolean;
}

export interface PlantLike {
  id: string;
  name: string;
  tent_id: string | null;
  grow_id: string | null;
  is_archived?: boolean;
  archived_at?: string | null;
  merged_into_plant_id?: string | null;
}
export interface TentLike {
  id: string;
  name: string;
  grow_id: string | null;
  is_archived?: boolean;
}

function hasLinkedGrowId(growId: string | null | undefined): boolean {
  return typeof growId === "string" && growId.trim().length > 0;
}

function toVisibleGrowIdSet(
  visibleGrowIds: ReadonlySet<string> | readonly string[],
): ReadonlySet<string> {
  return visibleGrowIds instanceof Set ? visibleGrowIds : new Set(visibleGrowIds);
}

/**
 * Fail-closed grow resolvability for Quick Log V2 Target Select.
 * A grow_id is selectable only when non-blank AND present in the visible
 * `useGrows()` roster. Dangling UUIDs (row has grow_id but grow not in the
 * roster) must not enter options — otherwise the panel shows
 * "No grow linked" for junk tents (Seedling, E2E*, Starter Tent, etc.).
 */
export function isResolvableQuickLogGrowId(
  growId: string | null | undefined,
  visibleGrowIds: ReadonlySet<string> | readonly string[],
): boolean {
  if (!hasLinkedGrowId(growId)) return false;
  const id = (growId as string).trim();
  return toVisibleGrowIdSet(visibleGrowIds).has(id);
}

export function buildQuickLogV2TargetOptions(
  tents: TentLike[],
  plants: PlantLike[],
  visibleGrowIds: ReadonlySet<string> | readonly string[],
  archivedGrowIds?: ReadonlySet<string> | readonly string[] | null,
): QuickLogV2TargetOption[] {
  const visible = toVisibleGrowIdSet(visibleGrowIds);
  const archived = toVisibleGrowIdSet(archivedGrowIds ?? []);
  const out: QuickLogV2TargetOption[] = [];
  const admitGrow = (growId: string | null | undefined): { ok: boolean; growArchived: boolean } => {
    const inVisible = isResolvableQuickLogGrowId(growId, visible);
    if (inVisible) return { ok: true, growArchived: false };
    const id = typeof growId === "string" ? growId.trim() : "";
    if (id.length > 0 && archived.has(id)) return { ok: true, growArchived: true };
    return { ok: false, growArchived: false };
  };
  for (const t of tents) {
    if (t?.is_archived) continue;
    if (!t?.id) continue;
    // Fail closed: null/blank grow_id OR dangling grow_id (not in the active
    // roster and not a known archived grow) cannot be selected (live FAIL:
    // "Tent · Flower" with Grow "No grow linked" while McDonald's Flower Tent
    // was the real target).
    const admission = admitGrow(t.grow_id);
    if (!admission.ok) continue;
    out.push({
      type: "tent",
      id: t.id,
      label: t.name || "Tent",
      tentId: t.id,
      growId: t.grow_id ?? null,
      ...(admission.growArchived ? { growArchived: true } : {}),
    });
  }
  for (const p of plants) {
    // Canonical Quick Log rule (shared with the v1 picker): archived,
    // soft-archived (archived_at), and merged plants are never targets.
    if (!p?.id) continue;
    if (isInactiveQuickLogPlant(p)) continue;
    // Same resolvable-grow fence as tents — unlinked or dangling grow_id
    // rows are not selectable write targets. Known archived grows stay
    // selectable so a backdated note can name them.
    const admission = admitGrow(p.grow_id);
    if (!admission.ok) continue;
    out.push({
      type: "plant",
      id: p.id,
      label: p.name || "Plant",
      tentId: p.tent_id ?? null,
      growId: p.grow_id ?? null,
      ...(admission.growArchived ? { growArchived: true } : {}),
    });
  }
  return out;
}

export interface ResolvedQuickLogV2Target {
  ok: boolean;
  reason?: string;
  targetType?: QuickLogV2TargetType;
  targetId?: string;
  tentId?: string | null;
  plantId?: string | null;
  growId?: string | null;
}

/**
 * Resolve the target the user actually selected. NEVER fall back to the
 * first loaded plant/tent.
 */
export function resolveQuickLogV2Target(
  options: QuickLogV2TargetOption[],
  selectedKey: string | null | undefined,
): ResolvedQuickLogV2Target {
  if (!selectedKey) return { ok: false, reason: "no_selection" };
  const match = options.find((o) => `${o.type}:${o.id}` === selectedKey);
  if (!match) return { ok: false, reason: "selection_not_found" };
  if (match.type === "plant") {
    return {
      ok: true,
      targetType: "plant",
      targetId: match.id,
      tentId: match.tentId ?? null,
      plantId: match.id,
      growId: match.growId ?? null,
    };
  }
  return {
    ok: true,
    targetType: "tent",
    targetId: match.id,
    tentId: match.id,
    plantId: null,
    growId: match.growId ?? null,
  };
}

/**
 * A missing selection is an incomplete draft; a selection that no longer
 * exists is stale context and must keep persistence controls fail-closed.
 */
export function isStaleQuickLogV2TargetSelection(resolved: ResolvedQuickLogV2Target): boolean {
  return resolved.ok === false && resolved.reason === "selection_not_found";
}

export interface QuickLogV2FormState {
  selectedKey: string | null;
  action: QuickLogV2Action;
  volumeMl: string;
  note: string;
  temperatureC: string;
  humidityPct: string;
  vpdKpa: string;
}

export const EMPTY_QUICKLOG_V2_FORM: QuickLogV2FormState = {
  selectedKey: null,
  action: "note",
  volumeMl: "",
  note: "",
  temperatureC: "",
  humidityPct: "",
  vpdKpa: "",
};

export function shouldShowVolumeField(action: QuickLogV2Action): boolean {
  return action === "water";
}

export function isPhotoSavingSupported(): boolean {
  return true;
}

/**
 * Honest empty-content gate for Quick Log V2 note saves.
 *
 * Water volume and Feed recipe fields have their own validators. Note action
 * previously allowed a target-only save with an empty body (live FAIL: toast
 * "Saved to your diary" / "Log saved" with nothing logged). Critical content
 * is a note, companion media, manual sensor reading, or maturity evidence.
 * Water/feed return false here so those paths stay on their own fences.
 */
export interface QuickLogV2CriticalContentInput {
  action: QuickLogV2Action;
  note: string;
  temperatureC: string;
  humidityPct: string;
  vpdKpa: string;
  hasPhoto: boolean;
  hasVideo: boolean;
  hasMaturityEvidence: boolean;
}

export function isQuickLogV2CriticalContentMissing(input: QuickLogV2CriticalContentInput): boolean {
  if (input.action !== "note") return false;
  if ((input.note ?? "").trim().length > 0) return false;
  if (input.hasPhoto || input.hasVideo) return false;
  if (input.hasMaturityEvidence) return false;
  if ((input.temperatureC ?? "").trim().length > 0) return false;
  if ((input.humidityPct ?? "").trim().length > 0) return false;
  if ((input.vpdKpa ?? "").trim().length > 0) return false;
  return true;
}

export const QUICK_LOG_V2_EMPTY_CONTENT_HELPER =
  "Add a note, photo, or reading before saving." as const;

/** Show type-to-filter inside Target Select when the list is this long or longer. */
export const QUICK_LOG_V2_TARGET_FILTER_THRESHOLD = 8;

function tentNameForOption(
  option: QuickLogV2TargetOption,
  tentNameById?: ReadonlyMap<string, string> | null,
): string | null {
  if (!option.tentId || !tentNameById) return null;
  const name = tentNameById.get(option.tentId);
  return typeof name === "string" && name.trim().length > 0 ? name.trim() : null;
}

/** "<Tent> · Whole tent" or "<Plant> (<Tent>)". */
export function formatQuickLogV2TargetOptionLabel(
  option: QuickLogV2TargetOption,
  tentNameById?: ReadonlyMap<string, string> | null,
): string {
  if (option.type === "tent") return `${option.label} · Whole tent`;
  const tentName = tentNameForOption(option, tentNameById);
  return tentName ? `${option.label} (${tentName})` : option.label;
}

/**
 * Tent-scoped Target context from open intent / selected key.
 * Route registration already lands as `defaultTargetKey` (`tent:<id>`).
 */
export function resolveQuickLogV2TentContextId(
  openOrSelectedKey: string | null | undefined,
): string | null {
  if (typeof openOrSelectedKey !== "string") return null;
  const match = /^tent:(.+)$/.exec(openOrSelectedKey.trim());
  if (!match) return null;
  const tentId = match[1];
  return tentId.length > 0 ? tentId : null;
}

export interface TentScopedQuickLogV2TargetPartitions {
  tentId: string | null;
  inTentPlants: QuickLogV2TargetOption[];
  other: QuickLogV2TargetOption[];
  /** Flat order: in-tent plants first, then remaining options (tents kept). */
  ordered: QuickLogV2TargetOption[];
}

/**
 * Prioritize plants assigned to `tentId` without dropping tent targets.
 * When `tentId` is null, returns the input order unchanged.
 */
export function partitionQuickLogV2TargetOptionsForTent(
  options: QuickLogV2TargetOption[],
  tentId: string | null | undefined,
): TentScopedQuickLogV2TargetPartitions {
  if (!tentId) {
    return {
      tentId: null,
      inTentPlants: [],
      other: options.slice(),
      ordered: options.slice(),
    };
  }
  const inTentPlants: QuickLogV2TargetOption[] = [];
  const other: QuickLogV2TargetOption[] = [];
  for (const option of options) {
    if (option.type === "plant" && option.tentId === tentId) {
      inTentPlants.push(option);
    } else {
      other.push(option);
    }
  }
  return {
    tentId,
    inTentPlants,
    other,
    ordered: [...inTentPlants, ...other],
  };
}

export interface GrowScopedQuickLogV2TargetPartitions {
  /** The carried grow, or null when it is absent or owns no listed target. */
  growId: string | null;
  inGrow: QuickLogV2TargetOption[];
  other: QuickLogV2TargetOption[];
}

/**
 * Group the carried grow's targets first. Display order only: it never
 * selects a target. A missing grow, or one with no listed targets, leaves
 * the list ungrouped.
 */
export function partitionQuickLogV2TargetOptionsForGrow(
  options: QuickLogV2TargetOption[],
  growId: string | null | undefined,
): GrowScopedQuickLogV2TargetPartitions {
  const id = typeof growId === "string" ? growId.trim() : "";
  const inGrow = id ? options.filter((option) => option.growId === id) : [];
  if (inGrow.length === 0) return { growId: null, inGrow: [], other: options.slice() };
  return { growId: id, inGrow, other: options.filter((option) => option.growId !== id) };
}

/** Case-insensitive type-to-filter against the visible Target label. */
export function filterQuickLogV2TargetOptions(
  options: QuickLogV2TargetOption[],
  query: string | null | undefined,
): QuickLogV2TargetOption[] {
  const needle = typeof query === "string" ? query.trim().toLowerCase() : "";
  if (!needle) return options.slice();
  return options.filter((option) =>
    formatQuickLogV2TargetOptionLabel(option).toLowerCase().includes(needle),
  );
}

export interface ResolveTentScopedQuickLogPlantSelectionInput {
  tentId: string | null | undefined;
  options: QuickLogV2TargetOption[];
  /**
   * Current draft key. Auto-select only fills an empty/unset key.
   * Explicit `tent:<id>` (or any non-empty selection) is never rewritten.
   */
  selectedKey: string | null | undefined;
  /** Recent plant id when it should be preferred inside this tent. */
  recentPlantId?: string | null;
}

/**
 * A tent id is selectable only when Target Select already admitted that tent.
 * Archived and invalid tents are absent from that list, so they stay unselected.
 */
export function resolveSelectableTentId(
  tentId: string | null | undefined,
  options: readonly QuickLogV2TargetOption[] | null | undefined,
): string | null {
  if (typeof tentId !== "string") return null;
  const normalized = tentId.trim();
  if (normalized.length === 0) return null;
  const list = options ?? [];
  return list.some((option) => option?.type === "tent" && option.id === normalized)
    ? normalized
    : null;
}

function selectableTentTargetKey(
  tentId: string,
  options: readonly QuickLogV2TargetOption[] | null | undefined,
): string | null {
  const selectable = resolveSelectableTentId(tentId, options);
  return selectable ? `tent:${selectable}` : null;
}

/**
 * A tent-context open with an empty key stays on that tent.
 * A recent plant and a sole plant are selectable options. They are never
 * written in as the target. An explicit tent or plant key is left alone.
 * A missing, archived, or otherwise invalid tent does not become a target.
 */
export function resolveTentScopedQuickLogPlantSelection(
  input: ResolveTentScopedQuickLogPlantSelectionInput,
): string | null {
  const tentId =
    typeof input.tentId === "string" && input.tentId.trim().length > 0 ? input.tentId.trim() : null;
  if (!tentId) return null;

  const selected = typeof input.selectedKey === "string" ? input.selectedKey.trim() : "";
  if (selected.length > 0) return null;

  return selectableTentTargetKey(tentId, input.options ?? []);
}

/**
 * Launch target: the current route, else the last-used target, else none.
 * A tent route is never rewritten to a plant.
 */
export class QuickLogLaunchTarget {
  static resolve(input: {
    contextKey?: string | null;
    lastUsedKey?: string | null;
  }): string | null {
    const context = typeof input.contextKey === "string" ? input.contextKey.trim() : "";
    if (context.length > 0) return context;
    const lastUsed = typeof input.lastUsedKey === "string" ? input.lastUsedKey.trim() : "";
    return lastUsed.length > 0 ? lastUsed : null;
  }

  /** Drop a remembered plant that is missing or no longer active. */
  static retainActivePlant(
    lastUsedKey: string | null,
    activePlantIds: ReadonlySet<string>,
  ): string | null {
    if (!lastUsedKey?.startsWith("plant:")) return null;
    const plantId = lastUsedKey.slice("plant:".length);
    return activePlantIds.has(plantId) ? lastUsedKey : null;
  }
}

/**
 * Note text for a fresh V2 open. A restored draft keeps the grower's words.
 * Otherwise the one-shot prefill note (guide prompt) is the draft.
 */
export function seededQuickLogV2Note(
  restoredNote: string | null | undefined,
  seedNote: string | null | undefined,
): string {
  if (typeof restoredNote === "string") return restoredNote;
  return typeof seedNote === "string" ? seedNote : "";
}
