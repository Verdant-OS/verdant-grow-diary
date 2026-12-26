/**
 * Whether the Timeline activity lane has read far enough for an unlogged-day
 * line. A newest-first page shorter than the page size is the whole history,
 * even when the exact count did not come back. A full page with no count may
 * still have older rows, so that lane stays unread.
 *
 * Pure: no React, no Supabase, no clock.
 */

export class TimelineActivityLaneReachRules {
  /** Timeline asks for this many newest Quick Log events on each activity page. */
  static readonly PAGE_SIZE = 100;

  /**
   * `null` means the read could not say whether older rows remain.
   * A finite count wins. Otherwise a short page is complete.
   */
  static hasMore(loadedCount: number, total: number | null): boolean | null {
    if (typeof total === "number") return total > loadedCount;
    if (!Number.isSafeInteger(loadedCount) || loadedCount < 0) return null;
    if (loadedCount < TimelineActivityLaneReachRules.PAGE_SIZE) return false;
    return null;
  }
}
