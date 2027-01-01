/**
 * AlertsAutoPersistForGrow — mounts the existing
 * `usePersistEnvironmentAlerts` hook for one grow so that simply viewing
 * the Alerts page closes the loop:
 *
 *   manual / real sensor reading → derived breach → persisted alert row
 *
 * Background: previously only the Dashboard fired alert persistence, and
 * only when scoped via `?growId=`. Growers who entered a breaching manual
 * reading but never opened the Dashboard in scoped mode never saw alerts
 * appear. This component fixes the trigger coverage without changing any
 * persistence rules.
 *
 * Strict constraints (mirror usePersistEnvironmentAlerts):
 *   - No automation. No device control. No Action Queue writes.
 *   - Persistence happens only when the snapshot is real and valid.
 *   - Never sends a client `user_id`; RLS + DB defaults enforce ownership.
 *   - Renders nothing. Side-effect only.
 *
 * Soil readings typed in Quick Log never reach the tent snapshot, so they are
 * handed to TypedSubstrateReadingAlerts when the grow has a soil range.
 */
import { useGrowTents } from "@/hooks/useGrowData";
import { useAlertsLatestSensorSnapshot } from "@/hooks/useAlertsLatestSensorSnapshot";
import { useGrowTargets } from "@/hooks/useGrowTargets";
import { usePersistEnvironmentAlerts } from "@/hooks/usePersistEnvironmentAlerts";
import { evaluateSensorQuality } from "@/lib/sensorQuality";
import { compareSnapshotToTargets } from "@/lib/environmentTargetComparison";
import { type AlertStagePlant, isCurrentReadForAlertWrite } from "@/lib/alertPlantStageScopeRules";
import { resolveSnapshotAlertStage } from "@/lib/alertSnapshotStageScopeRules";
import { buildSensorSnapshotReadState } from "@/lib/sensorSnapshotReadStateRules";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import TypedSubstrateReadingAlerts from "@/components/TypedSubstrateReadingAlerts";
import { hasTypedSubstrateTarget, type TypedReadingPlant } from "@/lib/plantTypedReadingAlertRules";

interface Props {
  growId: string | null | undefined;
  /** The grow row's stage. Persisted alerts evaluate against the stage
   * resolved from this PLUS the grow's tents' stages, so a stale
   * `grows.stage` cannot drive outdated stage bands (live audit #14). */
  stage?: string | null;
  /**
   * Active plants (any grow), QA 2026-09-24 BUG-006. The ones that resolve
   * to this grow, by their own grow_id or else through one of this grow's
   * tents, add their stages. `null` means there is no current, successful
   * plant read (pending or failed): persistence waits. Omitted keeps the
   * grow + tent resolution. Their ids and names also let an alert from a
   * typed soil reading name the plant it was logged on.
   */
  plants?: ReadonlyArray<AlertStagePlant & TypedReadingPlant> | null;
}

export default function AlertsAutoPersistForGrow({ growId, stage, plants }: Props) {
  const safeGrowId = growId ?? null;
  const tentsQuery = useGrowTents(safeGrowId ?? undefined);
  const tents = tentsQuery.data ?? [];
  // Persistence needs a current, successful tent read. While it is pending
  // or has failed, `tents` is empty: the stage would fall back to the grow
  // row alone and a grow-less plant, placed in this grow only through its
  // tent, would drop out. A refetch may be replacing stale tent rows. An
  // alert persisted in any of those windows is not removed when the tent
  // stages arrive (Codex review on #1683).
  const tentsCurrent = isCurrentReadForAlertWrite(tentsQuery);
  const tentIds = tents.map((t) => t.id);
  const sensorState = useAlertsLatestSensorSnapshot(safeGrowId, tentIds);
  // A temperature and RH capture with no stored VPD is graded on its
  // calculated VPD, as the tent page grades it (#3124).
  const snapshot = withCaptureDerivedVpd(
    buildSensorSnapshotReadState(sensorState).confirmedSnapshot,
  );
  const targetsState = useGrowTargets(safeGrowId, { retryOnUnavailable: true });
  // Stage precedence lives in resolveAlertContextStage. Every tent stage
  // votes, including seedling. Tents that disagree leave no single stage;
  // the default band then catches extremes. The inputs are
  // scoped to the snapshot's tent when it names one (friction item 1): only
  // that tent and its plants vote, never plants elsewhere in the grow.
  // The Alerts header resolves through the same helper, so the stage it
  // names is the stage these alerts are saved with (Sour Diesel on #3021).
  const resolvedStage = resolveSnapshotAlertStage({
    growId: safeGrowId,
    growStage: stage,
    tents,
    plants,
    snapshotTentId: snapshot ? (snapshot.tent_id ?? null) : null,
  });
  const plantsSettled = plants !== null;
  const targetsPending = targetsState.status !== "ok";

  usePersistEnvironmentAlerts({
    growId: safeGrowId,
    // Attribution rides on the snapshot, so it always describes the same
    // evidence the alert was derived from. Null when that evidence spans
    // tents (this component scopes every tent in the grow).
    tentId: snapshot ? (snapshot.tent_id ?? null) : null,
    snapshot,
    quality: evaluateSensorQuality(snapshot),
    targets: compareSnapshotToTargets(
      snapshot,
      targetsState.status === "ok" ? targetsState.targets : null,
    ),
    targetsPending,
    enabled: !!safeGrowId && tentsCurrent && plantsSettled,
    stage: resolvedStage,
  });

  const targets = targetsState.status === "ok" ? targetsState.targets : null;
  if (!safeGrowId || !targets || !hasTypedSubstrateTarget(targets)) return null;
  return (
    <TypedSubstrateReadingAlerts
      growId={safeGrowId}
      tentIds={tentIds}
      plants={plants ?? []}
      targets={targets}
      ready={tentsCurrent && plantsSettled}
    />
  );
}
