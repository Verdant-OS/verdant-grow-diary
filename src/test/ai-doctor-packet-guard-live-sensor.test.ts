import { describe, expect, it } from "vitest";
import type { AiDoctorContextResult } from "@/lib/aiDoctorContextRules";
import { buildGuardedAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewPacketGuard";
import { buildAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewRequestPacket";

const NOW = new Date("2020-01-10T12:00:00.000Z");

function ctx(): AiDoctorContextResult {
  return {
    readiness: "partial",
    missing: [],
    evidence: [],
    counts: {
      recentEvents: 0,
      recentWateringOrFeeding: 0,
      recentManualSnapshots: 0,
      recentWarnings: 0,
    },
    latest: { manualSnapshotAt: null },
    safeNextStep: "",
    diagnosisClaimed: false,
  };
}

describe("packet guard live sensor rows", () => {
  it("drops a future live row and does not keep a caller fresh flag", () => {
    const capturedAt = new Date(NOW.getTime() + 3 * 60 * 1000).toISOString();
    const row = {
      id: "live-future",
      tent_id: "tent-a",
      source: "live",
      captured_at: capturedAt,
      temperature_c: 24,
      humidity_percent: 55,
    };
    const input = {
      plant: { strain: "Northern Lights Auto", stage: "flower", medium: "coco" },
      timelineItems: [],
      context: ctx(),
      currentSensorRows: [row],
      hasFreshLiveSensorReadings: true,
      now: NOW,
    };
    const unguarded = buildAiDoctorReviewRequestPacket(input);
    const guarded = buildGuardedAiDoctorReviewRequestPacket(input);
    expect(unguarded.missingLiveSensorReadings).toBe(false);
    expect(guarded.recentSensorSnapshot?.capturedAt).not.toBe(capturedAt);
    expect(guarded.missingLiveSensorReadings).toBe(true);
  });
});
