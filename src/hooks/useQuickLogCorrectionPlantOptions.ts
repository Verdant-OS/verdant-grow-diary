import { useQuery } from "@tanstack/react-query";
import {
  buildQuickLogCorrectionPlantOptionsQueryKey,
  hasQuickLogCorrectionEntryScope,
  type QuickLogCorrectionEntryScope,
  type QuickLogCorrectionPlantOption,
} from "@/lib/quickLogCorrectionPlantOptionRules";
import { fetchQuickLogCorrectionPlantOptions } from "@/lib/quickLogCorrectionPlantOptionService";

/**
 * Plants the "Correct this Quick Log entry" dialog may offer: active plants in
 * the entry's own grow. The key carries the entry's scope, so one entry's list
 * is never shown for an entry in another grow. An entry with no grow, tent or
 * plant is not read at all and gets no options.
 */
export function useQuickLogCorrectionPlantOptions(
  enabled: boolean,
  ownerId: string | null,
  scope: QuickLogCorrectionEntryScope,
) {
  return useQuery({
    queryKey: buildQuickLogCorrectionPlantOptionsQueryKey(ownerId, scope),
    enabled: enabled && !!ownerId && hasQuickLogCorrectionEntryScope(scope),
    staleTime: 60_000,
    queryFn: (): Promise<QuickLogCorrectionPlantOption[]> =>
      fetchQuickLogCorrectionPlantOptions(scope),
  });
}
