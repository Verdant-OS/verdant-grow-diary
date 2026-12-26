/**
 * Read-only hook: latest diary entries for a single plant.
 *
 * Uses the same `diary_entries` table that QuickLog already writes to.
 * No writes. No new logging table. No alerts. No action_queue.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";
import { AI_DOCTOR_READINESS_CLOCK_SKEW_MS } from "@/lib/aiDoctorReadinessEffectiveSensorRules";
import { AI_DOCTOR_RECENT_WINDOW_MS } from "@/lib/aiDoctorContextRules";
import {
  fetchReadinessPhotoParents,
  readinessDiaryWindowSinceIso,
  usePlantReadinessDiaryWindow,
} from "@/hooks/usePlantReadinessDiaryWindow";
import { quickLogCompanionPhotoEvidence } from "@/lib/aiDoctorReadinessEffectiveSensorRules";
import {
  applyLinkedEventTypes,
  buildLinkedSpineTypeMap,
  collectLinkedEventIdsNeedingType,
} from "@/lib/diaryLinkedEventTypeRules";

export const PLANT_RECENT_ACTIVITY_LIMIT = 10;

export async function fetchPlantRecentActivityRows(plantId: string) {
  const { data, error } = await selectWithRetractionCompat((withRetractionFilter) => {
    let query = supabase.from("diary_entries").select("*").eq("plant_id", plantId);
    if (withRetractionFilter) query = query.is("retracted_at", null);
    // created_at, then id, break entry_at ties before the limit: companion
    // rows can share entry_at, and the limit must keep the true newest ones.
    return query
      .order("entry_at", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PLANT_RECENT_ACTIVITY_LIMIT);
  });

  if (error) throw error;
  if (!Array.isArray(data)) {
    throw new Error("Plant recent activity is unavailable.");
  }
  return withLinkedEventTypes(data);
}

/**
 * Quick Log manual-save mirrors carry no type, only `linked_grow_event_id`
 * (a Quick Log watering read as "NOTE"). Recover the type from the linked
 * grow_events rows. A failed lookup keeps the rows exactly as read.
 */
export async function withLinkedEventTypes<T>(rows: T[]): Promise<T[]> {
  if (!Array.isArray(rows)) return rows;
  const ids = collectLinkedEventIdsNeedingType(rows);
  if (ids.length === 0) return rows;
  try {
    const { data, error } = await supabase
      .from("grow_events")
      .select("id,event_type,feeding_events(line_id,nutrient_brand)")
      .in("id", ids);
    if (error || !Array.isArray(data)) return rows;
    return applyLinkedEventTypes(rows, buildLinkedSpineTypeMap(data));
  } catch {
    return rows;
  }
}

export function usePlantRecentActivity(
  plantId: string | null | undefined,
  options?: { photoWindow?: boolean },
) {
  const sinceIso = readinessDiaryWindowSinceIso(
    Date.now(),
    AI_DOCTOR_RECENT_WINDOW_MS,
    AI_DOCTOR_READINESS_CLOCK_SKEW_MS,
  );
  const wantsPhotoWindow = options?.photoWindow === true;
  const photoWindow = usePlantReadinessDiaryWindow(
    wantsPhotoWindow ? plantId : null,
    wantsPhotoWindow ? sinceIso : null,
  );
  const parentIds = wantsPhotoWindow
    ? quickLogCompanionPhotoEvidence(photoWindow.data)
        .map((photo) => photo.linkedGrowEventId)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
        .sort()
    : [];
  const photoParents = useQuery({
    queryKey: ["plant_readiness_photo_parents", plantId ?? null, parentIds.join(",")],
    enabled: wantsPhotoWindow && parentIds.length > 0,
    placeholderData: keepPreviousData,
    queryFn: () => fetchReadinessPhotoParents(parentIds),
  });
  const recent = useQuery({
    queryKey: ["plant_recent_activity", plantId ?? null],
    enabled: !!plantId,
    queryFn: () => fetchPlantRecentActivityRows(plantId as string),
  });
  const photoEvidenceKnown =
    !wantsPhotoWindow ||
    (!photoWindow.isError &&
      (photoWindow.isSuccess || photoWindow.data != null) &&
      (parentIds.length === 0 ||
        (!photoParents.isError && (photoParents.isSuccess || photoParents.data != null))));
  return {
    data: recent.data,
    error: recent.error,
    isLoading: recent.isLoading,
    isPending: recent.isPending,
    isError: recent.isError,
    isFetching: recent.isFetching,
    isSuccess: recent.isSuccess,
    fetchStatus: recent.fetchStatus,
    status: recent.status,
    refetch: recent.refetch,
    photoRows: wantsPhotoWindow ? (photoWindow.data ?? null) : undefined,
    photoParents: wantsPhotoWindow ? (photoParents.data ?? []) : undefined,
    photoEvidenceKnown,
  };
}
