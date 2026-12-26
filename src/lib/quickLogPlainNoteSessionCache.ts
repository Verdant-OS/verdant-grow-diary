/**
 * Session cache for confirmed plain-note saves. Structured entries are never
 * stored here, so a later watering, feeding, reading, or photo cannot be
 * suppressed by a previous caption. Entries are scoped to the signed-in owner.
 */

import {
  QUICK_LOG_NOTE_REPEAT_WINDOW_MINUTES,
  normalizeQuickLogNoteText,
  type RecentSavedNoteEntry,
} from "@/lib/quickLogNoteSaveRules";

export interface QuickLogPlainNoteCacheEntry {
  ownerId: string;
  plantId: string;
  note: string;
  eventType: string;
  savedAt: string;
}

const STORAGE_KEY = "verdant:quick-log:plain-note-session:v1";

function readAll(): QuickLogPlainNoteCacheEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCacheEntry);
  } catch {
    return [];
  }
}

function isCacheEntry(value: unknown): value is QuickLogPlainNoteCacheEntry {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.ownerId === "string" &&
    record.ownerId.length > 0 &&
    typeof record.plantId === "string" &&
    record.plantId.length > 0 &&
    typeof record.note === "string" &&
    typeof record.eventType === "string" &&
    typeof record.savedAt === "string"
  );
}

function writeAll(entries: QuickLogPlainNoteCacheEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // A full or blocked session store must not turn a confirmed save into a failure.
  }
}

export class QuickLogPlainNoteSessionCache {
  static remember(entry: {
    ownerId: string;
    plantId: string;
    note: string;
    eventType: string;
    savedAt: string;
  }): void {
    const ownerId = typeof entry.ownerId === "string" ? entry.ownerId.trim() : "";
    const plantId = typeof entry.plantId === "string" ? entry.plantId.trim() : "";
    const note = normalizeQuickLogNoteText(entry.note);
    if (!ownerId || !plantId || !note) return;
    const eventType =
      typeof entry.eventType === "string" && entry.eventType.trim()
        ? entry.eventType.trim()
        : "note";
    if (eventType !== "note" && eventType !== "observation") return;
    const savedAt =
      typeof entry.savedAt === "string" && entry.savedAt.trim()
        ? entry.savedAt
        : new Date().toISOString();
    const next = [{ ownerId, plantId, note, eventType, savedAt }, ...readAll()].slice(0, 40);
    writeAll(next);
  }

  static candidates(
    plantId: unknown,
    now: Date = new Date(),
    ownerId?: string | null,
  ): RecentSavedNoteEntry[] {
    if (typeof plantId !== "string" || plantId.length === 0) return [];
    if (typeof ownerId !== "string" || ownerId.length === 0) return [];
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) return [];
    const windowMs = QUICK_LOG_NOTE_REPEAT_WINDOW_MINUTES * 60_000;
    const nowMs = now.getTime();
    return readAll()
      .filter((entry) => entry.ownerId === ownerId && entry.plantId === plantId)
      .filter((entry) => {
        const savedMs = Date.parse(entry.savedAt);
        return Number.isFinite(savedMs) && Math.abs(nowMs - savedMs) <= windowMs;
      })
      .map((entry) => ({
        plantId: entry.plantId,
        note: entry.note,
        eventType: entry.eventType,
        savedAt: entry.savedAt,
      }));
  }
}
