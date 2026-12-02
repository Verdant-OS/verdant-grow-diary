/**
 * The latest sensor snapshot for the Alerts page and its alert writer, with
 * fresh Quick Log manual readings merged in as the Dashboard merges them.
 * See `mergeAlertsSnapshotWithQuickLogManuals` for the rules.
 */
import { useMemo } from "react";
import { useLatestSensorSnapshot } from "@/hooks/useLatestSensorSnapshot";
import { useSensorsQuickLogManualReadings } from "@/hooks/useSensorsQuickLogManualReadings";
import { mergeAlertsSnapshotWithQuickLogManuals } from "@/lib/alertsSnapshotQuickLogRules";

export function useAlertsLatestSensorSnapshot(
  growId: string | null | undefined,
  tentIds: readonly string[],
): ReturnType<typeof useLatestSensorSnapshot> {
  const baseState = useLatestSensorSnapshot(growId ?? null, tentIds as string[]);
  const manuals = useSensorsQuickLogManualReadings(tentIds);
  const tentKey = tentIds.join("|");
  // No timer of its own: the Alerts surfaces share one presentation clock
  // (alerts-context-idle-aging), and the manuals hook already re-derives on
  // its own minute tick. The clock only guards against future-dated captures.
  return useMemo(
    () => mergeAlertsSnapshotWithQuickLogManuals(baseState, manuals.data, tentIds, Date.now()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseState, manuals.data, tentKey],
  );
}
