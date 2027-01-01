/**
 * plantTypedReadingAlertRules — which substrate readings typed in Quick Log
 * may back a saved alert, and how that alert names its plant (Design 1b,
 * step 1).
 *
 * A Quick Log save keeps typed soil readings in
 * `diary_entries.details.manual_sensor_snapshot`, on a row that carries the
 * plant and the tent the grower chose. These rules turn those rows into alert
 * snapshots for the existing persistence hook:
 *
 *  - Only rows labelled `source: "manual"` count. Live, CSV and demo values
 *    never do.
 *  - The newest typed value decides for each plant and metric. When that value
 *    is not trusted (implausible, or stuck at 0% or 100%) there is no alert; an
 *    older value never stands in for it.
 *  - The plant is named only when the row's own `plant_id` is one of the
 *    grower's loaded plants. Anything else leaves a tent-only alert. The plant
 *    is never worked out from the tent.
 *  - A reading older than the live window backs nothing, the same gate every
 *    saved alert passes (environmentAlertPersistence).
 *
 * Pure: no React, no Supabase, no clock (`now` is a parameter). No device
 * control and no watering advice: the wording asks the grower to check the pot.
 */
import type { QuickLogAlertSnapshot } from "@/lib/alertsSnapshotQuickLogRules";
import type { GrowTargets, TargetComparisonResult } from "@/lib/environmentTargetComparison";
import { quotedConfiguredRange } from "@/lib/alertContextRefreshRules";
import { isUuid } from "@/lib/isUuid";
import { EMPTY_SNAPSHOT, isStale, STALE_THRESHOLD_MS } from "@/lib/sensorSnapshot";
import { classifyManualMetric } from "@/lib/sensorTruthRules";

/** Typed substrate values, by stored key and alert metric. */
export const TYPED_SUBSTRATE_METRICS = [
  { storedKey: "soil_moisture_pct", metric: "soil" },
  { storedKey: "soil_ec_ms_cm", metric: "soil_ec" },
  { storedKey: "soil_temp_c", metric: "soil_temp" },
] as const;

export type TypedSubstrateMetric = (typeof TYPED_SUBSTRATE_METRICS)[number]["metric"];

/** The `diary_entries` columns these rules read. */
export interface TypedReadingDiaryRow {
  readonly id?: string | null;
  readonly tent_id?: string | null;
  readonly plant_id?: string | null;
  readonly entry_at?: string | null;
  readonly details?: unknown;
}

export interface TypedReadingPlant {
  readonly id?: string | null;
  readonly name?: string | null;
}

export interface TypedReadingPoint {
  readonly metric: TypedSubstrateMetric;
  readonly value: number;
  readonly atMs: number;
}

export interface TypedReadingAlertCandidate {
  /** The diary row behind the reading; stable across renders. */
  readonly key: string;
  readonly tentId: string | null;
  /** Set only for a plant the grower owns and the row itself names. */
  readonly plantId: string | null;
  readonly plantName: string | null;
  readonly snapshot: QuickLogAlertSnapshot;
  /** Every trusted typed value for the same plant (or tent), newest first. */
  readonly history: readonly TypedReadingPoint[];
}

const PLANT_NAME_MAX_LENGTH = 60;

/** True when the grower has set a range for at least one typed substrate metric. */
export function hasTypedSubstrateTarget(targets: GrowTargets | null | undefined): boolean {
  return TYPED_SUBSTRATE_METRICS.some(({ metric }) => {
    const range = targets?.[metric];
    return !!range && (range.min !== null || range.max !== null);
  });
}

/** A name a grower would recognise, or null for a blank or id-like one. */
export function displayPlantName(name: string | null | undefined): string | null {
  if (typeof name !== "string") return null;
  const clean: string = name.replace(/\s+/g, " ").trim();
  const looksLikeId: boolean = isUuid(clean);
  if (!clean || looksLikeId) return null;
  return clean.length > PLANT_NAME_MAX_LENGTH
    ? `${clean.slice(0, PLANT_NAME_MAX_LENGTH - 1).trimEnd()}…`
    : clean;
}

function cleanId(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function manualSnapshotOf(details: unknown): Record<string, unknown> | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const snapshot = (details as Record<string, unknown>).manual_sensor_snapshot;
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return null;
  const record = snapshot as Record<string, unknown>;
  return record.source === "manual" ? record : null;
}

/** The typed value when it can be a real reading, otherwise null. */
function trustedValue(
  storedKey: (typeof TYPED_SUBSTRATE_METRICS)[number]["storedKey"],
  raw: unknown,
): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  // 0% and 100% water point at the probe, not at the pot.
  if (storedKey === "soil_moisture_pct" && (raw === 0 || raw === 100)) return null;
  return classifyManualMetric(storedKey, raw).valid ? raw : null;
}

interface ParsedRow {
  readonly id: string;
  readonly entryAt: string;
  readonly atMs: number;
  readonly tentId: string | null;
  readonly rawPlantId: string | null;
  readonly values: Record<string, unknown>;
}

export interface SelectTypedReadingAlertsInput {
  /** Diary rows of ONE grow. */
  readonly rows: readonly (TypedReadingDiaryRow | null | undefined)[] | null | undefined;
  /** The grow's current tents. A row from any other tent is ignored. */
  readonly tentIds: readonly string[];
  /** The grower's own active plants, as RLS returned them. */
  readonly plants: readonly TypedReadingPlant[];
  readonly now: number;
}

export function selectTypedReadingAlertCandidates(
  input: SelectTypedReadingAlertsInput,
): TypedReadingAlertCandidate[] {
  const { now } = input;
  const tentIds = new Set(input.tentIds);
  const plantsById = new Map<string, TypedReadingPlant>();
  for (const plant of input.plants) {
    const id = cleanId(plant?.id);
    if (id) plantsById.set(id, plant);
  }

  const bySubject = new Map<string, ParsedRow[]>();
  for (const row of input.rows ?? []) {
    const id = cleanId(row?.id);
    const entryAt = cleanId(row?.entry_at);
    const values = manualSnapshotOf(row?.details);
    if (!row || !id || !entryAt || !values) continue;
    const atMs = Date.parse(entryAt);
    // A time well past now cannot be a reading already taken.
    if (!Number.isFinite(atMs) || atMs - now > STALE_THRESHOLD_MS) continue;
    const tentId = cleanId(row.tent_id);
    if (tentId !== null && !tentIds.has(tentId)) continue;
    const rawPlantId = cleanId(row.plant_id);
    const named = rawPlantId !== null && plantsById.has(rawPlantId);
    // With neither a known plant nor a tent there is nothing to point at.
    if (!named && tentId === null) continue;
    const subject = rawPlantId !== null ? `plant:${rawPlantId}` : `tent:${tentId}`;
    const list = bySubject.get(subject) ?? [];
    list.push({ id, entryAt, atMs, tentId, rawPlantId, values });
    bySubject.set(subject, list);
  }

  const out: TypedReadingAlertCandidate[] = [];
  for (const rows of bySubject.values()) {
    rows.sort((a, b) => b.atMs - a.atMs || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
    const history: TypedReadingPoint[] = [];
    const newestValues = new Map<ParsedRow, Partial<Record<TypedSubstrateMetric, number>>>();
    for (const { storedKey, metric } of TYPED_SUBSTRATE_METRICS) {
      let newestSeen = false;
      for (const row of rows) {
        const raw = row.values[storedKey];
        if (raw === null || raw === undefined) continue;
        const value = trustedValue(storedKey, raw);
        if (value !== null) history.push({ metric, value, atMs: row.atMs });
        if (newestSeen) continue;
        // The newest typed value decides, trusted or not.
        newestSeen = true;
        if (value === null || isStale(row.entryAt, now)) continue;
        newestValues.set(row, { ...newestValues.get(row), [metric]: value });
      }
    }
    for (const row of rows) {
      const values = newestValues.get(row);
      if (!values) continue;
      const plant = row.rawPlantId !== null ? plantsById.get(row.rawPlantId) : undefined;
      out.push({
        key: row.id,
        tentId: row.tentId,
        plantId: plant ? row.rawPlantId : null,
        plantName: plant ? displayPlantName(plant.name) : null,
        history,
        snapshot: {
          ...EMPTY_SNAPSHOT,
          ...values,
          source: "manual",
          ts: row.entryAt,
          tent_id: row.tentId,
          alert_persistence_eligible: true,
          quick_log_evidence_ref: { id: row.id, type: "diary_entry", occurred_at: row.entryAt },
        },
      });
    }
  }
  return out.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

// ---------------------------------------------------------------------------
// Wording
// ---------------------------------------------------------------------------

/** Added to the reason of an alert about one plant. Never tells them to water. */
export const PLANT_ALERT_CHECK_NOTE = "Check the pot.";

const PLANT_TITLE_SEPARATOR = ": ";

/** "Swamp Vapor: Soil water below target", or the plain title with no name. */
export function plantAlertTitle(plantName: string | null | undefined, title: string): string {
  const name = displayPlantName(plantName);
  return name ? `${name}${PLANT_TITLE_SEPARATOR}${title}` : title;
}

/**
 * The rule title inside a stored plant alert's title. Dedupe compares this, so
 * renaming a plant, or a plant called "Above target", never changes the match.
 */
export function plantAlertBaseTitle(title: string): string {
  const at = title.lastIndexOf(PLANT_TITLE_SEPARATOR);
  return at === -1 ? title : title.slice(at + PLANT_TITLE_SEPARATOR.length);
}

/**
 * The plant's name stays out of the reason on purpose: the Action Queue reads
 * "low" and "high" from that text, and a plant can be called "Low Rider".
 */
export function withPlantCheckNote<A extends { reason: string }>(alerts: readonly A[]): A[] {
  return alerts.map((alert) => ({
    ...alert,
    reason: `${alert.reason} ${PLANT_ALERT_CHECK_NOTE}`.trim(),
  }));
}

// ---------------------------------------------------------------------------
// Cleared alerts stay cleared
// ---------------------------------------------------------------------------

/**
 * How long a cleared alert holds back the next one while no typed reading has
 * been back in range. Bounded to the day a typed reading counts as current: a
 * grower who watered without typing the result must still hear about the next
 * dry pot.
 */
export const CLEARED_ALERT_HOLD_MS = 24 * 60 * 60 * 1000;

export interface ClearedAlertRow {
  readonly plant_id?: string | null;
  readonly tent_id?: string | null;
  readonly metric?: string | null;
  readonly source?: string | null;
  readonly title: string;
  readonly reason?: string | null;
  readonly status: string;
  readonly updated_at?: string | null;
  readonly originating_timeline_events?: unknown;
}

/** When the typed reading behind a stored alert was taken, or null. */
function typedEvidenceMs(refs: unknown): number | null {
  if (!Array.isArray(refs)) return null;
  let newest: number | null = null;
  for (const ref of refs) {
    if (!ref || typeof ref !== "object") continue;
    const { type, occurred_at } = ref as Record<string, unknown>;
    if (type !== "diary_entry" || typeof occurred_at !== "string") continue;
    const ms = Date.parse(occurred_at);
    if (Number.isFinite(ms) && (newest === null || ms > newest)) newest = ms;
  }
  return newest;
}

const DIRECTION = /\b(above|below)\b/i;

/**
 * True when the grower already cleared this alert and nothing typed since has
 * been back in range. Only alerts raised from a typed reading, about the same
 * plant (or the same tent, with no plant), metric, direction and range hold
 * the next one back. Anything that cannot be read does not hold it.
 */
export function isHeldByClearedAlert(input: {
  readonly alert: { readonly metric: string; readonly title: string; readonly reason: string };
  readonly observedAt: string | null;
  readonly plantId: string | null;
  readonly tentId: string | null;
  readonly source: string;
  readonly targets: TargetComparisonResult;
  readonly clearedRows: readonly ClearedAlertRow[];
  readonly history: readonly TypedReadingPoint[];
}): boolean {
  const { alert, plantId, tentId } = input;
  const observedMs = Date.parse(input.observedAt ?? "");
  const direction = DIRECTION.exec(alert.title)?.[1]?.toLowerCase();
  const target = input.targets.metrics.find((m) => m.metric === alert.metric);
  const range = quotedConfiguredRange(alert.reason);
  if (!Number.isFinite(observedMs) || !direction || !target || !range) return false;

  return input.clearedRows.some((row) => {
    if (row.status !== "resolved" && row.status !== "dismissed") return false;
    if (row.source !== input.source || row.metric !== alert.metric) return false;
    const samePlace = plantId
      ? row.plant_id === plantId
      : !row.plant_id && (row.tent_id ?? null) === tentId;
    if (!samePlace) return false;
    const baseTitle = row.plant_id ? plantAlertBaseTitle(row.title) : row.title;
    if (DIRECTION.exec(baseTitle)?.[1]?.toLowerCase() !== direction) return false;
    // A new range is a new question, so it may alert again.
    if (quotedConfiguredRange(row.reason ?? "") !== range) return false;
    const raisedFromMs = typedEvidenceMs(row.originating_timeline_events);
    const clearedMs = Date.parse(row.updated_at ?? "");
    if (raisedFromMs === null || !Number.isFinite(clearedMs)) return false;
    if (observedMs - clearedMs >= CLEARED_ALERT_HOLD_MS) return false;
    const backInRange = input.history.some(
      (point) =>
        point.metric === alert.metric &&
        point.atMs > raisedFromMs &&
        (target.min === null || point.value >= target.min) &&
        (target.max === null || point.value <= target.max),
    );
    return !backInRange;
  });
}
