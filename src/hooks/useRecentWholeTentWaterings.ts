/**
 * Read-only recent whole-tent waterings for Repeat last watering.
 * Plant-scoped rows stay on useRecentWateringsForVolumeDefaults.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  mapGrowEventsToRecentRawEntries,
  type GrowEventRowForRecent,
} from "@/lib/growEventToDiaryRawEntry";
import { ROOT_ZONE_GROW_EVENT_SELECT } from "@/lib/rootZoneObservationRules";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";
import { RECENT_WATERINGS_VOLUME_DEFAULTS_LIMIT } from "@/hooks/useRecentWateringsForVolumeDefaults";

export function useRecentWholeTentWaterings(tentId: string | null) {
  return useQuery({
    queryKey: ["quicklog_v2_whole_tent_waterings", tentId],
    enabled: Boolean(tentId),
    staleTime: 30_000,
    queryFn: async () => {
      if (!tentId) return [];
      const { data, error } = await supabase
        .from("grow_events")
        .select(ROOT_ZONE_GROW_EVENT_SELECT)
        .eq("event_type", "watering")
        .eq("is_deleted", false)
        .eq("tent_id", tentId)
        .is("plant_id", null)
        .order("occurred_at", { ascending: false })
        .limit(RECENT_WATERINGS_VOLUME_DEFAULTS_LIMIT);
      if (error) throw error;
      const typedRows = mapGrowEventsToRecentRawEntries(
        (data ?? []) as unknown as GrowEventRowForRecent[],
      );
      if (typedRows.length > 0) return typedRows;

      const { data: legacyData, error: legacyError } = await selectWithRetractionCompat(
        (withRetractionFilter) => {
          let legacy = supabase
            .from("diary_entries")
            .select("id,grow_id,plant_id,tent_id,entry_at,note,details")
            .eq("tent_id", tentId)
            .is("plant_id", null);
          if (withRetractionFilter) legacy = legacy.is("retracted_at", null);
          return legacy
            .order("entry_at", { ascending: false })
            .limit(RECENT_WATERINGS_VOLUME_DEFAULTS_LIMIT);
        },
      );
      if (legacyError) throw legacyError;
      return (legacyData ?? []) as unknown[];
    },
  });
}
