/**
 * Read path for the Plant picker in the "Correct this Quick Log entry" dialog.
 *
 * Reads only. RLS limits every read to the signed-in owner; no user id is sent
 * from the client. The grow filter is applied at the query AND again by the
 * pure rule, so a wider read can never widen the list.
 *
 * Any read error, or an entry whose grow cannot be found, returns no options:
 * the dialog then offers "Keep current plant" only.
 */
import { supabase } from "@/integrations/supabase/client";
import { getEffectivePlantGrowId } from "@/lib/plantGrowContextRules";
import {
  normalizeQuickLogCorrectionEntryScope,
  resolveQuickLogCorrectionEntryGrowId,
  selectQuickLogCorrectionPlantOptions,
  type QuickLogCorrectionEntryScope,
  type QuickLogCorrectionPlantOption,
} from "@/lib/quickLogCorrectionPlantOptionRules";

/** One grow never holds this many active plants; the cap bounds the read. */
export const QUICKLOG_CORRECTION_PLANT_OPTIONS_LIMIT = 200;

type GrowLookup = { ok: true; growId: string | null } | { ok: false };

async function readTentGrowId(tentId: string): Promise<GrowLookup> {
  const { data, error } = await supabase
    .from("tents")
    .select("id, grow_id")
    .eq("id", tentId)
    .limit(1);
  if (error) return { ok: false };
  return { ok: true, growId: data?.[0]?.grow_id ?? null };
}

async function readPlantGrowId(plantId: string): Promise<GrowLookup> {
  const { data, error } = await supabase
    .from("plants")
    .select("id, grow_id, tent_id")
    .eq("id", plantId)
    .limit(1);
  if (error) return { ok: false };
  const plant = data?.[0];
  if (!plant) return { ok: true, growId: null };
  if (plant.grow_id || !plant.tent_id) return { ok: true, growId: plant.grow_id ?? null };
  // Older plants can sit in a tent with no grow of their own: use the tent's grow.
  const tent = await readTentGrowId(plant.tent_id);
  if (!tent.ok) return { ok: false };
  return {
    ok: true,
    growId: getEffectivePlantGrowId(plant, [{ id: plant.tent_id, grow_id: tent.growId }]),
  };
}

export async function fetchQuickLogCorrectionPlantOptions(
  scope: QuickLogCorrectionEntryScope | null | undefined,
): Promise<QuickLogCorrectionPlantOption[]> {
  const entry = normalizeQuickLogCorrectionEntryScope(scope);
  let entryTentGrowId: string | null = null;
  let currentPlantGrowId: string | null = null;

  if (entry.growId === null && entry.tentId !== null) {
    const tent = await readTentGrowId(entry.tentId);
    if (!tent.ok) return [];
    entryTentGrowId = tent.growId;
  }
  if (entry.growId === null && entryTentGrowId === null && entry.currentPlantId !== null) {
    const plant = await readPlantGrowId(entry.currentPlantId);
    if (!plant.ok) return [];
    currentPlantGrowId = plant.growId;
  }

  const growId = resolveQuickLogCorrectionEntryGrowId({
    entryGrowId: entry.growId,
    entryTentGrowId,
    currentPlantGrowId,
  });
  if (growId === null) return [];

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
