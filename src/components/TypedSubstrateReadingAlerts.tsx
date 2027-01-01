/**
 * TypedSubstrateReadingAlerts — saves an alert when a soil reading the grower
 * typed in Quick Log falls outside the range they set, and names the plant it
 * was typed on (Design 1b, step 1).
 *
 * Renders nothing. Which readings count, the wording and the "stays cleared"
 * rule live in plantTypedReadingAlertRules; the write goes through
 * usePersistEnvironmentAlerts with its usual gates (real, trusted, inside the
 * live window, no duplicates). No device control, no Action Queue writes.
 *
 * Mount it only for a grow with a soil range (`hasTypedSubstrateTarget`).
 */
import { useMemo } from "react";
import { useNowTick } from "@/hooks/useNowTick";
import { usePersistEnvironmentAlerts } from "@/hooks/usePersistEnvironmentAlerts";
import { useTypedSubstrateReadingRows } from "@/hooks/useTypedSubstrateReadingRows";
import { isCurrentReadForAlertWrite } from "@/lib/alertPlantStageScopeRules";
import { compareSnapshotToTargets, type GrowTargets } from "@/lib/environmentTargetComparison";
import {
  selectTypedReadingAlertCandidates,
  type TypedReadingAlertCandidate,
  type TypedReadingPlant,
} from "@/lib/plantTypedReadingAlertRules";
import { evaluateSensorQuality } from "@/lib/sensorQuality";

interface Props {
  growId: string;
  /** The grow's current tents. */
  tentIds: readonly string[];
  /** The grower's own active plants. */
  plants: readonly TypedReadingPlant[];
  targets: GrowTargets;
  /** True once the tent, plant and target reads behind the props are current. */
  ready: boolean;
}

function TypedReadingAlertWriter({
  growId,
  candidate,
  targets,
  enabled,
}: {
  growId: string;
  candidate: TypedReadingAlertCandidate;
  targets: GrowTargets;
  enabled: boolean;
}) {
  const { snapshot } = candidate;
  usePersistEnvironmentAlerts({
    growId,
    tentId: candidate.tentId,
    plantId: candidate.plantId,
    plantName: candidate.plantName,
    snapshot,
    quality: evaluateSensorQuality(snapshot),
    targets: compareSnapshotToTargets(snapshot, targets),
    typedReadingHistory: candidate.history,
    enabled,
  });
  return null;
}

export default function TypedSubstrateReadingAlerts({
  growId,
  tentIds,
  plants,
  targets,
  ready,
}: Props) {
  const now = useNowTick();
  const rowsQuery = useTypedSubstrateReadingRows(growId);
  const rows = rowsQuery.data;
  const candidates = useMemo(
    () => selectTypedReadingAlertCandidates({ rows, tentIds, plants, now }),
    [rows, tentIds, plants, now],
  );
  const enabled = ready && isCurrentReadForAlertWrite(rowsQuery);
  return (
    <>
      {candidates.map((candidate) => (
        <TypedReadingAlertWriter
          key={candidate.key}
          growId={growId}
          candidate={candidate}
          targets={targets}
          enabled={enabled}
        />
      ))}
    </>
  );
}
