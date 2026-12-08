/**
 * AlertsContextHeaderForGrow — data wrapper that loads tents, targets,
 * and latest snapshot for a single grow (scoped or fallback), builds the
 * operator context view-model, and renders `AlertsContextHeader`.
 *
 * Read-only. Mirrors the safety contract of AlertsAutoPersistForGrow:
 *  - No writes. No automation. No device control.
 *  - Never claims persistence for non-persistable snapshots (the
 *    underlying view-model enforces this).
 *  - Temperature ranges are displayed in the operator's preferred unit
 *    via `convertCelsiusForDisplay`.
 */
import { useMemo } from "react";
import {
  useAlertsPresentationClock,
  type AlertsPresentationClock,
} from "@/hooks/useAlertsPresentationClock";
import AlertsContextHeader from "@/components/AlertsContextHeader";
import { useGrowTents } from "@/hooks/useGrowData";
import { useGrowTargets } from "@/hooks/useGrowTargets";
import { useAlertsLatestSensorSnapshot } from "@/hooks/useAlertsLatestSensorSnapshot";
import { buildAlertsHeaderContext } from "@/lib/alertFreshnessContext";
import { buildSensorSnapshotReadState } from "@/lib/sensorSnapshotReadStateRules";
import {
  type AlertStagePlant,
  alertHeaderStageReadsSettled,
} from "@/lib/alertPlantStageScopeRules";
import { resolveSnapshotAlertStage } from "@/lib/alertSnapshotStageScopeRules";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";

interface Props {
  growId: string;
  growName: string | null;
  /** The grow row's stage. The rendered header stage is resolved from this
   * PLUS the grow's tents' stages via `resolveAlertContextStage`, so a
   * stale `grows.stage` cannot claim outdated targets (live audit #14). */
  stage: string | null;
  /**
   * Active plants (any grow). The ones that resolve to this grow, by their own
   * grow_id or else through one of this grow's tents, add their stages; see
   * resolveAlertContextStage rule 8. `null` while the plant read is pending
   * or failed with no data: the header then withholds the stage.
   */
  plants?: ReadonlyArray<AlertStagePlant> | null;
  /** When true, shows a small "Showing alert context for X" note so the
   * operator can tell the header is using a fallback grow, not the one
   * in the URL. */
  isFallback?: boolean;
  /** True when the relevant grow already has at least one open alert.
   * Drives the duplicate-prevention reassurance banner. */
  hasOpenAlerts?: boolean;
  clock?: AlertsPresentationClock;
}

export default function AlertsContextHeaderForGrow({
  growId,
  growName,
  stage,
  plants,
  isFallback = false,
  hasOpenAlerts = false,
  clock,
}: Props) {
  const { data: tentRows } = useGrowTents(growId);
  const tents = useMemo(() => tentRows ?? [], [tentRows]);
  const tentIds = tents.map((t) => t.id);
  const sensorState = useAlertsLatestSensorSnapshot(growId, tentIds);
  const targetsState = useGrowTargets(growId);
  const tempUnit = useTemperatureUnitPreference();
  const { now } = useAlertsPresentationClock(sensorState.snapshot, clock);
  const snapshotReadState = buildSensorSnapshotReadState(sensorState);
  const confirmedSnapshot = snapshotReadState.confirmedSnapshot;
  // Stage precedence lives in resolveAlertContextStage. A creation-default
  // seedling tent does not override the grow. Tents that still disagree
  // leave no single stage. Until the tent
  // and plant reads have data the stage is not known, so the header says so
  // instead of stating the grow/tent stage (Codex review on #1683). The stage
  // is scoped to the confirmed reading's tent through the same helper the
  // saved alerts use, so the header never names a different stage from the
  // one those alerts were judged by (Sour Diesel on #3021).
  const stagePending = !alertHeaderStageReadsSettled({ tents: tentRows, plants });
  const snapshotTentId = confirmedSnapshot ? (confirmedSnapshot.tent_id ?? null) : null;
  const resolvedStage = useMemo(
    () =>
      resolveSnapshotAlertStage({
        growId,
        growStage: stage,
        tents,
        plants,
        snapshotTentId,
      }),
    [growId, stage, tents, plants, snapshotTentId],
  );
  const headerStatus =
    sensorState.status === "unavailable"
      ? "unavailable"
      : confirmedSnapshot
        ? "ok"
        : snapshotReadState.pendingNotice
          ? "loading"
          : sensorState.status;

  const vm = useMemo(
    () =>
      buildAlertsHeaderContext({
        growName,
        stage: resolvedStage,
        stagePending,
        targets: targetsState.status === "ok" ? targetsState.targets : null,
        snapshot: confirmedSnapshot,
        status: headerStatus,
        tempUnit,
        now,
      }),
    [
      growName,
      resolvedStage,
      stagePending,
      targetsState.status,
      targetsState.targets,
      confirmedSnapshot,
      headerStatus,
      tempUnit,
      now,
    ],
  );

  const freshnessArgs = {
    snapshot: confirmedSnapshot,
    status: headerStatus,
    now,
  } as const;

  return (
    <AlertsContextHeader
      vm={vm}
      growId={growId}
      freshnessArgs={freshnessArgs}
      isFallback={isFallback}
      hasOpenAlerts={hasOpenAlerts}
    />
  );
}
