import { describe, expect, it } from "vitest";
import type { AiDoctorContextResult } from "@/lib/aiDoctorContextRules";
import { AI_DOCTOR_RECENT_WINDOW_MS } from "@/lib/aiDoctorContextRules";
import {
  plantPhotoCountsForReadiness,
  readinessDiaryPhotoCandidates,
} from "@/lib/aiDoctorReadinessEffectiveSensorRules";
import { buildGuardedAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewPacketGuard";
import { buildAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewRequestPacket";
import type { TimelineMemoryItem } from "@/lib/timelineFilterRules";
import type { ManualSnapshotTimelineCard } from "@/lib/manualSensorSnapshotViewModel";

const NOW = new Date("2020-01-10T12:00:00.000Z");
const THREE_MINUTES_MS = 3 * 60 * 1000;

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

function photo(occurredAt: string) {
  return readinessDiaryPhotoCandidates([
    {
      id: "leaf",
      plant_id: "plant-a",
      entry_at: occurredAt,
      photo_url: "owner/leaf.jpg",
      details: null,
    },
  ]);
}

describe("readiness clock skew and packet guard", () => {
  it("accepts one second of future skew and rejects three minutes", () => {
    const justAhead = new Date(NOW.getTime() + 1000).toISOString();
    const threeMinutesAhead = new Date(NOW.getTime() + THREE_MINUTES_MS).toISOString();
    expect(
      plantPhotoCountsForReadiness({
        hasProfilePhoto: false,
        plantId: "plant-a",
        nowMs: NOW.getTime(),
        photos: photo(justAhead),
      }),
    ).toBe(true);
    expect(
      plantPhotoCountsForReadiness({
        hasProfilePhoto: false,
        plantId: "plant-a",
        nowMs: NOW.getTime(),
        photos: photo(threeMinutesAhead),
      }),
    ).toBe(false);
  });

  it("uses the injected clock, so a 2020 photo counts only inside that window", () => {
    const inside = new Date(NOW.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const later = new Date(NOW.getTime() + AI_DOCTOR_RECENT_WINDOW_MS + 24 * 60 * 60 * 1000);
    expect(
      plantPhotoCountsForReadiness({
        hasProfilePhoto: false,
        plantId: "plant-a",
        nowMs: NOW.getTime(),
        photos: photo(inside),
      }),
    ).toBe(true);
    expect(
      plantPhotoCountsForReadiness({
        hasProfilePhoto: false,
        plantId: "plant-a",
        nowMs: later.getTime(),
        photos: photo(inside),
      }),
    ).toBe(false);
  });

  it("does not ship a future manual snapshot as a fresh reading", () => {
    const capturedAt = new Date(NOW.getTime() + THREE_MINUTES_MS).toISOString();
    const card = {
      id: "snap-future",
      title: "Manual sensor snapshot",
      capturedAt,
      sourceLabel: "Manual",
      source: "manual",
      tentId: "tent-a",
      plantId: "plant-a",
      isTentLevel: false,
      notes: null,
      readings: [{ field: "temperature_c", value: 24, unit: "°C", derived: false }],
      severity: "ok",
      warnings: [],
    } as unknown as ManualSnapshotTimelineCard;
    const items: TimelineMemoryItem[] = [
      { kind: "manual_sensor_snapshot", key: "snap-future", occurredAt: capturedAt, card },
    ];
    const unguarded = buildAiDoctorReviewRequestPacket({
      plant: { strain: "Northern Lights Auto", stage: "flower", medium: "coco" },
      timelineItems: items,
      context: ctx(),
      now: NOW,
    });
    const guarded = buildGuardedAiDoctorReviewRequestPacket({
      plant: { strain: "Northern Lights Auto", stage: "flower", medium: "coco" },
      timelineItems: items,
      context: ctx(),
      now: NOW,
    });
    expect(unguarded.recentSensorSnapshot?.capturedAt).toBe(capturedAt);
    expect(guarded.recentSensorSnapshot).toBeNull();
    expect(guarded.recentSensorSnapshotAnnotation?.source).not.toBe("manual");
  });
});
