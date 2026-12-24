/**
 * Bounded same-plant diary lookup by save time. Recent Activity pages by
 * `entry_at`, so a backdated note saved inside the repeat window can sit
 * past the first page. This lookup filters `created_at` instead.
 */

import { supabase } from "@/integrations/supabase/client";
import { QUICK_LOG_NOTE_REPEAT_WINDOW_MINUTES } from "@/lib/quickLogNoteSaveRules";

type QueryLike = {
  select?: (columns: string) => QueryLike;
  eq?: (column: string, value: unknown) => QueryLike;
  gte?: (column: string, value: unknown) => QueryLike;
  is?: (column: string, value: unknown) => QueryLike;
  order?: (column: string, options?: { ascending?: boolean }) => QueryLike | Promise<unknown>;
  limit?: (count: number) => QueryLike | Promise<unknown>;
};

function asQuery(value: unknown): QueryLike | null {
  if (!value || typeof value !== "object") return null;
  return value as QueryLike;
}

async function settle(value: unknown): Promise<{ data: unknown; error: unknown }> {
  const resolved = await Promise.resolve(value);
  if (!resolved || typeof resolved !== "object") return { data: [], error: null };
  const record = resolved as { data?: unknown; error?: unknown };
  return { data: record.data ?? [], error: record.error ?? null };
}

export type QuickLogPlainNoteLookupResult = {
  queryable: boolean;
  rows: unknown[];
};

export class QuickLogPlainNoteHistoryLookup {
  static readonly PAGE_LIMIT = 40;

  static async fetchRecentSamePlant(input: {
    plantId: unknown;
    now: Date;
    windowMinutes?: number;
  }): Promise<unknown[]> {
    return (await QuickLogPlainNoteHistoryLookup.lookupRecentSamePlant(input)).rows;
  }

  static async lookupRecentSamePlant(input: {
    plantId: unknown;
    now: Date;
    windowMinutes?: number;
  }): Promise<QuickLogPlainNoteLookupResult> {
    if (typeof input.plantId !== "string" || input.plantId.length === 0) {
      return { queryable: false, rows: [] };
    }
    if (!(input.now instanceof Date) || !Number.isFinite(input.now.getTime())) {
      return { queryable: false, rows: [] };
    }
    const windowMinutes = input.windowMinutes ?? QUICK_LOG_NOTE_REPEAT_WINDOW_MINUTES;
    if (!Number.isFinite(windowMinutes) || windowMinutes < 0) {
      return { queryable: false, rows: [] };
    }
    const sinceIso = new Date(input.now.getTime() - windowMinutes * 60_000).toISOString();

    try {
      const table = asQuery(supabase.from("diary_entries"));
      if (!table || typeof table.select !== "function") return { queryable: false, rows: [] };
      let query = asQuery(table.select("*"));
      if (!query) return { queryable: false, rows: [] };
      if (typeof query.eq === "function")
        query = asQuery(query.eq("plant_id", input.plantId)) ?? query;
      if (typeof query.gte === "function") {
        query = asQuery(query.gte("created_at", sinceIso)) ?? query;
      }
      if (typeof query.is === "function") {
        query = asQuery(query.is("retracted_at", null)) ?? query;
      }
      const ordered =
        typeof query.order === "function" ? query.order("created_at", { ascending: false }) : query;
      const limited =
        ordered && typeof ordered === "object" && typeof (ordered as QueryLike).limit === "function"
          ? (ordered as QueryLike).limit!(QuickLogPlainNoteHistoryLookup.PAGE_LIMIT)
          : ordered;
      const result = await settle(limited);
      if (result.error) return { queryable: true, rows: [] };
      return { queryable: true, rows: Array.isArray(result.data) ? result.data : [] };
    } catch {
      return { queryable: true, rows: [] };
    }
  }
}
