import { buildAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewRequestPacket";
import { currentSensorEvidenceIsFreshLive } from "@/lib/aiDoctorCurrentSensorSnapshotRules";
import {
  dropFutureManualSnapshots,
  dropFutureSensorRows,
} from "@/lib/aiDoctorReadinessEffectiveSensorRules";

type ReviewPacketInput = Parameters<typeof buildAiDoctorReviewRequestPacket>[0];

/** Same future/skew gate the cards use, applied before the packet is built. */
export function buildGuardedAiDoctorReviewRequestPacket(input: ReviewPacketInput) {
  const nowMs = input.now instanceof Date ? input.now.getTime() : Date.now();
  const currentSensorRows = dropFutureSensorRows(input.currentSensorRows ?? [], nowMs);
  return buildAiDoctorReviewRequestPacket({
    ...input,
    timelineItems: dropFutureManualSnapshots(input.timelineItems ?? [], nowMs),
    currentSensorRows,
    hasFreshLiveSensorReadings: currentSensorEvidenceIsFreshLive(currentSensorRows, {
      now: input.now,
    }),
  });
}
