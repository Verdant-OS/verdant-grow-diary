/**
 * tentPlantLastSeenRules — the one-line "last seen" status on each plant row at
 * the top of the Tent page ("Watered 2d ago", "Note · 5h ago", "No logs yet").
 *
 * Pure: no React, no I/O, no clock (`nowMs` is injected). The page passes the
 * diary rows it already loads for its plant roster (the newest rows per plant),
 * so the newest entry is known without another read.
 *
 * Truthfulness:
 *  - "No logs yet" is said only when that plant's read finished and returned
 *    nothing. A pending or failed read says so instead.
 *  - Whole-tent entries (no plant id) are never credited to one plant.
 *  - A missing, invalid or future date never becomes an age.
 */
import {
  normalizeDiaryEntries,
  sortDiaryEntriesNewestFirst,
  type NormalizedDiaryEntry,
} from "@/lib/diaryEntryRules";
import { resolveQuickLogEventIdentity } from "@/lib/quickLogEventIdentityRules";
import { formatAgeLabel } from "@/lib/sensorSnapshotFreshnessRules";

export type TentPlantLogReadState = "loading" | "error" | "ready";

export type TentPlantLastSeenKind = "entry" | "none" | "undated" | "loading" | "unavailable";

export interface TentPlantLastSeen {
  kind: TentPlantLastSeenKind;
  text: string;
}

export const TENT_PLANT_LAST_SEEN_COPY = {
  none: "No logs yet",
  loading: "Loading last log…",
  unavailable: "Last log unavailable",
  undated: "Logged, date unknown",
  justNow: "just now",
} as const;

/** Actions that read naturally in the past tense; every other type keeps its label. */
const PAST_TENSE_BY_EVENT_TYPE: Readonly<Record<string, string>> = {
  watering: "Watered",
  feeding: "Fed",
};

/** A photo or video added to a Quick Log is saved as its own row moments after the log. */
const ATTACHMENT_LABEL_BY_MARKER: ReadonlyMap<string, string> = new Map([
  ["quicklog_photo_attachment", "Photo"],
  ["quicklog_video_attachment", "Video"],
]);
const ATTACHMENT_PAIR_MS = 5 * 60 * 1000;

/** Tolerated difference between the saving device's clock and this one. */
const CLOCK_SKEW_MS = 5 * 60 * 1000;

function entryTime(entry: NormalizedDiaryEntry): number {
  return entry.createdAt ? Date.parse(entry.createdAt) : Number.NaN;
}

/** "Photo" or "Video" for an attachment row, null for a log. */
function attachmentLabel(entry: NormalizedDiaryEntry): string | null {
  return ATTACHMENT_LABEL_BY_MARKER.get(entry.details.declaredEventType ?? "") ?? null;
}

function formatEntry(entry: NormalizedDiaryEntry, nowMs: number): string {
  const ageMs = Math.max(0, nowMs - entryTime(entry));
  const age =
    ageMs < 60_000
      ? TENT_PLANT_LAST_SEEN_COPY.justNow
      : (formatAgeLabel(ageMs) ?? TENT_PLANT_LAST_SEEN_COPY.justNow);
  const attachment = attachmentLabel(entry);
  if (attachment) return `${attachment} · ${age}`;
  const identity = resolveQuickLogEventIdentity(entry);
  const pastTense = PAST_TENSE_BY_EVENT_TYPE[identity.effectiveEventType];
  return pastTense ? `${pastTense} ${age}` : `${identity.displayLabel} · ${age}`;
}

/** The status for one plant, from that plant's own normalized entries. */
function resolveOne(
  entries: readonly NormalizedDiaryEntry[],
  hasUnreadableRow: boolean,
  readState: TentPlantLogReadState | undefined,
  nowMs: number,
): TentPlantLastSeen {
  const dated = sortDiaryEntriesNewestFirst(entries).filter((entry) => {
    const at = entryTime(entry);
    return Number.isFinite(at) && at <= nowMs + CLOCK_SKEW_MS;
  });
  const newest = dated[0];
  if (newest) {
    // Name the action the grower logged, not the photo or video saved with it.
    const paired = attachmentLabel(newest)
      ? dated.find(
          (entry) =>
            !attachmentLabel(entry) && entryTime(newest) - entryTime(entry) <= ATTACHMENT_PAIR_MS,
        )
      : undefined;
    return { kind: "entry", text: formatEntry(paired ?? newest, nowMs) };
  }
  if (entries.length > 0) return { kind: "undated", text: TENT_PLANT_LAST_SEEN_COPY.undated };
  if (readState === "loading") return { kind: "loading", text: TENT_PLANT_LAST_SEEN_COPY.loading };
  if (readState === "ready" && !hasUnreadableRow) {
    return { kind: "none", text: TENT_PLANT_LAST_SEEN_COPY.none };
  }
  return { kind: "unavailable", text: TENT_PLANT_LAST_SEEN_COPY.unavailable };
}

function rawPlantId(row: unknown): string | null {
  if (row == null || typeof row !== "object") return null;
  const value = (row as Record<string, unknown>).plant_id;
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Plant id → its last-seen status, for every plant asked about. */
export function buildTentPlantLastSeen(input: {
  plantIds: readonly string[];
  /** The diary rows already loaded for the tent's plants. */
  diaryRows: ReadonlyArray<unknown> | null | undefined;
  readStateByPlantId: Readonly<Record<string, TentPlantLogReadState>> | null | undefined;
  nowMs: number;
}): Map<string, TentPlantLastSeen> {
  const rows = Array.isArray(input.diaryRows) ? input.diaryRows : [];
  const entriesByPlantId = new Map<string, NormalizedDiaryEntry[]>();
  for (const entry of normalizeDiaryEntries({ rawEntries: rows, now: input.nowMs })) {
    if (!entry.plantId) continue;
    const bucket = entriesByPlantId.get(entry.plantId);
    if (bucket) bucket.push(entry);
    else entriesByPlantId.set(entry.plantId, [entry]);
  }
  const plantIdsWithRows = new Set(rows.map(rawPlantId));

  return new Map(
    input.plantIds.map((plantId) => {
      const entries = entriesByPlantId.get(plantId) ?? [];
      const hasUnreadableRow = entries.length === 0 && plantIdsWithRows.has(plantId);
      const readState = input.readStateByPlantId?.[plantId];
      return [plantId, resolveOne(entries, hasUnreadableRow, readState, input.nowMs)] as const;
    }),
  );
}
