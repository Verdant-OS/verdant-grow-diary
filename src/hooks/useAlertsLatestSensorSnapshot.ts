/**
 * The latest sensor snapshot for the Alerts page and its alert writer, with
 * fresh Quick Log manual readings merged in as the Dashboard merges them.
 * See `mergeAlertsSnapshotWithQuickLogManuals` for the rules.
 */
import { useMemo } from "react";
import { useLatestSensorSnapshot } from "@/hooks/useLatestSensorSnapshot";
import { useSensorsQuickLogManualReadings } from "@/hooks/useSensorsQuickLogManualReadings";
import {
  mergeAlertsSnapshotWithQuickLogManuals,
  withQuickLogReadFlags,
} from "@/lib/alertsSnapshotQuickLogRules";

export function useAlertsLatestSensorSnapshot(
  growId: string | null | undefined,
  tentIds: readonly string[],
): ReturnType<typeof useLatestSensorSnapshot> {
  // Callers map their tent rows every render. A stable array keeps the
  // manuals hook's derived data, and so this memo, from changing identity on
  // every render.
  const tentKey = tentIds.join("|");
  const scope = useMemo(() => (tentKey === "" ? [] : tentKey.split("|")), [tentKey]);
  const baseState = useLatestSensorSnapshot(growId ?? null, scope);
  const manuals = useSensorsQuickLogManualReadings(scope);
  const manualsPending = Boolean(manuals.isPending);
  // A failed read reports failed even with cached data: cached readings may
  // have been corrected since, so they never back a saved alert (Copilot).
  const manualsFailed = Boolean(manuals.isError);
  const manualsFetchStatus = manuals.fetchStatus;
  const { status, snapshot, isFetching, isPaused } = baseState;
  // No timer of its own: the Alerts surfaces share one presentation clock
  // (alerts-context-idle-aging), and the manuals hook already re-derives on
  // its own minute tick. The clock only guards against future-dated captures.
  // `useLatestSensorSnapshot` returns a new wrapper every render, so the memo
  // keys on its fields: a fresh merged snapshot each render would re-fire the
  // presentation clock's layout effect on every render (Copilot on #3144).
  // The Quick Log read's own refetch keeps the combined read unconfirmed until
  // it lands, so the alert writer never saves from the older snapshot in
  // between (Codex on #3144).
  return useMemo(
    () =>
      withQuickLogReadFlags(
        mergeAlertsSnapshotWithQuickLogManuals(
          { status, snapshot, isFetching, isPaused } as typeof baseState,
          manuals.data,
          scope,
          Date.now(),
          manualsPending,
          manualsFailed,
        ),
        manualsFetchStatus,
      ),
    [
      status,
      snapshot,
      isFetching,
      isPaused,
      manuals.data,
      scope,
      manualsPending,
      manualsFailed,
      manualsFetchStatus,
    ],
  );
}
