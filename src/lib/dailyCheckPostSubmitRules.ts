/**
 * Pure helpers for the Daily Check post-submit confirmation.
 *
 * Read-only. No I/O. No writes. No persistence. No RPC.
 *
 * The Daily Check route listens for the existing `verdant:entry-created`
 * window event (dispatched by QuickLog only after a successful insert) to
 * decide when to show a confirmation block. Success state is never
 * derived from open/close lifecycle — only from that success event.
 *
 * Disallowed copy ("perfect", "completed", "guaranteed healthy") is
 * enforced by tests — see
 * src/test/daily-check-post-submit.test.tsx.
 */
import { QUICK_LOG_ISSUE_TILE_COPY } from "@/constants/quickLogActivityTypes";
import { formatHarvestSavedBreakdownDetail } from "@/lib/harvestDetailsRules";
import { withGrowId } from "@/lib/routes";
import { buildTimelineEntryAnchorId } from "@/lib/timelineEntryAnchorRules";

export const DAILY_CHECK_SUCCESS_TITLE = "Today's check was logged";
export const DAILY_CHECK_SUCCESS_BODY =
  "Your Daily Grow Check entry is saved. You can keep going or jump back to your plant.";
export const DAILY_CHECK_NOTE_SAVED_TOAST = "Daily check note saved.";
export const DAILY_CHECK_SENSOR_SAVED_TOAST = "Environment snapshot saved.";

/** Recognized entry-point query values for `?from=`. */
export type DailyCheckEntrySource = "dashboard" | "plant-detail" | "plants";

const ALLOWED_SOURCES: ReadonlyArray<DailyCheckEntrySource> = [
  "dashboard",
  "plant-detail",
  "plants",
];

/**
 * Parse the raw `?from=` query value into a known entry source. Unknown,
 * malformed, or missing values resolve to `null` so callers fall back to
 * the safe default (Dashboard).
 */
export function parseDailyCheckEntrySource(
  raw: string | null | undefined,
): DailyCheckEntrySource | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  return (ALLOWED_SOURCES as ReadonlyArray<string>).includes(v)
    ? (v as DailyCheckEntrySource)
    : null;
}

/**
 * Recognized values for `?method=` quick-action hint. Pure UX prioritization
 * hint; the Daily Check page uses it to focus the matching option and to
 * select watering/photo activity editors. Unknown / missing values resolve
 * to `null` so the page falls back to the existing default selector. The page
 * never auto-submits based on this hint and never silently picks a tent.
 */
export type DailyCheckMethodHint = "note" | "sensor" | "watering" | "photo";

const ALLOWED_METHODS: ReadonlyArray<DailyCheckMethodHint> = [
  "note",
  "sensor",
  "watering",
  "photo",
];

export function parseDailyCheckMethodHint(
  raw: string | null | undefined,
): DailyCheckMethodHint | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  return (ALLOWED_METHODS as ReadonlyArray<string>).includes(v)
    ? (v as DailyCheckMethodHint)
    : null;
}

/**
 * Read query params from a react-router compat location.
 *
 * TanStack Link keeps the query inside `to`, so the committed pathname can
 * be `/daily-check?plantId=…&method=watering` while `search` is empty. Daily
 * Check must still see `method` (and plantId/from) from that embedded query.
 * When both sides carry the same key, `search` wins.
 */
export function searchParamsFromCompatLocation(location: {
  pathname?: string | null;
  search?: string | null;
}): URLSearchParams {
  const path = typeof location.pathname === "string" ? location.pathname : "";
  const search = typeof location.search === "string" ? location.search : "";
  const pathQueryIndex = path.indexOf("?");
  const fromPath = pathQueryIndex >= 0 ? path.slice(pathQueryIndex + 1).split("#")[0] : "";
  const fromSearch = (search.startsWith("?") ? search.slice(1) : search).split("#")[0];
  const merged = new URLSearchParams(fromPath);
  for (const [key, value] of new URLSearchParams(fromSearch)) {
    merged.set(key, value);
  }
  return merged;
}

/** Diary methods that open the plant Quick Log note dialog (not V2 water, not Photo QL). */
export function isQuickLogDailyCheckMethodHint(
  hint: DailyCheckMethodHint | null | undefined,
): hint is "note" {
  return hint === "note";
}

/** Map a diary method hint onto the All-activity editor, when one applies. */
export function dailyCheckMethodToActivityId(
  hint: DailyCheckMethodHint | null | undefined,
): "watering" | "photo" | null {
  if (hint === "watering" || hint === "photo") return hint;
  return null;
}

/**
 * Pick the editor the inline All-activity section should open for this route.
 *
 * `method=note` opens the inline Note editor, but only while the plant named by
 * the link is still the selected plant. An unresolved plant, or a different one
 * picked on the page, gets the normal chooser. This never affects the Quick Log
 * dialog, which a note link still does not open by itself.
 */
export function resolveDailyCheckInlineActivityId(input: {
  methodHint: DailyCheckMethodHint | null | undefined;
  routePlantId: string | null | undefined;
  selectedPlantId: string | null | undefined;
}): "note" | "watering" | "photo" | null {
  if (!isQuickLogDailyCheckMethodHint(input.methodHint)) {
    return dailyCheckMethodToActivityId(input.methodHint);
  }
  return input.routePlantId && input.routePlantId === input.selectedPlantId ? "note" : null;
}

/**
 * Build a `/daily-check` href for a given plant + entry source. Keeps the
 * existing `?plantId=` contract backward compatible — `from` and `method`
 * are appended only when known.
 */
export function buildDailyCheckEntryHref(input: {
  plantId: string;
  growId?: string | null;
  source?: DailyCheckEntrySource | null;
  method?: DailyCheckMethodHint | null;
}): string {
  let href = `/daily-check?plantId=${input.plantId}`;
  if (input.source) href += `&from=${input.source}`;
  if (input.method) href += `&method=${input.method}`;
  return withGrowId(href, input.growId);
}

export interface DailyCheckPostSubmitAction {
  key: "dashboard" | "plant" | "plants";
  label: string;
  href: string;
  primary: boolean;
}

export interface DailyCheckPostSubmitInput {
  /** Explicit incoming URL scope; never substitute the workspace's active grow. */
  growId?: string | null;
  /** Plant currently selected on the Daily Check page, if any. */
  plantId: string | null | undefined;
  /** Where the grower opened Daily Check from, if recognized. */
  source?: DailyCheckEntrySource | null;
}

export interface DailyCheckPostSubmitReturnInput {
  growId?: string | null;
  plantId: string | null | undefined;
  source?: DailyCheckEntrySource | null;
  fallbackHref?: string | null;
}

export function resolveDailyCheckDashboardBreadcrumbHref(input: {
  growId?: string | null;
  actions: readonly DailyCheckPostSubmitAction[];
  fallbackHref?: string | null;
}): string {
  const scopedBackAction = input.growId ? input.actions.find((action) => action.primary) : null;
  return scopedBackAction?.href ?? input.fallbackHref ?? "/";
}

/**
 * Resolve where Daily Check should return after a successful submit.
 *
 * Safe defaults:
 *  - known plant-detail + valid plantId → Plant Detail
 *  - known plants source → Plants list
 *  - known dashboard source → Dashboard
 *  - missing/invalid context → fallback (defaults to Dashboard)
 */
export function resolveDailyCheckPostSubmitHref(input: DailyCheckPostSubmitReturnInput): string {
  const plantId = input.plantId || null;
  const source = input.source ?? null;
  const fallbackHref = input.fallbackHref || "/";

  if (source === "plant-detail" && plantId) return withGrowId(`/plants/${plantId}`, input.growId);
  if (source === "plants") return withGrowId("/plants", input.growId);
  if (source === "dashboard") return withGrowId("/", input.growId);
  return withGrowId(fallbackHref, input.growId);
}

/**
 * Build the two grower-friendly next actions for the post-submit block.
 *
 * Primary CTA is source-aware:
 *  - from=plant-detail → "Back to Plant" (requires a valid plantId)
 *  - from=plants → "Back to Plants" (plant list)
 *  - from=dashboard or unknown → "Back to Dashboard"
 *
 * Secondary CTA points at the other useful destination when a plant is
 * selected so the grower always has both jumps available.
 */
export function buildDailyCheckPostSubmitActions(
  input: DailyCheckPostSubmitInput,
): DailyCheckPostSubmitAction[] {
  const plantId = input.plantId || null;
  const source = input.source ?? null;

  // from=plants — primary is the plant list, optional secondary is View Plant.
  if (source === "plants") {
    const plants: DailyCheckPostSubmitAction = {
      key: "plants",
      label: "Back to Plants",
      href: withGrowId("/plants", input.growId),
      primary: true,
    };
    if (!plantId) return [plants];
    const plant: DailyCheckPostSubmitAction = {
      key: "plant",
      label: "View Plant",
      href: withGrowId(`/plants/${plantId}`, input.growId),
      primary: false,
    };
    return [plants, plant];
  }

  const plantPrimary = source === "plant-detail" && !!plantId;

  const dashboard: DailyCheckPostSubmitAction = {
    key: "dashboard",
    label: "Back to Dashboard",
    href: withGrowId("/", input.growId),
    primary: !plantPrimary,
  };

  if (!plantId) {
    return [dashboard];
  }

  const plant: DailyCheckPostSubmitAction = {
    key: "plant",
    label: plantPrimary ? "Back to Plant" : "View Plant",
    href: withGrowId(`/plants/${plantId}`, input.growId),
    primary: plantPrimary,
  };

  return plantPrimary ? [plant, dashboard] : [dashboard, plant];
}

/**
 * Deterministic short time formatter for the "Logged at <time>" line on
 * the success card. Uses Intl.DateTimeFormat with a stable locale so
 * tests can assert exact strings.
 *
 * Returns `null` when the timestamp is missing, invalid, or in the
 * future — we never invent a saved time.
 */
export function formatDailyCheckLoggedAt(
  ts: number | string | Date | null | undefined,
  now: Date = new Date(),
): string | null {
  if (ts == null) return null;
  const d = ts instanceof Date ? ts : new Date(ts);
  const t = d.getTime();
  if (!Number.isFinite(t)) return null;
  // Guard against clock-skew/future fakery — never claim a check was
  // logged in the future.
  if (t - now.getTime() > 60_000) return null;
  const formatted = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
  return `Logged at ${formatted}`;
}

// ---------------------------------------------------------------------------
// Timeline continuity (Quick Log → Timeline)
// ---------------------------------------------------------------------------

/**
 * Calm post-save banner used when the grower successfully writes a Quick
 * Log entry. Never claims plant health, completion, or certainty.
 */
export const DAILY_CHECK_TIMELINE_CONFIRMATION_TITLE = "Saved to Timeline";
export const DAILY_CHECK_TIMELINE_CONFIRMATION_BODY =
  "Your entry is now part of this plant's memory. Open the Timeline to see it in context.";
export const DAILY_CHECK_TIMELINE_CTA_LABEL = "View on Timeline";

export interface DailyCheckTimelineHrefInput {
  growId: string | null | undefined;
  plantId?: string | null | undefined;
  tentId?: string | null | undefined;
  /** Saved grow_events id, only when the confirmed save returned one. */
  growEventId?: string | null | undefined;
}

/**
 * Build a `/timeline` href that preserves the grow/plant/tent context the
 * grower was working in. Pure: no I/O, no time, no randomness. Only
 * non-empty trimmed identifiers are forwarded; nothing is invented.
 *
 * With a saved entry id the link also names that entry's Timeline anchor, so
 * the Timeline opens at the entry. Without one it opens at the top, as before.
 */
export function buildDailyCheckTimelineHref(input: DailyCheckTimelineHrefInput): string {
  const params = new URLSearchParams();
  const growId = (input.growId ?? "").toString().trim();
  const plantId = (input.plantId ?? "").toString().trim();
  const tentId = (input.tentId ?? "").toString().trim();
  if (growId) params.set("growId", growId);
  if (plantId) params.set("plantId", plantId);
  if (tentId) params.set("tentId", tentId);
  const qs = params.toString();
  const base = qs.length > 0 ? `/timeline?${qs}` : "/timeline";
  const anchorId = buildTimelineEntryAnchorId(input.growEventId);
  return anchorId ? `${base}#${anchorId}` : base;
}

// ---------------------------------------------------------------------------
// "What was saved" breakdown (presenter-only)
// ---------------------------------------------------------------------------

/**
 * Concise list of items the grower just confirmed as saved. Derived only
 * from confirmed success state (the `verdant:entry-created` /
 * `verdant:sensor-reading-created` events). Never infers from drafts,
 * never invents items, never infers plant health.
 *
 * Manual sensor snapshot is intentionally labeled as manual — not live —
 * to preserve sensor truth rules.
 */
export const DAILY_CHECK_SAVED_BREAKDOWN_TITLE = "What was saved";
export const DAILY_CHECK_SAVED_ITEM_NOTE_LABEL = "Plant note";
export const DAILY_CHECK_SAVED_ITEM_MANUAL_SNAPSHOT_LABEL =
  "Manual snapshot — saved as manual, not live sensor data";

/**
 * Recognized saved-source keys. v1b adds `harvest` — Harvest is a real
 * backend event (event_type='harvest') and appears in the saved
 * breakdown only after a confirmed RPC success.
 */
export type DailyCheckSavedItemKey =
  | "note"
  | "manual-snapshot"
  | "photo"
  | "watering"
  | "feeding"
  | "environment_check"
  | "training"
  | "defoliation"
  | "issue_observation"
  | "harvest";

export type DailyCheckSavedSource =
  | "note"
  | "sensor"
  | "photo"
  | "watering"
  | "feeding"
  | "environment_check"
  | "training"
  | "defoliation"
  | "issue_observation"
  | "harvest";

export interface DailyCheckSavedItem {
  key: DailyCheckSavedItemKey;
  label: string;
}

export interface DailyCheckSavedHarvestDetailsInput {
  wetWeight?: string | null;
  dryWeight?: string | null;
  weightUnit?: string | null;
}

export interface DailyCheckSavedItemsInput {
  source: DailyCheckSavedSource | null | undefined;
  submittedAt: number | null | undefined;
  /**
   * Optional grower-entered harvest details. Only applied when
   * source === "harvest". Missing / invalid values are silently hidden;
   * we never invent numbers, never infer dry from wet, never call this
   * yield.
   */
  harvestDetails?: DailyCheckSavedHarvestDetailsInput | null;
}

const SAVED_LABELS: Record<DailyCheckSavedSource, { key: DailyCheckSavedItemKey; label: string }> =
  {
    note: { key: "note", label: DAILY_CHECK_SAVED_ITEM_NOTE_LABEL },
    sensor: {
      key: "manual-snapshot",
      label: DAILY_CHECK_SAVED_ITEM_MANUAL_SNAPSHOT_LABEL,
    },
    photo: { key: "photo", label: "Photo" },
    watering: { key: "watering", label: "Watering" },
    feeding: { key: "feeding", label: "Feeding" },
    environment_check: { key: "environment_check", label: "Environment check" },
    training: { key: "training", label: "Training" },
    defoliation: { key: "defoliation", label: "Defoliation" },
    issue_observation: {
      key: "issue_observation",
      label: QUICK_LOG_ISSUE_TILE_COPY.label,
    },
    harvest: { key: "harvest", label: "Harvest" },
  };

const ENTRY_ACTIVITY_SAVED_SOURCES: Record<string, DailyCheckSavedSource> = {
  note: "note",
  photo: "photo",
  watering: "watering",
  feeding: "feeding",
  environment_check: "environment_check",
  training: "training",
  defoliation: "defoliation",
  issue_observation: "issue_observation",
  harvest: "harvest",
  manual_sensor_snapshot: "sensor",
};

/**
 * Map a confirmed `verdant:entry-created` detail onto the saved-item source.
 * A missing or unrecognized activity id stays `"note"`, which is what the
 * Daily Check listener did before activity ids were carried on the event.
 * A photo save must not be labeled as a plant note.
 */
export function resolveDailyCheckEntrySavedSource(
  detail: { activityId?: string | null } | null | undefined,
): DailyCheckSavedSource {
  const id = detail?.activityId;
  if (typeof id !== "string" || id.trim() === "") return "note";
  return ENTRY_ACTIVITY_SAVED_SOURCES[id] ?? "note";
}

export function buildDailyCheckSavedItems(input: DailyCheckSavedItemsInput): DailyCheckSavedItem[] {
  if (!input) return [];
  const ts = input.submittedAt;
  if (ts == null || !Number.isFinite(ts)) return [];
  const source = input.source;
  if (!source) return [];
  const entry = SAVED_LABELS[source];
  if (!entry) return [];
  let label = entry.label;
  if (source === "harvest" && input.harvestDetails) {
    const suffix = formatHarvestSavedBreakdownDetail(input.harvestDetails);
    if (suffix) label = `${entry.label} — ${suffix}`;
  }
  return [{ key: entry.key, label }];
}
