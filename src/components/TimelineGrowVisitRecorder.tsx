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
}: {
  growId: string | null | undefined;
  reason: TimelineOpenedGrowReason;
}) {
  const ownerId = useAuth().user?.id ?? null;
  useEffect(() => {
    const storage = typeof window === "undefined" ? null : window.sessionStorage;
    TimelineOpenedGrow.record({
      storage,
      ownerId,
      growId,
      reason,
      atMs: Date.now(),
    });
  }, [growId, ownerId, reason]);
  return null;
}
