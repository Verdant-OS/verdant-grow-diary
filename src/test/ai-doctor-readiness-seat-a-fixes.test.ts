import { describe, expect, it } from "vitest";
import { AI_DOCTOR_RECENT_WINDOW_MS } from "@/lib/aiDoctorContextRules";
import {
  AI_DOCTOR_READINESS_CLOCK_SKEW_MS,
  AI_DOCTOR_READINESS_INVALID_READING_LINE,
  AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL,
  diaryPhotoCandidatesFromTimeline,
  plantPhotoCountsForReadiness,
  readinessSensorFromReviewSnapshot,
  resolveAiDoctorReadinessDetailClassification,
} from "@/lib/aiDoctorReadinessEffectiveSensorRules";
import { buildAiDoctorReadinessSensorLine } from "@/lib/aiDoctorReadinessSummaryRules";
import {
  classificationFromStatusResult,
  type Classification,
} from "@/lib/sensorSnapshotStatusContract";

const NOW = new Date("2026-12-13T12:00:00.000Z");
const FRESH = "2026-12-13T10:00:00.000Z";

function status(name: "usable" | "no_data"): Classification {
  return classificationFromStatusResult({
    status: name,
    reasonCode: name === "usable" ? "fresh_accept" : "none_received",
  });
}

function annotation(overrides: Record<string, unknown> = {}) {
  return {
    line: "manual",
    source: "manual" as const,
    stale: false,
    trust: "high" as const,
    includesValues: true,
    safetyNotes: [],
    missingInformationHints: [],
    ...overrides,
  };
}

function snapshot(overrides: Record<string, unknown> = {}) {
  return {
    capturedAt: FRESH,
    severity: "ok" as const,
    readings: [{ field: "temperature_c", value: 24, unit: "°C" }],
    ...overrides,
  };
}

describe("Seat A readiness fixes", () => {
  it("rejects a future-dated or unparseable snapshot instead of accepting it", () => {
    const nowMs = NOW.getTime();
    const ahead = new Date(nowMs + 24 * 60 * 60 * 1000).toISOString();
    const future = readinessSensorFromReviewSnapshot(
      snapshot({ capturedAt: ahead }),
      annotation(),
      {},
      nowMs,
    );
    expect(future?.stale).toBe(true);
    const futureDetail = resolveAiDoctorReadinessDetailClassification({
      current: status("no_data"),
      auditFallback: null,
      requestSensor: future,
      nowMs,
    });
    expect(futureDetail.label).not.toBe(AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL);
    const line = buildAiDoctorReadinessSensorLine(
      future ? { scope: "tent", scopeName: "Flower", ...future } : null,
      NOW,
    );
    expect(line).toContain("Stale");
    expect(line).not.toContain("Manual");
    expect(
      readinessSensorFromReviewSnapshot(
        snapshot({ capturedAt: "not-a-date" }),
        annotation(),
        {},
        nowMs,
      ),
    ).toBeNull();
    const withinSkew = readinessSensorFromReviewSnapshot(
      snapshot({ capturedAt: new Date(nowMs + 1000).toISOString() }),
      annotation(),
      {},
      nowMs,
    );
    expect(withinSkew?.stale).toBe(false);
  });

  it("uses one invalid-reading sentence when the live row has no usable values", () => {
    const sensor = readinessSensorFromReviewSnapshot(
      snapshot({ severity: "invalid", readings: [] }),
      annotation({ source: "invalid", trust: "low" }),
      {},
      NOW.getTime(),
    );
    const line = buildAiDoctorReadinessSensorLine(
      sensor ? { scope: "tent", scopeName: "Flower", ...sensor } : null,
      NOW,
    );
    const detail = resolveAiDoctorReadinessDetailClassification({
      current: status("no_data"),
      auditFallback: null,
      requestSensor: sensor,
      nowMs: NOW.getTime(),
    });
    expect(line).toBe(detail.label);
    expect(line).toBe(AI_DOCTOR_READINESS_INVALID_READING_LINE);
    expect(line).toBe("Latest bridge reading is invalid.");
  });

  it("does not accept a demo source, and a foreign tent is unused", () => {
    const nowMs = NOW.getTime();
    const demo = readinessSensorFromReviewSnapshot(
      snapshot(),
      annotation({ source: "demo" }),
      {},
      nowMs,
    );
    const detail = resolveAiDoctorReadinessDetailClassification({
      current: status("no_data"),
      auditFallback: null,
      requestSensor: demo,
      nowMs,
    });
    expect(detail.label).not.toBe(AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL);
    expect(
      readinessSensorFromReviewSnapshot(snapshot(), annotation(), {
        tentId: "tent-a",
        plantId: "plant-a",
        snapshotTentId: "tent-b",
        snapshotPlantId: "plant-b",
      }),
    ).toBeNull();
  });

  it("counts the 7-day boundary, a one-second clock skew, and a Quick Log companion photo", () => {
    const nowMs = NOW.getTime();
    const counts = (occurredAt: string, plantId = "plant-a") =>
      plantPhotoCountsForReadiness({
        hasProfilePhoto: false,
        plantId: "plant-a",
        nowMs,
        photos: diaryPhotoCandidatesFromTimeline([
          { kind: "diary", hasPhoto: true, occurredAt, plantId },
        ]),
      });
    expect(counts(new Date(nowMs - AI_DOCTOR_RECENT_WINDOW_MS).toISOString())).toBe(true);
    expect(counts(new Date(nowMs - AI_DOCTOR_RECENT_WINDOW_MS - 1).toISOString())).toBe(false);
    expect(counts(new Date(nowMs + 1000).toISOString())).toBe(true);
    expect(counts(new Date(nowMs + AI_DOCTOR_READINESS_CLOCK_SKEW_MS + 1).toISOString())).toBe(
      false,
    );

    const companion = {
      id: "diary-companion-1",
      plant_id: "plant-a",
      entry_at: FRESH,
      photo_url: null,
      note: null,
      details: {
        photo_url: "owner/grow/leaf.jpg",
        linked_grow_event_id: "grow-event-1",
        quick_log_version: 1,
      },
    };
    const fromRow = diaryPhotoCandidatesFromTimeline([companion]);
    expect(fromRow).toEqual([
      expect.objectContaining({
        plantId: "plant-a",
        hasPhoto: true,
        occurredAt: FRESH,
        key: "diary-companion-1",
      }),
    ]);
    expect(
      plantPhotoCountsForReadiness({
        hasProfilePhoto: false,
        plantId: "plant-a",
        nowMs,
        photos: fromRow,
      }),
    ).toBe(true);
    expect(
      plantPhotoCountsForReadiness({
        hasProfilePhoto: false,
        plantId: "plant-b",
        nowMs,
        photos: fromRow,
      }),
    ).toBe(false);
    expect(
      diaryPhotoCandidatesFromTimeline([{ kind: "diary", hasPhoto: true, occurredAt: FRESH }]),
    ).toEqual([expect.objectContaining({ plantId: null })]);
  });
});
