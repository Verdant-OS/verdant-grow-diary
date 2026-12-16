import { useEffect, useState } from "react";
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
}

/** Numbers the openings of every Correct dialog on the page; never reused. */
let openingSequence = 0;

/**
 * Plants the "Correct this Quick Log entry" dialog may offer: active plants in
 * the grow saved on the entry's own row. With no entry id nothing is read and
 * there are no options.
 *
 * Every opening of the dialog is its own read. Each opening gets a number no
 * earlier opening used, and that number is part of the cache key, so nothing an
 * earlier opening read, cached or still has in flight can fill this one: a
 * plant can move to another grow between two openings, and no plant-move path
 * refreshes this list (review findings on PR #3258). Until this opening's own
 * read has succeeded, and whenever that list is being read again, no plants
 * are offered. Offline, the read waits and nothing is offered meanwhile.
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
  const [opening, setOpening] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    openingSequence += 1;
    setOpening(openingSequence);
    return () => setOpening(null);
  }, [active, ownerId, growEventId, diaryEntryId]);
  const reading = active && opening !== null;
  const query = useQuery({
    queryKey: buildQuickLogCorrectionPlantOptionsQueryKey(
      ownerId,
      { growEventId, diaryEntryId },
      opening,
    ),
    enabled: reading,
    // A finished opening's list is dropped; no later opening could use it.
    gcTime: 0,
    // One read per opening: the list a grower is choosing from does not
    // change under them while the dialog stays open.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: (): Promise<QuickLogCorrectionPlantOption[]> =>
      fetchQuickLogCorrectionPlantOptions({ growEventId, diaryEntryId }),
  });
  const fresh = reading && query.isSuccess && query.fetchStatus === "idle";
  return { data: fresh ? query.data : undefined };
}
