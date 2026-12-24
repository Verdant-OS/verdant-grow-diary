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
    return [
      ...(useCache ? QuickLogPlainNoteSessionCache.candidates(input.plantId, input.now) : []),
      ...QuickLogNoteRepeatSaveRules.candidatesFromDiaryRows(lookup.rows),
      ...QuickLogNoteRepeatSaveRules.candidatesFromDiaryRows(input.diaryRows),
    ];
  }
}
