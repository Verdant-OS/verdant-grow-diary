/**
 * Diary rows for the AI Plant Check photo window.
 * The recap hook stays capped at ten. This query is the seven-day window
 * plus the clock skew, with the same page size as timeline memory.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";

export const READINESS_DIARY_WINDOW_LIMIT = 100;

/** Floor the window start so a re-render does not start a new diary read. */
export function readinessDiaryWindowSinceIso(
  nowMs: number,
  windowMs: number,
  skewMs: number,
): string {
  const sinceMs = nowMs - windowMs - skewMs;
  const floored = Math.floor(sinceMs / 60_000) * 60_000;
  return new Date(floored).toISOString();
}

export async function fetchPlantReadinessDiaryWindow(plantId: string, sinceIso: string) {
  const { data, error } = await selectWithRetractionCompat((withRetractionFilter) => {
    let query = supabase
      .from("diary_entries")
      .select("*")
      .eq("plant_id", plantId)
      .gte("entry_at", sinceIso);
    if (withRetractionFilter) query = query.is("retracted_at", null);
    return query
      .order("entry_at", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(READINESS_DIARY_WINDOW_LIMIT);
  });

  if (error) throw error;
  if (!Array.isArray(data)) {
    throw new Error("Plant readiness diary window is unavailable.");
  }
  return data;
}

export function usePlantReadinessDiaryWindow(
  plantId: string | null | undefined,
  sinceIso: string | null,
) {
  return useQuery({
    queryKey: ["plant_readiness_diary_window", plantId ?? null, sinceIso],
    enabled: !!plantId && !!sinceIso,
    placeholderData: keepPreviousData,
    queryFn: () => fetchPlantReadinessDiaryWindow(plantId as string, sinceIso as string),
  });
}

/** Parent grow events for companion photos in the diary window. */
export async function fetchReadinessPhotoParents(ids: readonly string[]) {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("grow_events")
    .select("id,plant_id,is_deleted")
    .in("id", [...ids]);
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}
