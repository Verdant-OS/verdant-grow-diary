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

  /** Rows Timeline memory renders, and the rows its chips count. */
  static selectVisibleRows<T extends TentMemoryDiaryRow>(
    rows: readonly T[],
    tentId: string,
    pageSize: number,
  ): T[] {
    return TentMemoryQuery.projectCards(
      TentMemoryQuery.primaryPage(rows, tentId, pageSize),
      TentMemoryQuery.companionPage(rows, tentId, pageSize),
      tentId,
    );
  }

  /** Query key of the tent Timeline memory list. Both sections share it. */
  static memoryListQueryKey(tentId: string | null, limit: number = 100): readonly unknown[] {
    return ["timeline_memory", "tent", null, null, tentId, limit];
  }

  /**
   * Names the diary row each grouped action mirrors, so the grouped section
   * can drop that action when Timeline memory already shows the row.
   */
  static stampCompanionDiaryIds<
    T extends {
      kind: string;
      action?: { id?: string; companionDiaryEntryId?: string | null } | null;
    },
  >(entries: readonly T[], companionRows: readonly { id: string; details: unknown }[]): T[] {
    const byAction = new Map<string, string>();
    for (const row of companionRows) {
      const link = TentMemoryQuery.linkedGrowEventId(row.details);
      if (link && !byAction.has(link)) byAction.set(link, row.id);
    }
    return entries.map((entry) => {
      if (entry.kind !== "action" && entry.kind !== "grouped") return entry;
      const actionId = entry.action?.id;
      const diaryId = actionId ? byAction.get(actionId) : undefined;
      if (!entry.action || !diaryId || entry.action.companionDiaryEntryId === diaryId) {
        return entry;
      }
      return { ...entry, action: { ...entry.action, companionDiaryEntryId: diaryId } };
    });
  }

  static withoutMemoryCards<
    T extends { kind: string; action?: { companionDiaryEntryId?: string | null } | null },
  >(entries: readonly T[], memoryKeys: ReadonlySet<string>): T[] {
    if (memoryKeys.size === 0) return [...entries];
    return entries.filter((entry) => {
      if (entry.kind !== "action" && entry.kind !== "grouped") return true;
      const diaryId = entry.action?.companionDiaryEntryId;
      return typeof diaryId !== "string" || !memoryKeys.has(diaryId);
    });
  }
}
