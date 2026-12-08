import { useEffect } from "react";
import { useAuth } from "@/store/auth";
import { TimelineOpenedGrow, type TimelineOpenedGrowReason } from "@/lib/timelineOpenedGrow";

/**
 * Records the grow the grower is viewing, or the grow a confirmed log named,
 * so a later bare /timeline opens on that grow.
 */
export default function TimelineGrowVisitRecorder({
  growId,
  reason,
  plantId,
}: {
  growId: string | null | undefined;
  reason: TimelineOpenedGrowReason;
  /** Another plant in the same grow must record a newer route mark. */
  plantId?: string | null;
}) {
  const ownerId = useAuth().user?.id ?? null;
  const visitPlantId = plantId ?? "";
  useEffect(() => {
    const storage = TimelineOpenedGrow.browserSessionStorage();
    TimelineOpenedGrow.record({
      storage,
      ownerId,
      growId,
      reason,
      atMs: Date.now(),
    });
  }, [growId, ownerId, reason, visitPlantId]);
  return null;
}
