import { useQuery } from "@tanstack/react-query";
import {
  buildQuickLogCorrectionPlantOptionsQueryKey,
  hasQuickLogCorrectionEntryRef,
  type QuickLogCorrectionEntryRef,
  type QuickLogCorrectionPlantOption,
} from "@/lib/quickLogCorrectionPlantOptionRules";
import { fetchQuickLogCorrectionPlantOptions } from "@/lib/quickLogCorrectionPlantOptionService";

export interface QuickLogCorrectionPlantOptionsResult {
  /** The plants to offer. Undefined until a read made for this opening has succeeded. */
  data: QuickLogCorrectionPlantOption[] | undefined;
  isFetching: boolean;
}

/**
 * Plants the "Correct this Quick Log entry" dialog may offer: active plants in
 * the grow saved on the entry's own row. The key carries the entry's own ids,
 * so one entry's list is never shown for another entry. With no entry id
 * nothing is read and there are no options.
 *
 * The list is read again every time the dialog opens, and a list from an
 * earlier opening is never offered while that read is under way: a plant can
 * move to another grow between two openings, and no plant-move path refreshes
 * this list (review finding on PR #3258).
 */
export function useQuickLogCorrectionPlantOptions(
  enabled: boolean,
  ownerId: string | null,
  entry: QuickLogCorrectionEntryRef,
): QuickLogCorrectionPlantOptionsResult {
  const growEventId = entry.growEventId ?? null;
  const diaryEntryId = entry.diaryEntryId ?? null;
  const active =
    enabled && !!ownerId && hasQuickLogCorrectionEntryRef({ growEventId, diaryEntryId });
  const query = useQuery({
    queryKey: buildQuickLogCorrectionPlantOptionsQueryKey(ownerId, { growEventId, diaryEntryId }),
    enabled: active,
    // Always stale: every opening reads the entry's grow and its plants again.
    staleTime: 0,
    // One read per opening: the list a grower is choosing from does not
    // change under them while the dialog stays open.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: (): Promise<QuickLogCorrectionPlantOption[]> =>
      fetchQuickLogCorrectionPlantOptions({ growEventId, diaryEntryId }),
  });
  const fresh = active && query.isSuccess && !query.isFetching;
  return { data: fresh ? query.data : undefined, isFetching: query.isFetching };
}
