import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getBlueprintAccess } from "@/lib/blueprintAccess.functions";

/**
 * Server verdict for the Blueprint overlay. Runs only when `enabled` (the
 * client already believes the viewer may be entitled). Anything other than
 * a confirmed `allowed: true` from the server keeps Blueprint locked.
 *
 * `failed` is present (and true) only when the check could not finish: the
 * server call errored, or the server answered `lookup_failed`. That is not a
 * "no plan" verdict, so callers must not upsell on it. It never unlocks.
 */
export interface BlueprintServerAccess {
  allowed: boolean;
  pending: boolean;
  failed?: true;
  retry?: () => void;
}

export function useBlueprintServerAccess(enabled: boolean, planKey: string): BlueprintServerAccess {
  const fetchBlueprintAccess = useServerFn(getBlueprintAccess);
  const query = useQuery({
    queryKey: ["blueprint-access", planKey],
    queryFn: () => fetchBlueprintAccess(),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
  // A failed recheck keeps the last data in the cache, so require a successful
  // query state too: an expired token or outage after an earlier allow locks.
  const allowed = enabled && query.isSuccess && query.data?.allowed === true;
  const failed =
    enabled &&
    !allowed &&
    (query.isError || (query.isSuccess && query.data?.reason === "lookup_failed"));
  if (failed) {
    return {
      allowed: false,
      pending: false,
      failed: true,
      retry: () => {
        void query.refetch();
      },
    };
  }
  return {
    allowed,
    pending: enabled && query.isPending,
  };
}
