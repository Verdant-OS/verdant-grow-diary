import { beforeEach, describe, expect, it, vi } from "vitest";

const seen = vi.hoisted(() => ({ rows: [] as unknown[][] }));

vi.mock("@/lib/aiDoctorReviewRequestPacket", () => ({
  buildAiDoctorReviewRequestPacket: (input: { currentSensorRows?: unknown[] }) => {
    seen.rows.push(input.currentSensorRows ?? []);
    return { missingLiveSensorReadings: true, recentSensorSnapshot: null };
  },
}));

import { buildGuardedAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewPacketGuard";

const NOW = new Date("2020-01-10T12:00:00.000Z");

describe("packet guard sensor row filter", () => {
  beforeEach(() => {
    seen.rows = [];
  });

  it("does not hand a future live row to the packet builder", () => {
    buildGuardedAiDoctorReviewRequestPacket({
      plant: { strain: "Northern Lights Auto", stage: "flower", medium: "coco" },
      timelineItems: [],
      context: {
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
      },
      currentSensorRows: [
        {
          id: "live-future",
          tent_id: "tent-a",
          source: "live",
          captured_at: new Date(NOW.getTime() + 3 * 60 * 1000).toISOString(),
        },
      ],
      now: NOW,
    });
    expect(seen.rows[0]).toEqual([]);
  });
});
