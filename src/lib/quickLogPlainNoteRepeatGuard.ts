/**
 * Collects every plain-note repeat candidate a save must consult: the
 * session cache, a bounded created_at lookup, and the already-loaded diary
 * page. Delayed or failed Recent Activity history cannot hide a match that
 * the lookup or cache still holds.
 */

import { QuickLogPlainNoteHistoryLookup } from "@/lib/quickLogPlainNoteHistoryLookup";
import { QuickLogPlainNoteSessionCache } from "@/lib/quickLogPlainNoteSessionCache";
import {
  QuickLogNoteRepeatSaveRules,
  type RecentSavedNoteEntry,
} from "@/lib/quickLogNoteSaveRules";

export type QuickLogPlainNoteLookupSnapshot = {
  plantId: string | null;
  settled: boolean;
  queryable: boolean;
  failed: boolean;
  rows: unknown[];
};

export class QuickLogPlainNoteRepeatGuard {
  static settledSnapshot(
    snapshot: QuickLogPlainNoteLookupSnapshot,
    plantId: unknown,
  ): QuickLogPlainNoteLookupSnapshot | null {
    if (typeof plantId !== "string" || plantId.length === 0) return null;
    if (!snapshot.settled || snapshot.plantId !== plantId) return null;
    return snapshot;
  }

  static async recentEntries(input: {
    plantId: unknown;
    diaryRows: unknown;
    ownerId?: string | null;
    now: Date;
  }): Promise<RecentSavedNoteEntry[]> {
    const lookup = await QuickLogPlainNoteHistoryLookup.lookupRecentSamePlant({
      plantId: input.plantId,
      now: input.now,
    });
    return QuickLogPlainNoteRepeatGuard.recentEntriesFromKnown({
      plantId: input.plantId,
      diaryRows: input.diaryRows,
      ownerId: input.ownerId,
      lookupRows: lookup.rows,
      lookupQueryable: lookup.queryable,
      lookupFailed: lookup.failed,
      now: input.now,
    });
  }

  /**
   * Same candidate set as `recentEntries`, using lookup rows already fetched.
   * Quick Log and All Activities decide a repeat before the first await when
   * the prefetch for this plant has already settled, so a same-tick second
   * save still sees the in-flight lock and the first RPC call.
   */
  static recentEntriesFromKnown(input: {
    plantId: unknown;
    diaryRows: unknown;
    ownerId?: string | null;
    lookupRows: unknown;
    lookupQueryable: boolean;
    lookupFailed?: boolean;
    useCache?: boolean;
    now: Date;
  }): RecentSavedNoteEntry[] {
    // A successful lookup is freshness evidence for this plant. The session
    // cache covers a failed lookup, including when React Query still holds a
    // stale empty diary array. Incomplete test doubles that cannot query
    // diary_entries stay on the previous fail-open path.
    const useCache = input.useCache ?? (input.lookupQueryable && input.lookupFailed === true);
    return [
      ...(useCache
        ? QuickLogPlainNoteSessionCache.candidates(input.plantId, input.now, input.ownerId)
        : []),
      ...QuickLogNoteRepeatSaveRules.candidatesFromDiaryRows(input.lookupRows),
      ...QuickLogNoteRepeatSaveRules.candidatesFromDiaryRows(input.diaryRows),
    ];
  }
}
