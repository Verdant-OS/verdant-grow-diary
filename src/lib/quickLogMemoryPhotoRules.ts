/**
 * quickLogMemoryPhotoRules — pure helpers that let a QuickLog memory card
 * show the photo saved with its Water or Note action.
 *
 * The Quick Log save writes the photo reference on the diary row that names
 * the action's grow_events id (`details.linked_grow_event_id`). The Timeline
 * shows that diary row with its image; the memory card shows the action row,
 * which carries no photo of its own. These helpers restore that exact
 * relationship for display.
 *
 * Safety contract:
 *  - Pure: no I/O, React, Supabase, timers, clock or mutation.
 *  - Joins by the saved action id only. Timestamps never pair a photo with an
 *    action, and the diary row must sit on the same plant and tent.
 *  - Carries the persisted reference as stored. It is never a display URL:
 *    `useDiaryPhotoDisplayRows` applies the owner check and asks storage for
 *    a short-lived URL, the same way the Timeline's photos are resolved.
 *  - An action with no photo row is returned unchanged (same object).
 *  - Only a card that can show the thumbnail lends its photo to signing and to
 *    the full image viewer: the Pheno receipt and AI Doctor evidence cards
 *    replace the action card and show no photo, so theirs stay out.
 *  - Display-only. Nothing here saves, edits, corrects or retracts an entry.
 */

import { isAiDoctorPhase1EvidenceEvent } from "@/lib/aiDoctorPhase1TimelineEvidenceViewModel";
import {
  extractQuickLogCompanionView,
  type QuickLogDiaryRowLike,
} from "@/lib/quick-log/quickLogDiaryCompanionRules";
import type {
  QuickLogActionEvent,
  QuickLogActionPhotoReference,
  QuickLogTimelineEntry,
} from "@/lib/quickLogTimelineGroupingViewModel";

/** Alt text when the entry has no caption of its own. */
export const QUICK_LOG_MEMORY_PHOTO_FALLBACK_ALT = "Quick Log photo";
export const QUICK_LOG_MEMORY_PHOTO_LOADING_LABEL = "Loading photo…";
export const QUICK_LOG_MEMORY_PHOTO_UNAVAILABLE_LABEL = "Photo couldn't be loaded right now.";

export interface QuickLogMemoryPhotoDiaryRow extends QuickLogDiaryRowLike {
  id: string;
  entry_at: string;
  plant_id: string | null;
  tent_id: string | null;
  details: unknown;
}

function nonBlankString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function detailsPhotoUrl(details: unknown): string | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  return nonBlankString((details as Record<string, unknown>).photo_url);
}

function toPhotoReference(row: QuickLogMemoryPhotoDiaryRow): QuickLogActionPhotoReference {
  return {
    diaryEntryId: row.id,
    entryAt: nonBlankString(row.entry_at),
    photoUrl: nonBlankString(row.photo_url),
    detailsPhotoUrl: detailsPhotoUrl(row.details),
  };
}

/** Newest diary row first; the row id settles a tie so the pick is stable. */
function comparePhotoRows(a: QuickLogMemoryPhotoDiaryRow, b: QuickLogMemoryPhotoDiaryRow): number {
  const aTime = Date.parse(a.entry_at);
  const bTime = Date.parse(b.entry_at);
  const aValid = Number.isFinite(aTime);
  const bValid = Number.isFinite(bTime);
  if (aValid && bValid && aTime !== bTime) return bTime - aTime;
  if (aValid !== bValid) return aValid ? -1 : 1;
  return a.id.localeCompare(b.id);
}

/**
 * Attach the saved photo reference to each Water/Note action whose diary row
 * names it. Entries without a photo row keep their identity, so a caller that
 * compares references sees no change for them.
 */
export function attachQuickLogMemoryPhotos(
  entries: ReadonlyArray<QuickLogTimelineEntry> | null | undefined,
  diaryRows: ReadonlyArray<QuickLogMemoryPhotoDiaryRow> | null | undefined,
): QuickLogTimelineEntry[] {
  const list = Array.isArray(entries) ? [...entries] : [];
  const rowsByActionId = new Map<string, QuickLogMemoryPhotoDiaryRow[]>();
  for (const row of diaryRows ?? []) {
    if (!row || typeof row.id !== "string" || row.id.length === 0) continue;
    const view = extractQuickLogCompanionView(row);
    if (!view || !view.photoUrl) continue;
    const bucket = rowsByActionId.get(view.linkedGrowEventId);
    if (bucket) bucket.push(row);
    else rowsByActionId.set(view.linkedGrowEventId, [row]);
  }
  if (rowsByActionId.size === 0) return list;

  return list.map((entry) => {
    if (!entry || entry.kind === "environment") return entry;
    const action = entry.action;
    const candidates = (rowsByActionId.get(action.id) ?? []).filter(
      (row) => row.plant_id === action.plantId && row.tent_id === action.tentId,
    );
    if (candidates.length === 0) return entry;
    const chosen = [...candidates].sort(comparePhotoRows)[0];
    return { ...entry, action: { ...action, photo: toPhotoReference(chosen) } };
  });
}

/**
 * Whether the QuickLog memory card for this entry is the action card that can
 * show a photo. The section renders the Pheno receipt card when a receipt is
 * attached, and the AI Doctor evidence card when the attached evidence is
 * Phase 1 evidence (the same test its view model applies); both replace the
 * action card and have no place for a thumbnail.
 */
export function quickLogMemoryEntryShowsActionPhoto(
  entry: QuickLogTimelineEntry | null | undefined,
): boolean {
  if (!entry || entry.kind === "environment") return false;
  const action = entry.action;
  if (action.phenoEvidenceReceipt) return false;
  const evidence = action.aiDoctorPhase1Evidence ?? null;
  if (evidence && isAiDoctorPhase1EvidenceEvent({ details: evidence.details })) return false;
  return true;
}

/** Row shape `useDiaryPhotoDisplayRows` signs and the photo viewer lists. */
export interface QuickLogMemoryPhotoSigningRow {
  [key: string]: unknown;
  /** diary_entries.id that holds the photo. */
  id: string;
  photo_url: string | null;
  details: { photo_url: string } | null;
  /** The action's own time, so the viewer caption matches the card. */
  entry_at: string;
  /** The action's caption, shown under the full image. */
  note: string;
}

/**
 * One signing row per photo-bearing action whose card shows the thumbnail, in
 * entry order. A diary row is listed once even if two entries were to name it.
 */
export function buildQuickLogMemoryPhotoSigningRows(
  entries: ReadonlyArray<QuickLogTimelineEntry> | null | undefined,
): QuickLogMemoryPhotoSigningRow[] {
  const rows: QuickLogMemoryPhotoSigningRow[] = [];
  const seen = new Set<string>();
  for (const entry of entries ?? []) {
    if (!entry || entry.kind === "environment") continue;
    if (!quickLogMemoryEntryShowsActionPhoto(entry)) continue;
    const photo = entry.action.photo;
    if (!photo || !photo.diaryEntryId || seen.has(photo.diaryEntryId)) continue;
    seen.add(photo.diaryEntryId);
    rows.push({
      id: photo.diaryEntryId,
      photo_url: photo.photoUrl,
      details: photo.detailsPhotoUrl ? { photo_url: photo.detailsPhotoUrl } : null,
      entry_at: entry.action.occurredAt,
      note: typeof entry.action.noteText === "string" ? entry.action.noteText : "",
    });
  }
  return rows;
}

/** Photo-holding diary row ids for the entries as rendered, in that order. */
export function listQuickLogMemoryPhotoDiaryEntryIds(
  entries: ReadonlyArray<QuickLogTimelineEntry> | null | undefined,
): string[] {
  return buildQuickLogMemoryPhotoSigningRows(entries).map((row) => row.id);
}

/**
 * Diary row id → display URL, read from the rows `useDiaryPhotoDisplayRows`
 * returns. That hook exposes only http(s) URLs it validated or signed, and
 * null for anything else, so a stored path can never reach an image tag here.
 */
export function mapQuickLogMemoryPhotoDisplayUrls(
  displayRows: ReadonlyArray<{ id?: unknown; photo_url?: unknown }> | null | undefined,
): Map<string, string> {
  const urls = new Map<string, string>();
  for (const row of displayRows ?? []) {
    if (!row || typeof row.id !== "string" || row.id.length === 0) continue;
    if (typeof row.photo_url !== "string" || !/^https?:\/\//i.test(row.photo_url)) continue;
    if (!urls.has(row.id)) urls.set(row.id, row.photo_url);
  }
  return urls;
}

/** Alt text is the entry's caption; a blank caption gets a plain label. */
export function buildQuickLogMemoryPhotoAlt(noteText: string | null | undefined): string {
  const caption = typeof noteText === "string" ? noteText.trim() : "";
  return caption.length > 0 ? caption : QUICK_LOG_MEMORY_PHOTO_FALLBACK_ALT;
}

/** Identity of one image load, so a re-signed URL gets a fresh attempt. */
export function quickLogMemoryPhotoLoadKey(diaryEntryId: string, url: string): string {
  return JSON.stringify([diaryEntryId, url]);
}

export type QuickLogMemoryPhotoView =
  | { status: "none" }
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; diaryEntryId: string; url: string; alt: string };

export interface ResolveQuickLogMemoryPhotoViewInput {
  action: Pick<QuickLogActionEvent, "photo" | "noteText"> | null | undefined;
  /** Diary row id → display URL that passed the owner check and signing. */
  displayUrlByDiaryEntryId: ReadonlyMap<string, string>;
  /** Signed URLs are still being requested. */
  isResolving: boolean;
  /** Load keys (see `quickLogMemoryPhotoLoadKey`) whose image failed to load. */
  failedLoadKeys: ReadonlySet<string>;
}

/**
 * What the card shows for its photo. `none` leaves the card exactly as it was
 * before photos were supported. A photo that cannot be shown is said so; it is
 * never dropped silently and never breaks the caption beside it.
 */
export function resolveQuickLogMemoryPhotoView(
  input: ResolveQuickLogMemoryPhotoViewInput,
): QuickLogMemoryPhotoView {
  const photo = input.action?.photo ?? null;
  if (!photo || !photo.diaryEntryId) return { status: "none" };
  const url = input.displayUrlByDiaryEntryId.get(photo.diaryEntryId) ?? null;
  if (url) {
    if (input.failedLoadKeys.has(quickLogMemoryPhotoLoadKey(photo.diaryEntryId, url))) {
      return { status: "unavailable" };
    }
    return {
      status: "ready",
      diaryEntryId: photo.diaryEntryId,
      url,
      alt: buildQuickLogMemoryPhotoAlt(input.action?.noteText),
    };
  }
  return input.isResolving ? { status: "loading" } : { status: "unavailable" };
}
