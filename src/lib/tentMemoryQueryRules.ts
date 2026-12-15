/**
 * Tent Timeline memory selection.
 *
 * The diary read is already `tent_id = this tent`, then newest-first, then
 * a page cap. That page still contains Quick Log companion mirrors
 * (`details.linked_grow_event_id`). The display used to skip those mirrors
 * after the cap, so a tent whose chips show a handful of cards can still
 * fill the page with mirrors and drop the oldest visible card when a new
 * mirror is saved. The new mirror never becomes a chip.
 *
 * The visible read is two capped pages, both tent-scoped. Timeline memory
 * renders both pages, one card per link. That same list is what the chips
 * count and what a chip filters. The grouped section drops a card whose
 * diary row is already in that list.
 */
import type { QuickLogTimelineEntry } from "@/lib/quickLogTimelineGroupingViewModel";
import {
  filterTimelineMemoryItems,
  type TimelineDiaryItem,
  type TimelineFilterKey,
} from "@/lib/timelineFilterRules";

export interface TentMemoryDiaryRow {
  id: string;
  tent_id: string | null;
  plant_id: string | null;
  entry_at: string;
  note: string | null;
  photo_url: string | null;
  details: unknown;
}

export class TentMemoryQuery {
  static linkedGrowEventId(details: unknown): string | null {
    if (!details || typeof details !== "object") return null;
    const value = (details as Record<string, unknown>).linked_grow_event_id;
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  static isCompanion(row: TentMemoryDiaryRow): boolean {
    return TentMemoryQuery.linkedGrowEventId(row.details) !== null;
  }

  /** Photo stored on the diary column or, for a Quick Log mirror, in details. */
  static photoUrl(row: TentMemoryDiaryRow): string | null {
    if (typeof row.photo_url === "string" && row.photo_url.trim().length > 0) return row.photo_url;
    if (!row.details || typeof row.details !== "object") return null;
    const value = (row.details as Record<string, unknown>).photo_url;
    return typeof value === "string" && value.trim().length > 0 ? value : null;
  }

  static compareNewest<T extends TentMemoryDiaryRow>(a: T, b: T): number {
    if (a.entry_at > b.entry_at) return -1;
    if (a.entry_at < b.entry_at) return 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  static primaryPage<T extends TentMemoryDiaryRow>(
    rows: readonly T[],
    tentId: string,
    pageSize: number,
  ): T[] {
    return rows
      .filter((row) => row.tent_id === tentId && !TentMemoryQuery.isCompanion(row))
      .sort(TentMemoryQuery.compareNewest)
      .slice(0, pageSize);
  }

  static companionPage<T extends TentMemoryDiaryRow>(
    rows: readonly T[],
    tentId: string,
    pageSize: number,
  ): T[] {
    return rows
      .filter((row) => row.tent_id === tentId && TentMemoryQuery.isCompanion(row))
      .sort(TentMemoryQuery.compareNewest)
      .slice(0, pageSize);
  }

  /**
   * One card per saved entry. Two rows that name the same
   * `linked_grow_event_id` collapse to the newest. Rows from other tents
   * are left out.
   */
  static projectCards<T extends TentMemoryDiaryRow>(
    primary: readonly T[],
    companions: readonly T[],
    tentId: string,
  ): T[] {
    const sorted = [...primary, ...companions]
      .filter((row) => row.tent_id === tentId)
      .sort(TentMemoryQuery.compareNewest);
    const byKey = new Map<string, T>();
    for (const row of sorted) {
      const link = TentMemoryQuery.linkedGrowEventId(row.details);
      const key = link ? `link:${link}` : `row:${row.id}`;
      if (!byKey.has(key)) byKey.set(key, row);
    }
    return [...byKey.values()].sort(TentMemoryQuery.compareNewest);
  }

  /** Diary rows Timeline memory itself renders. Mirrors stay on the grouped card. */
  static selectVisibleRows<T extends TentMemoryDiaryRow>(
    rows: readonly T[],
    tentId: string,
    pageSize: number,
  ): T[] {
    return TentMemoryQuery.primaryPage(rows, tentId, pageSize);
  }

  /** Query key of the tent Timeline memory list. Both sections share it. */
  static memoryListQueryKey(tentId: string | null, limit: number = 100): readonly unknown[] {
    return ["timeline_memory", "tent", null, null, tentId, limit];
  }

  /**
   * One chip row per grouped card. The card stays in the grouped section,
   * and that section shows a card only when this same row survives the chip.
   */
  static chipItem(entry: QuickLogTimelineEntry): TimelineDiaryItem | null {
    if (entry.kind !== "action" && entry.kind !== "grouped") return null;
    const action = entry.action;
    if (!action.id || !action.occurredAt) return null;
    const photo = action.photo;
    const hasPhoto = Boolean(
      (photo?.diaryEntryId && photo.diaryEntryId.trim()) ||
        (photo?.photoUrl && photo.photoUrl.trim()),
    );
    return {
      kind: "diary",
      key: `quicklog-grouped-${action.id}`,
      occurredAt: action.occurredAt,
      eventType: action.kind === "water" ? "watering" : "observation",
      hasPhoto,
      note: action.noteText ?? null,
    };
  }

  static chipItems(entries: readonly QuickLogTimelineEntry[]): TimelineDiaryItem[] {
    const items: TimelineDiaryItem[] = [];
    for (const entry of entries) {
      const item = TentMemoryQuery.chipItem(entry);
      if (item) items.push(item);
    }
    return items;
  }

  static entriesForFilter<T extends QuickLogTimelineEntry>(
    entries: readonly T[],
    filter: TimelineFilterKey,
  ): T[] {
    const visible = new Set(
      filterTimelineMemoryItems(TentMemoryQuery.chipItems(entries), filter).map((item) => item.key),
    );
    return entries.filter((entry) => {
      const item = TentMemoryQuery.chipItem(entry);
      return item !== null && visible.has(item.key);
    });
  }
}
