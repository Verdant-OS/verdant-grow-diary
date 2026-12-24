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

export class QuickLogPlainNoteRepeatGuard {
  static async recentEntries(input: {
    plantId: unknown;
    diaryRows: unknown;
    now: Date;
  }): Promise<RecentSavedNoteEntry[]> {
    const lookup = await QuickLogPlainNoteHistoryLookup.lookupRecentSamePlant({
      plantId: input.plantId,
      now: input.now,
    });
    // A successfully loaded diary page is authoritative for this mount.
    // The session cache covers reload while Recent Activity is still
    // delayed or failed, when diaryRows has not become an array yet.
    // Incomplete test doubles that cannot query diary_entries stay on the
    // previous fail-open path so an unrelated save is not blocked.
    const historyUnavailable = !Array.isArray(input.diaryRows);
    const useCache = historyUnavailable && lookup.queryable;
    return QuickLogPlainNoteRepeatGuard.recentEntriesFromKnown({
      plantId: input.plantId,
      diaryRows: input.diaryRows,
      lookupRows: lookup.rows,
      lookupQueryable: lookup.queryable,
      useCache,
      now: input.now,
    });
  }

  /**
   * Same candidate set as `recentEntries`, using lookup rows already fetched.
   * Quick Log V2 must decide a repeat before the first await so a same-tick
   * second save still sees the in-flight lock and the first RPC call.
   */
  static recentEntriesFromKnown(input: {
    plantId: unknown;
    diaryRows: unknown;
    lookupRows: unknown;
    lookupQueryable: boolean;
    useCache?: boolean;
    now: Date;
  }): RecentSavedNoteEntry[] {
    const historyUnavailable = !Array.isArray(input.diaryRows);
    const useCache = input.useCache ?? (historyUnavailable && input.lookupQueryable);
    return [
      ...(useCache ? QuickLogPlainNoteSessionCache.candidates(input.plantId, input.now) : []),
      ...QuickLogNoteRepeatSaveRules.candidatesFromDiaryRows(input.lookupRows),
      ...QuickLogNoteRepeatSaveRules.candidatesFromDiaryRows(input.diaryRows),
    ];
  }
}
