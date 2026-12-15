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
 * renders the non-mirror page. The grouped section renders the Quick Log
 * card. Chip counts add that grouped card once, so a save moves All,
 * Photos, and Harvest evidence by 1.
 */

export interface TentMemoryGroupedAction {
  id?: string;
  kind?: string;
  occurredAt?: string;
  noteText?: string | null;
  photo?: unknown;
}

export interface TentMemoryGroupedEntry {
  kind: string;
  action?: TentMemoryGroupedAction | null;
}

export interface TentMemoryChipItem {
  kind: "diary";
  key: string;
  occurredAt: string;
  eventType: string | null;
  hasPhoto: boolean;
  note: string | null;
}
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

  /** Diary rows Timeline memory renders. Mirrors stay off this list. */
  static selectVisibleRows<T extends TentMemoryDiaryRow>(
    rows: readonly T[],
    tentId: string,
    pageSize: number,
  ): T[] {
    return TentMemoryQuery.primaryPage(rows, tentId, pageSize);
  }

  /**
   * One chip contribution per grouped Quick Log card. The card itself stays
   * in the grouped section.
   */
  static groupedChipItems(entries: readonly TentMemoryGroupedEntry[]): TentMemoryChipItem[] {
    const byAction = new Map<string, TentMemoryChipItem>();
    for (const entry of entries) {
      if (entry.kind !== "action" && entry.kind !== "grouped") continue;
      const action = entry.action;
      const id = action?.id?.trim();
      if (!id || byAction.has(id)) continue;
      const occurredAt = action?.occurredAt?.trim() ?? "";
      if (!occurredAt) continue;
      byAction.set(id, {
        kind: "diary",
        key: `quicklog-grouped-${id}`,
        occurredAt,
        eventType: action?.kind === "water" ? "watering" : "observation",
        hasPhoto: TentMemoryQuery.groupedActionHasPhoto(action?.photo),
        note: action?.noteText ?? null,
      });
    }
    return [...byAction.values()];
  }

  private static groupedActionHasPhoto(photo: unknown): boolean {
    if (!photo || typeof photo !== "object") return false;
    const reference = photo as { diaryEntryId?: unknown; photoUrl?: unknown };
    if (typeof reference.diaryEntryId === "string" && reference.diaryEntryId.trim().length > 0) {
      return true;
    }
    return typeof reference.photoUrl === "string" && reference.photoUrl.trim().length > 0;
  }
}
