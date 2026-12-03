import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { resolveTimelineInViewPlantsStage } from "@/lib/timelineHeaderStageRules";

/**
 * A complete list read's rows. Null for an error, a malformed result, or a
 * read the server may have capped (no exact count, or fewer rows than the
 * count): "every plant agrees" is only knowable from every row.
 */
function completeRows(result: unknown): Array<Record<string, unknown>> | null {
  if (!result || typeof result !== "object") return null;
  const { data, error, count } = result as { data?: unknown; error?: unknown; count?: unknown };
  if (error || !Array.isArray(data)) return null;
  if (typeof count !== "number" || data.length < count) return null;
  return data.filter((row): row is Record<string, unknown> => !!row && typeof row === "object");
}

/**
 * Read-only: the stage every active plant in the Timeline's view shares, for
 * the header when no plant is picked (#3155). The view is the picked tent,
 * else the active grow.
 *
 * - Owner-scoped (`user_id`), like `useTimelineHeaderStageFacts`.
 * - Reads nothing while a plant is picked (the picked plant wins) or before
 *   grow ownership is proven.
 * - Needs both the plant list and the tent list (legacy null-grow plants are
 *   placed by their tent's grow), each complete by its exact count. A failed,
 *   malformed or capped read returns null, so the header keeps the tent or
 *   grow stage.
 * - Leaving a scope drops its result, so a previous scope's stage never shows
 *   while a fresh read is pending.
 */
export function useTimelineInViewPlantsStage(
  userId: string | null,
  growId: string | null,
  plantId: string | null,
  tentId: string | null,
): { stage: string } | null {
  const scopeKey = userId && growId && !plantId ? `${userId}|${growId}|${tentId ?? ""}` : null;
  const [loaded, setLoaded] = useState<{ key: string; stage: string | null } | null>(null);

  useEffect(() => {
    if (!scopeKey || !userId || !growId) return;
    let cancelled = false;
    (async () => {
      let stage: string | null = null;
      try {
        const [plantsResult, tentsResult] = await Promise.all([
          supabase
            .from("plants")
            .select("stage,grow_id,tent_id,is_archived", { count: "exact" })
            .eq("user_id", userId)
            .eq("is_archived", false),
          supabase.from("tents").select("id,grow_id", { count: "exact" }).eq("user_id", userId),
        ]);
        const plants = completeRows(plantsResult);
        const tents = completeRows(tentsResult);
        if (plants && tents) {
          const tentGrowIds = new Map<string, unknown>();
          for (const tent of tents) {
            if (typeof tent.id === "string") tentGrowIds.set(tent.id, tent.grow_id ?? null);
          }
          stage = resolveTimelineInViewPlantsStage(plants, tentGrowIds, growId, tentId);
        }
      } catch {
        // Unavailable reads leave the header on the tent or grow.
      }
      if (!cancelled) setLoaded({ key: scopeKey, stage });
    })();
    return () => {
      cancelled = true;
      setLoaded(null);
    };
  }, [scopeKey, userId, growId, tentId]);

  if (!scopeKey || !loaded || loaded.key !== scopeKey || !loaded.stage) return null;
  return { stage: loaded.stage };
}
