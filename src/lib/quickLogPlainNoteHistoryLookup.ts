/**
 * Bounded same-plant diary lookup by save time. Recent Activity pages by
 * `entry_at`, so a backdated note saved inside the repeat window can sit
 * past the first page. This lookup filters `created_at` instead.
 */

import { supabase } from "@/integrations/supabase/client";
import { QUICK_LOG_NOTE_REPEAT_WINDOW_MINUTES } from "@/lib/quickLogNoteSaveRules";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";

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
  failed: boolean;
  rows: unknown[];
};

export class QuickLogPlainNoteHistoryLookup {
  static readonly PAGE_LIMIT = 40;
  private static readonly inflight = new Map<string, Promise<QuickLogPlainNoteLookupResult>>();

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
      return { queryable: false, failed: false, rows: [] };
    }
    if (!(input.now instanceof Date) || !Number.isFinite(input.now.getTime())) {
      return { queryable: false, failed: false, rows: [] };
    }
    const windowMinutes = input.windowMinutes ?? QUICK_LOG_NOTE_REPEAT_WINDOW_MINUTES;
    if (!Number.isFinite(windowMinutes) || windowMinutes < 0) {
      return { queryable: false, failed: false, rows: [] };
    }
    const sinceIso = new Date(input.now.getTime() - windowMinutes * 60_000).toISOString();
    const inflightKey = input.plantId;
    const existing = QuickLogPlainNoteHistoryLookup.inflight.get(inflightKey);
    if (existing) return existing;
    const pending = QuickLogPlainNoteHistoryLookup.runLookup({
      plantId: input.plantId,
      sinceIso,
    }).finally(() => {
      if (QuickLogPlainNoteHistoryLookup.inflight.get(inflightKey) === pending) {
        QuickLogPlainNoteHistoryLookup.inflight.delete(inflightKey);
      }
    });
    QuickLogPlainNoteHistoryLookup.inflight.set(inflightKey, pending);
    return pending;
  }

  private static async runLookup(input: {
    plantId: string;
    sinceIso: string;
  }): Promise<QuickLogPlainNoteLookupResult> {
    try {
      const table = asQuery(supabase.from("diary_entries"));
      if (!table || typeof table.select !== "function") {
        return { queryable: false, failed: false, rows: [] };
      }
      const result = await selectWithRetractionCompat(async (withRetractionFilter) => {
        let query = asQuery(table.select!("*"));
        if (!query) return { data: [], error: null };
        if (typeof query.eq === "function") {
          query = asQuery(query.eq("plant_id", input.plantId)) ?? query;
        }
        if (typeof query.gte === "function") {
          query = asQuery(query.gte("created_at", input.sinceIso)) ?? query;
        }
        if (typeof query.is === "function")
          query = asQuery(withRetractionFilter ? query.is("retracted_at", null) : query) ?? query;
        const ordered =
          typeof query.order === "function"
            ? query.order("created_at", { ascending: false })
            : query;
        const limited =
          ordered &&
          typeof ordered === "object" &&
          typeof (ordered as QueryLike).limit === "function"
            ? (ordered as QueryLike).limit!(QuickLogPlainNoteHistoryLookup.PAGE_LIMIT)
            : ordered;
        const settled = await settle(limited);
        return {
          data: settled.data,
          error: (settled.error ?? null) as {
            code?: string | null;
            message?: string | null;
          } | null,
        };
      });
      if (result.error) return { queryable: true, failed: true, rows: [] };
      return {
        queryable: true,
        failed: false,
        rows: Array.isArray(result.data) ? result.data : [],
      };
    } catch {
      return { queryable: true, failed: true, rows: [] };
    }
  }
}
