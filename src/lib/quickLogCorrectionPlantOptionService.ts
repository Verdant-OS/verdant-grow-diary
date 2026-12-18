/**
 * Read path for the Plant picker in the "Correct this Quick Log entry" dialog.
 *
 * Reads only. RLS limits every read to the signed-in owner; no user id is sent
 * from the client. The entry's grow comes from the entry's own saved row, never
 * from the screen that opened the dialog. The grow filter is applied at the
 * query AND again by the pure rule, so a wider read can never widen the list.
 *
 * Any read error, or an entry whose own row or grow cannot be read, returns no
 * options: the dialog then offers "Keep current plant" only.
 */
import { supabase } from "@/integrations/supabase/client";
import {
  listQuickLogCorrectionEntryLookups,
  resolveQuickLogCorrectionEntryGrowId,
  selectQuickLogCorrectionPlantOptions,
  type QuickLogCorrectionEntryLookup,
  type QuickLogCorrectionEntryRef,
  type QuickLogCorrectionEntryRow,
  type QuickLogCorrectionPlantOption,
} from "@/lib/quickLogCorrectionPlantOptionRules";

/** One grow never holds this many active plants; the cap bounds the read. */
export const QUICKLOG_CORRECTION_PLANT_OPTIONS_LIMIT = 200;

type EntryRowRead = { ok: true; row: QuickLogCorrectionEntryRow | null } | { ok: false };

async function readEntryRow(lookup: QuickLogCorrectionEntryLookup): Promise<EntryRowRead> {
  const { data, error } =
    lookup.table === "grow_events"
      ? await supabase.from("grow_events").select("id, grow_id").eq("id", lookup.id).limit(1)
      : await supabase.from("diary_entries").select("id, grow_id").eq("id", lookup.id).limit(1);
  if (error) return { ok: false };
  return { ok: true, row: data?.[0] ?? null };
}

/** The grow saved on the entry's own row. A failed read is not "no grow". */
async function readEntryGrowId(
  ref: QuickLogCorrectionEntryRef | null | undefined,
): Promise<{ ok: true; growId: string | null } | { ok: false }> {
  for (const lookup of listQuickLogCorrectionEntryLookups(ref)) {
    const read = await readEntryRow(lookup);
    if (!read.ok) return { ok: false };
    // The first row that exists is the entry: its grow decides, even when empty.
    if (read.row) return { ok: true, growId: resolveQuickLogCorrectionEntryGrowId(read.row) };
  }
  return { ok: true, growId: null };
}

export async function fetchQuickLogCorrectionPlantOptions(
  ref: QuickLogCorrectionEntryRef | null | undefined,
): Promise<QuickLogCorrectionPlantOption[]> {
  const entry = await readEntryGrowId(ref);
  if (!entry.ok || entry.growId === null) return [];
  const growId = entry.growId;

  const { data, error } = await supabase
    .from("plants")
    .select("id, name, grow_id, tent_id, is_archived")
    .eq("grow_id", growId)
    .eq("is_archived", false)
    .order("name", { ascending: true })
    .limit(QUICKLOG_CORRECTION_PLANT_OPTIONS_LIMIT);
  if (error) return [];
  return selectQuickLogCorrectionPlantOptions(data, growId);
}
