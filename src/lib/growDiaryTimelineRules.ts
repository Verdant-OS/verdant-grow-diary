/**
 * growDiaryTimelineRules — pure helpers that turn raw or normalized diary
 * entries into a safe, deterministic timeline view model for grower-facing
 * diary/timeline UI.
 *
 * Pure & deterministic. No React. No Supabase. Reuses diaryEntryRules for
 * normalization. Note previews are length-capped and never echo raw
 * payload values. Unknown event types fall back to safe labels.
 */

import { normalizeDiaryEntry, type NormalizedDiaryEntry } from "./diaryEntryRules";
import { normalizeDiaryNoteText } from "./diaryNoteFormatting";
import { composeActionFollowUpTitle } from "./actionFollowUpEvidenceViewModel";
import { findCannabisSymptomByObservedSign } from "@/constants/cannabisSymptomTypes";
import type { CanonicalQuickLogStage } from "@/lib/grow";
import { normalizeQuickLogStage } from "@/lib/quickLogStageDefaultRules";
import { QUICK_LOG_ISSUE_TIMELINE_LABEL } from "@/constants/quickLogActivityTypes";
import { hasQuickLogNoteMarker, isQuickLogIssueSubtype } from "@/lib/quickLogActivityRules";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GrowDiaryTimelineItem {
  id: string;
  title: string;
  subtitle: string;
  /** Sort key: epoch ms of createdAt, or null when missing/invalid. */
  timestamp: number | null;
  timestampLabel: string;
  growId: string | null;
  plantId: string | null;
  tentId: string | null;
  stage: string | null;
  eventType: string;
  notePreview: string;
  hasPhoto: boolean;
  hasSensorSnapshot: boolean;
  /** "live" | "manual" | "stale" | "invalid" | null when missing/legacy. */
  sensorSnapshotState: string | null;
  /** Display label for the snapshot's transport/origin (presenter-only). */
  sensorSourceLabel?: string | null;
  /** Display label for vendor lineage (lineage only; never auth/ownership). */
  sensorVendorLabel?: string | null;
  tags: string[];
  warnings: string[];
  isUsefulForAiContext: boolean;
}

export interface GrowDiaryTimelineFilter {
  growId?: string | null;
  plantId?: string | null;
  tentId?: string | null;
  eventType?: string | string[] | null;
  stage?: string | string[] | null;
  /** Inclusive ISO/epoch/Date range. */
  startAt?: string | number | Date | null;
  endAt?: string | number | Date | null;
  /** Default false. When false, only entries with isValidForAiContext are kept. */
  includeInvalid?: boolean;
}

export interface BuildGrowDiaryTimelineInput {
  /** Either raw rows OR pre-normalized entries — both accepted. */
  rawEntries?: readonly unknown[];
  entries?: readonly NormalizedDiaryEntry[];
  growStartedAt?: string | number | Date | null;
  plantStartedAt?: string | number | Date | null;
  now?: number;
  filter?: GrowDiaryTimelineFilter;
  /** Maximum length of notePreview. Default 160. */
  notePreviewMaxLength?: number;
}

export interface TimelineDiaryStageEntryLike {
  readonly stage?: unknown;
  readonly eventType?: unknown;
  readonly details?: unknown;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_NOTE_PREVIEW_MAX = 160;

const VALID_SENSOR_STATES = new Set(["live", "manual", "stale", "invalid"]);

export interface SensorSnapshotBadge {
  label: string;
  variant: "neutral" | "positive" | "warning" | "error";
}

export function sensorSnapshotBadge(state: string | null | undefined): SensorSnapshotBadge | null {
  const s = (state ?? "").trim().toLowerCase();
  if (!s || !VALID_SENSOR_STATES.has(s)) return null;
  switch (s) {
    case "live":
      return { label: "Live", variant: "positive" };
    case "manual":
      return { label: "Manual", variant: "neutral" };
    case "stale":
      return { label: "Stale", variant: "warning" };
    case "invalid":
      return { label: "Invalid", variant: "error" };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Source / vendor presenter helpers (presenter-only — no auth/ownership).
// ---------------------------------------------------------------------------

const SOURCE_DISPLAY_LABELS: Record<string, string> = {
  // Display labels only. No network calls, no device actions — this map
  // is purely a presenter lookup for grower-facing badges.
  pi_bridge: "Pi bridge",
  node_red_bridge: "Node-RED",
  ecowitt: "EcoWitt",
  csv: "CSV",
  live: "Live",
  manual: "Manual",
  sim: "Simulated",
  stale: "Stale",
  invalid: "Invalid",
  demo: "Demo",
  home_assistant_bridge: "Home Assistant",
  ha_forwarded: "Home Assistant",
  esp32_arduino: "ESP32",
  esp32_arduino_sht31: "ESP32 (SHT31)",
  esp32_esphome: "ESPHome",
  webhook: "Webhook",
  webhook_generic: "Webhook",
  mqtt: "MQTT",
  esp32_mqtt_bridge: "MQTT bridge",
};

const VENDOR_DISPLAY_LABELS: Record<string, string> = {
  ecowitt: "EcoWitt",
  home_assistant: "Home Assistant",
  homeassistant: "Home Assistant",
  shelly: "Shelly",
  sensorpush: "SensorPush",
};

/**
 * Resolve the display label for a snapshot's `source`. Unknown values
 * fall back to a sanitized echo of the trimmed input (letters/digits/
 * dash/underscore/space only, 32-char cap) so a raw enum value never
 * looks like trusted live telemetry.
 */
export function resolveDiarySensorSourceLabel(source: string | null | undefined): string | null {
  if (typeof source !== "string") return null;
  const trimmed = source.trim();
  if (!trimmed) return null;
  const key = trimmed.toLowerCase();
  if (SOURCE_DISPLAY_LABELS[key]) return SOURCE_DISPLAY_LABELS[key];
  const sanitized = key
    .replace(/[^a-z0-9_\-\s]/g, "")
    .slice(0, 32)
    .trim();
  if (!sanitized) return null;
  return sanitized.charAt(0).toUpperCase() + sanitized.slice(1);
}

/**
 * Resolve the lineage label for a snapshot's `vendor`. Vendor is
 * lineage only — it must NEVER influence authorization, ownership, or
 * routing. Unknown vendors fall back to a sanitized echo so the badge
 * cannot be styled as authoritative.
 */
export function resolveDiarySensorVendorLabel(vendor: string | null | undefined): string | null {
  if (typeof vendor !== "string") return null;
  const trimmed = vendor.trim();
  if (!trimmed) return null;
  const key = trimmed.toLowerCase();
  if (VENDOR_DISPLAY_LABELS[key]) return VENDOR_DISPLAY_LABELS[key];
  // Keep grower-typed casing for unknown vendor lineage; cap length.
  return trimmed.slice(0, 32);
}

const EVENT_TYPE_TITLES: Record<string, string> = {
  watering: "Watering",
  water: "Watering",
  feeding: "Feeding",
  feed: "Feeding",
  training: "Training",
  defoliation: "Defoliation",
  topping: "Topping",
  lst: "Low-stress training",
  transplant: "Transplant",
  observation: "Observation",
  note: "Note",
  photo: "Photo",
  measurement: "Measurement",
  ph_check: "pH check",
  ec_check: "EC check",
  pest: "Pest sighting",
  harvest: "Harvest",
  flush: "Flush",
  action_followup: "Follow-up",
  action_outcome: "Outcome",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toEpoch(v: string | number | Date | null | undefined): number | null {
  if (v == null) return null;
  if (v instanceof Date) {
    const t = v.getTime();
    return Number.isFinite(t) ? t : null;
  }
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
  }
  return null;
}

function isNormalizedEntry(v: unknown): v is NormalizedDiaryEntry {
  if (v == null || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    typeof r.eventType === "string" &&
    "details" in r &&
    "warnings" in r &&
    "isValidForAiContext" in r
  );
}

function titleForEventType(eventType: string, extras?: Record<string, unknown> | null): string {
  const key = (eventType || "").toLowerCase().trim();
  if (key === "action_followup") {
    return composeActionFollowUpTitle(extras?.outcome);
  }
  // Note and Issue both persist as observations: the note marker and the
  // issue subtype tell them apart; an unmarked observation stays as it is.
  if (hasQuickLogNoteMarker(extras)) return EVENT_TYPE_TITLES.note;
  if (key === "observation" && isQuickLogIssueSubtype(extras?.subtype)) {
    return QUICK_LOG_ISSUE_TIMELINE_LABEL;
  }
  if (key && EVENT_TYPE_TITLES[key]) return EVENT_TYPE_TITLES[key];
  if (!key) return "Diary entry";
  // Safe fallback for unknown event types — capitalize the first character
  // of a sanitized key (alnum + dash/underscore/space only). Never echo
  // arbitrary punctuation or html.
  const sanitized = key
    .replace(/[^a-z0-9_\-\s]/g, "")
    .slice(0, 32)
    .trim();
  if (!sanitized) return "Diary entry";
  return sanitized.charAt(0).toUpperCase() + sanitized.slice(1);
}

function clipNotePreview(note: string, maxLen: number): string {
  if (!note) return "";
  // Normalize repeated section labels + missing-space concat artifacts
  // BEFORE clipping so the preview reads cleanly. Collapse whitespace so
  // previews don't surface formatting artifacts.
  const flat = normalizeDiaryNoteText(note).replace(/\s+/g, " ").trim();
  if (flat.length <= maxLen) return flat;
  return flat.slice(0, Math.max(0, maxLen - 1)).trimEnd() + "…";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizedToken(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim().toLowerCase() : null;
}

/**
 * Resolve one diary row's effective stage for Timeline presentation.
 *
 * A recognized top-level diary stage is authoritative. Guided Symptom Check
 * companions intentionally persist their confirmed stage inside
 * `details.observation_stage`, because the canonical event writer does not
 * populate `diary_entries.stage`. That fallback is accepted only when the row
 * still proves the complete guided-observation identity: observation event,
 * issue subtype, and one supported observed sign. Generic or malformed rows
 * cannot promote arbitrary details into a trusted stage label.
 *
 * Quick Log v2 waterings (zero-defect board D8) have the same gap: their RPC
 * writes no stage column, so the sheet stamps the target's stage in
 * `details.stage`. That key is read only when the row also carries the
 * server-set watering identity (`event_type: "watering"` and
 * `quick_log_version: 2`).
 *
 * `normalizeDiaryEntry` preserves unknown detail keys under `details.extras`,
 * so this resolver understands both raw Supabase rows and normalized entries.
 */
export function resolveTimelineDiaryEntryStage(
  entry: TimelineDiaryStageEntryLike | null | undefined,
): CanonicalQuickLogStage | null {
  if (!entry) return null;

  const storedStage = normalizeQuickLogStage(entry.stage);
  if (storedStage) return storedStage;

  const details = asRecord(entry.details);
  if (!details) return null;
  const normalizedExtras =
    typeof details.declaredEventType === "string" ? asRecord(details.extras) : null;
  const readDetail = (key: string): unknown => details[key] ?? normalizedExtras?.[key];

  const eventType =
    normalizedToken(entry.eventType) ??
    normalizedToken(details.event_type) ??
    normalizedToken(details.eventType) ??
    normalizedToken(details.declaredEventType);
  // Zero-defect board D8: a Quick Log v2 watering keeps the target's stage at
  // save time in details.stage, because its RPC writes no stage column. The
  // server sets event_type and quick_log_version itself, over any caller copy.
  if (eventType === "watering" && readDetail("quick_log_version") === 2) {
    return normalizeQuickLogStage(readDetail("stage"));
  }
  if (eventType !== "observation") return null;
  if (normalizedToken(readDetail("subtype")) !== "issue") return null;
  if (!findCannabisSymptomByObservedSign(readDetail("observedSign"))) return null;

  return normalizeQuickLogStage(readDetail("observation_stage"));
}

function resolveEntryWateringAmountMl(entry: NormalizedDiaryEntry): number | null {
  if (entry.details.wateringAmountMl != null) return entry.details.wateringAmountMl;
  const extras = asRecord(entry.details.extras);
  const wObj = asRecord(extras?.watering);
  const fObj = asRecord(extras?.feeding);
  const raw = wObj?.volume_ml ?? fObj?.volume_ml ?? extras?.volume_ml;
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw <= 1_000_000) return raw;
  return null;
}

function hasWateringVolumeEvidence(entry: NormalizedDiaryEntry): boolean {
  if (entry.details.wateringAmountMl != null) return true;
  const extras = asRecord(entry.details.extras);
  const wObj = asRecord(extras?.watering);
  const wVol = wObj?.volume_ml;
  if (typeof wVol === "number" && Number.isFinite(wVol) && wVol >= 0 && wVol <= 1_000_000) {
    return true;
  }
  const ev = (entry.eventType || "").toLowerCase();
  if (ev === "feeding") return false;
  const flatVol = extras?.volume_ml;
  return (
    typeof flatVol === "number" && Number.isFinite(flatVol) && flatVol >= 0 && flatVol <= 1_000_000
  );
}

function buildSubtitle(entry: NormalizedDiaryEntry, stage: CanonicalQuickLogStage | null): string {
  const parts: string[] = [];
  if (entry.dayOfGrow != null) parts.push(`Day ${entry.dayOfGrow}`);
  if (stage) parts.push(stage);
  const wateringAmountMl = resolveEntryWateringAmountMl(entry);
  if (wateringAmountMl != null) {
    parts.push(`${wateringAmountMl} ml`);
  }
  if (entry.details.ph != null) parts.push(`pH ${entry.details.ph}`);
  if (entry.details.ec != null) parts.push(`EC ${entry.details.ec}`);
  return parts.join(" · ");
}

function buildTags(entry: NormalizedDiaryEntry): string[] {
  const tags: string[] = [];
  const ev = (entry.eventType || "").toLowerCase();
  if (ev) tags.push(ev);
  if (entry.photoUrl) tags.push("photo");
  if (entry.details.sensorSnapshot) tags.push("sensor-snapshot");
  if (hasWateringVolumeEvidence(entry)) tags.push("watering");
  if (entry.details.nutrients && entry.details.nutrients.length > 0) {
    tags.push("feeding");
  }
  if (entry.details.trainingActions && entry.details.trainingActions.length > 0) {
    tags.push("training");
  }
  if (entry.details.symptoms && entry.details.symptoms.length > 0) {
    tags.push("symptoms");
  }
  if (entry.details.ph != null || entry.details.ec != null) tags.push("nutrient");
  // Deduplicate, stable order.
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    if (!seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

function matchesEventType(ev: string, filter: string | string[] | null | undefined): boolean {
  if (filter == null) return true;
  const list = Array.isArray(filter) ? filter : [filter];
  const set = new Set(list.map((s) => (s ?? "").toLowerCase()));
  return set.has((ev ?? "").toLowerCase());
}

function matchesStage(
  entry: TimelineDiaryStageEntryLike,
  filter: string | string[] | null | undefined,
): boolean {
  if (filter == null) return true;
  const list = Array.isArray(filter) ? filter : [filter];
  const set = new Set(
    list
      .map((stage) => normalizeQuickLogStage(stage))
      .filter((stage): stage is CanonicalQuickLogStage => stage !== null),
  );
  const resolved = resolveTimelineDiaryEntryStage(entry);
  return resolved !== null && set.has(resolved);
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

export function toTimelineItem(
  entry: NormalizedDiaryEntry,
  opts: { notePreviewMaxLength?: number } = {},
): GrowDiaryTimelineItem {
  const maxLen = opts.notePreviewMaxLength ?? DEFAULT_NOTE_PREVIEW_MAX;
  const timestamp = entry.createdAt ? Date.parse(entry.createdAt) : null;
  const stage = resolveTimelineDiaryEntryStage(entry);
  return {
    id: entry.id,
    title: titleForEventType(entry.eventType, entry.details.extras ?? null),
    subtitle: buildSubtitle(entry, stage),
    timestamp: Number.isFinite(timestamp as number) ? (timestamp as number) : null,
    timestampLabel: entry.createdAtLabel,
    growId: entry.growId,
    plantId: entry.plantId,
    tentId: entry.tentId,
    stage,
    eventType: entry.eventType,
    notePreview: clipNotePreview(entry.note, maxLen),
    hasPhoto: !!entry.photoUrl,
    hasSensorSnapshot: !!entry.details.sensorSnapshot,
    sensorSnapshotState: entry.details.sensorSnapshot?.state ?? null,
    sensorSourceLabel: resolveDiarySensorSourceLabel(entry.details.sensorSnapshot?.source ?? null),
    sensorVendorLabel: resolveDiarySensorVendorLabel(entry.details.sensorSnapshot?.vendor ?? null),
    tags: buildTags(entry),
    warnings: entry.warnings.slice(),
    isUsefulForAiContext: entry.isValidForAiContext,
  };
}

export function buildGrowDiaryTimeline(
  input: BuildGrowDiaryTimelineInput | null | undefined,
): GrowDiaryTimelineItem[] {
  if (!input) return [];
  const filter: GrowDiaryTimelineFilter = input.filter ?? {};
  const includeInvalid = !!filter.includeInvalid;

  // Source entries — accept pre-normalized OR raw.
  const source: NormalizedDiaryEntry[] = [];
  if (Array.isArray(input.entries)) {
    for (const e of input.entries) {
      if (isNormalizedEntry(e)) source.push(e);
    }
  }
  if (Array.isArray(input.rawEntries)) {
    for (const raw of input.rawEntries) {
      const n = normalizeDiaryEntry(raw, {
        growStartedAt: input.growStartedAt,
        plantStartedAt: input.plantStartedAt,
        now: input.now,
      });
      if (n) source.push(n);
    }
  }

  const startEpoch = toEpoch(filter.startAt ?? null);
  const endEpoch = toEpoch(filter.endAt ?? null);

  const filtered = source.filter((e) => {
    if (!includeInvalid && !e.isValidForAiContext) return false;
    if (filter.growId != null && e.growId !== filter.growId) return false;
    if (filter.plantId != null && e.plantId !== filter.plantId) return false;
    if (filter.tentId != null && e.tentId !== filter.tentId) return false;
    if (!matchesEventType(e.eventType, filter.eventType)) return false;
    if (!matchesStage(e, filter.stage)) return false;
    if (startEpoch != null || endEpoch != null) {
      const t = e.createdAt ? Date.parse(e.createdAt) : NaN;
      if (!Number.isFinite(t)) return false;
      if (startEpoch != null && t < startEpoch) return false;
      if (endEpoch != null && t > endEpoch) return false;
    }
    return true;
  });

  const items = filtered.map((e) =>
    toTimelineItem(e, { notePreviewMaxLength: input.notePreviewMaxLength }),
  );

  // Newest-first; invalid timestamps sort last. Stable lexical id tie-break.
  items.sort((a, b) => {
    const at = a.timestamp ?? -Infinity;
    const bt = b.timestamp ?? -Infinity;
    if (at !== bt) return bt - at;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  return items;
}
