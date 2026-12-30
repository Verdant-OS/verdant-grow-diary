import { useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { PLANTS_QUERY_KEY } from "@/hooks/use-plants";
import { TENTS_QUERY_KEY } from "@/hooks/use-tents";
import {
  readTimelineActivePlants,
  readTimelineTentStage,
  type TimelineActivePlant,
} from "@/lib/timelineQuickFilterRules";

/**
 * The owner's active plants, read from the shared plant list that Quick Log
 * already loads on every signed-in page. This only observes that cache entry:
 * it never starts a read. Null while that list is unavailable, or outside a
 * query provider.
 */
export function useTimelineActivePlants(userId: string | null): TimelineActivePlant[] | null {
  const queryClient = useContext(QueryClientContext);
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!queryClient) return () => {};
      return queryClient.getQueryCache().subscribe(({ query }) => {
        if (query.queryKey.length === 1 && query.queryKey[0] === PLANTS_QUERY_KEY[0]) onChange();
      });
    },
    [queryClient],
  );
  const getSnapshot = useCallback(
    (): unknown => queryClient?.getQueryData(PLANTS_QUERY_KEY),
    [queryClient],
  );
  const rows = useSyncExternalStore(subscribe, getSnapshot, () => undefined);
  return useMemo(() => readTimelineActivePlants(rows, userId), [rows, userId]);
}

/**
 * The picked plant's tent stage, read from the shared tents list. Observation
 * only: this never starts a read. Null when that list is unavailable.
 */
export function useTimelineCachedTentStage(
  tentId: string | null,
  growId: string | null,
): { stage: string | null } | null {
  const queryClient = useContext(QueryClientContext);
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!queryClient) return () => {};
      return queryClient.getQueryCache().subscribe(({ query }) => {
        if (query.queryKey.length === 1 && query.queryKey[0] === TENTS_QUERY_KEY[0]) onChange();
      });
    },
    [queryClient],
  );
  const getSnapshot = useCallback(
    (): unknown => queryClient?.getQueryData(TENTS_QUERY_KEY),
    [queryClient],
  );
  const rows = useSyncExternalStore(subscribe, getSnapshot, () => undefined);
  return useMemo(() => readTimelineTentStage(rows, tentId, growId), [rows, tentId, growId]);
}
