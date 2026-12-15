/**
 * Tent Timeline memory selection.
 *
 * Filter to the tent first, then keep every matching diary row, newest
 * first. A limit applied to this set (or to a wider page before the tent
 * filter) drops an older tent card when a Quick Log row is saved and hides
 * that new row from the count. Quick Log mirrors stay in the set: they are
 * the tent entry the grower just saved.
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
  /**
   * Server page size for a tent-scoped diary read. The visible selection
   * does not truncate. This bound only keeps the request finite; it is not
   * the old 100-row window that evicted tent cards.
   */
  static readonly fetchLimit = 10000;

  static selectVisibleRows<T extends TentMemoryDiaryRow>(rows: readonly T[], tentId: string): T[] {
    return rows
      .filter((row) => row.tent_id === tentId)
      .sort((a, b) => {
        if (a.entry_at > b.entry_at) return -1;
        if (a.entry_at < b.entry_at) return 1;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
  }
}
