import { useQuery } from "@tanstack/react-query";
import {
  buildQuickLogCorrectionPlantOptionsQueryKey,
  hasQuickLogCorrectionEntryRef,
  type QuickLogCorrectionEntryRef,
  type QuickLogCorrectionPlantOption,
} from "@/lib/quickLogCorrectionPlantOptionRules";
import { fetchQuickLogCorrectionPlantOptions } from "@/lib/quickLogCorrectionPlantOptionService";

/**
 * Plants the "Correct this Quick Log entry" dialog may offer: active plants in
 * the grow saved on the entry's own row. The key carries the entry's own ids,
 * so one entry's list is never shown for another entry. With no entry id
 * nothing is read and there are no options.
 */
export function useQuickLogCorrectionPlantOptions(
  enabled: boolean,
  ownerId: string | null,
  entry: QuickLogCorrectionEntryRef,
) {
  const growEventId = entry.growEventId ?? null;
  const diaryEntryId = entry.diaryEntryId ?? null;
  return useQuery({
    queryKey: buildQuickLogCorrectionPlantOptionsQueryKey(ownerId, { growEventId, diaryEntryId }),
    enabled: enabled && !!ownerId && hasQuickLogCorrectionEntryRef({ growEventId, diaryEntryId }),
    staleTime: 60_000,
    queryFn: (): Promise<QuickLogCorrectionPlantOption[]> =>
      fetchQuickLogCorrectionPlantOptions({ growEventId, diaryEntryId }),
  });
}
