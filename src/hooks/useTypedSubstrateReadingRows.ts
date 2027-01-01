/**
 * useTypedSubstrateReadingRows — one grow's Quick Log diary rows that hold a
 * typed sensor snapshot, newest first, with the plant and tent they were
 * logged on.
 *
 * SELECT only. RLS owns access. The query key starts with "diary_entries" so a
 * successful Quick Log save (`applyQuickLogV2Refresh`) refetches it without a
 * reload.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/store/auth";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";
import type { TypedReadingDiaryRow } from "@/lib/plantTypedReadingAlertRules";

const SELECT = "id, tent_id, plant_id, entry_at, details";
const ROW_LIMIT = 200;

export function buildTypedSubstrateReadingRowsQueryKey(
  growId: string | null | undefined,
  userId: string | null | undefined,
) {
  return ["diary_entries", "typed_substrate_readings", growId ?? "none", userId ?? "anon"] as const;
}

export function useTypedSubstrateReadingRows(growId: string | null | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: buildTypedSubstrateReadingRowsQueryKey(growId, user?.id),
    enabled: Boolean(user) && Boolean(growId),
    retry: false,
    queryFn: async (): Promise<TypedReadingDiaryRow[]> => {
      const { data, error } = await selectWithRetractionCompat((withRetractionFilter) => {
        let query = supabase
          .from("diary_entries")
          .select(SELECT)
          .eq("grow_id", growId as string)
          .not("details->manual_sensor_snapshot" as never, "is", null);
        if (withRetractionFilter) query = query.is("retracted_at", null);
        return query.order("entry_at", { ascending: false }).limit(ROW_LIMIT);
      });
      if (error) throw error;
      if (!Array.isArray(data)) throw new Error("Typed readings unavailable");
      return data as TypedReadingDiaryRow[];
    },
  });
}
