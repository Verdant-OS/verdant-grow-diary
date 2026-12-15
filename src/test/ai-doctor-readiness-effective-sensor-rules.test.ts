import { describe, expect, it } from "vitest";
import { buildAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewRequestPacket";
import type { AiDoctorContextResult } from "@/lib/aiDoctorContextRules";
import {
  AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL,
  readinessSensorFromReviewSnapshot,
  resolveAiDoctorReadinessDetailClassification,
} from "@/lib/aiDoctorReadinessEffectiveSensorRules";
import { buildAiDoctorReadinessSensorLine } from "@/lib/aiDoctorReadinessSummaryRules";
import { AI_DOCTOR_SOURCE_LABELS } from "@/lib/aiDoctorReadinessViewModel";
import {
  classificationFromStatusResult,
  type Classification,
} from "@/lib/sensorSnapshotStatusContract";
import type { TimelineMemoryItem } from "@/lib/timelineFilterRules";
import type { ManualSnapshotTimelineCard } from "@/lib/manualSensorSnapshotViewModel";

const NOW = new Date("2026-12-13T12:00:00.000Z");
const FRESH = "2026-12-13T10:00:00.000Z";
const STALE = "2026-12-01T10:00:00.000Z";

function status(name: "usable" | "stale" | "invalid" | "no_data"): Classification {
  const reasonCode =
    name === "usable"
      ? "fresh_accept"
      : name === "stale"
        ? "stale_timestamp"
        : name === "invalid"
          ? "malformed_payload"
          : "none_received";
  return classificationFromStatusResult({ status: name, reasonCode });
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

const ctx = (): AiDoctorContextResult => ({
  readiness: "partial",
  missing: [],
  evidence: [],
  counts: {
    recentEvents: 0,
    recentWateringOrFeeding: 0,
    recentManualSnapshots: 1,
    recentWarnings: 0,
  },
  latest: { manualSnapshotAt: FRESH },
  safeNextStep: "",
  diagnosisClaimed: false,
});

describe("ai doctor readiness effective sensor", () => {
  it("shows a fresh diary-only reading as manual with its age", () => {
    const sensor = readinessSensorFromReviewSnapshot(snapshot(), annotation());
    expect(sensor).toMatchObject({ source: "manual", capturedAt: FRESH, stale: false });
    const line = buildAiDoctorReadinessSensorLine(
      sensor ? { scope: "tent", scopeName: "Flower", ...sensor } : null,
      NOW,
    );
    expect(line).toContain(AI_DOCTOR_SOURCE_LABELS.manual);
    expect(line).toContain("2 h ago");
    const detail = resolveAiDoctorReadinessDetailClassification({
      current: status("no_data"),
      auditFallback: null,
      requestSensor: sensor,
    });
    expect(detail.label).toBe(AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL);
    expect(detail.status).toBe("usable");
  });

  it("shows the same reading as stale once it is past the fresh window", () => {
    const sensor = readinessSensorFromReviewSnapshot(
      snapshot({ capturedAt: STALE }),
      annotation({ stale: true }),
    );
    expect(sensor?.stale).toBe(true);
    const detail = resolveAiDoctorReadinessDetailClassification({
      current: status("no_data"),
      auditFallback: null,
      requestSensor: sensor,
    });
    expect(detail.status).toBe("stale");
    expect(detail.label).not.toBe(AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL);
  });

  it("keeps zero, drops a missing field, and never accepts an invalid reading", () => {
    const zero = readinessSensorFromReviewSnapshot(
      snapshot({ readings: [{ field: "vpd_kpa", value: 0, unit: "kPa" }] }),
      annotation(),
    );
    expect(zero).not.toBeNull();
    const missingField = readinessSensorFromReviewSnapshot(
      snapshot({ readings: [{ field: "", value: 21, unit: "°C" }] }),
      annotation(),
    );
    expect(missingField).toBeNull();
    const invalid = readinessSensorFromReviewSnapshot(
      snapshot({ severity: "invalid" }),
      annotation({ source: "invalid", trust: "low" }),
    );
    const detail = resolveAiDoctorReadinessDetailClassification({
      current: status("no_data"),
      auditFallback: null,
      requestSensor: invalid,
    });
    expect(detail.status).toBe("invalid");
    expect(detail.label).not.toBe(AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL);
  });

  it("lets a newer usable tent row win and keeps a fresh diary reading over a stale tent row", () => {
    const diary = readinessSensorFromReviewSnapshot(snapshot(), annotation());
    const newerTent = resolveAiDoctorReadinessDetailClassification({
      current: status("usable"),
      auditFallback: null,
      requestSensor: diary,
    });
    expect(newerTent.status).toBe("usable");
    expect(newerTent.label).not.toBe(AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL);
    const staleTent = resolveAiDoctorReadinessDetailClassification({
      current: status("stale"),
      auditFallback: null,
      requestSensor: diary,
    });
    expect(staleTent.label).toBe(AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL);
  });

  it("does not apply the audit fallback over a fresh diary reading, and does when nothing was read", () => {
    const diary = readinessSensorFromReviewSnapshot(snapshot(), annotation());
    const audit = status("stale");
    const withDiary = resolveAiDoctorReadinessDetailClassification({
      current: status("no_data"),
      auditFallback: audit,
      requestSensor: diary,
    });
    expect(withDiary.label).toBe(AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL);
    const withNothing = resolveAiDoctorReadinessDetailClassification({
      current: status("no_data"),
      auditFallback: audit,
      requestSensor: null,
    });
    expect(withNothing.status).toBe("stale");
  });

  it("never uses a reading from another tent or plant", () => {
    const foreign = readinessSensorFromReviewSnapshot(snapshot(), annotation(), {
      tentId: "tent-a",
      plantId: "plant-a",
      snapshotTentId: "tent-b",
      snapshotPlantId: "plant-b",
    });
    expect(foreign).toBeNull();
    const samePlant = readinessSensorFromReviewSnapshot(snapshot(), annotation(), {
      tentId: "tent-a",
      plantId: "plant-a",
      snapshotTentId: "tent-a",
      snapshotPlantId: "plant-a",
    });
    expect(samePlant?.capturedAt).toBe(FRESH);
  });

  it("keeps the signal sensor equal to the request snapshot", () => {
    const cases = [
      { snap: snapshot(), note: annotation() },
      {
        snap: snapshot({ readings: [{ field: "humidity_pct", value: 0, unit: "%" }] }),
        note: annotation({ trust: "medium" as const }),
      },
      {
        snap: snapshot({ capturedAt: STALE, severity: "warning" as const }),
        note: annotation({ stale: true }),
      },
    ];
    for (const row of cases) {
      const sensor = readinessSensorFromReviewSnapshot(row.snap, row.note);
      expect(sensor).toMatchObject({
        source: row.note.source,
        capturedAt: row.snap.capturedAt,
        stale: row.note.stale,
        severity: row.snap.severity,
        trust: row.note.trust,
      });
    }
    const when = FRESH;
    const card = {
      id: "snap-1",
      title: "Manual sensor snapshot",
      capturedAt: when,
      sourceLabel: "Manual",
      source: "manual",
      tentId: "t-1",
      plantId: "p-1",
      isTentLevel: false,
      notes: null,
      readings: [{ field: "temperature_c", value: 24, unit: "°C", derived: false }],
      severity: "ok",
      warnings: [],
    } as unknown as ManualSnapshotTimelineCard;
    const items: TimelineMemoryItem[] = [
      { kind: "manual_sensor_snapshot", key: "snap-1", occurredAt: when, card },
    ];
    const packet = buildAiDoctorReviewRequestPacket({
      plant: { strain: "Northern Lights Auto", stage: "flower", medium: "coco" },
      timelineItems: items,
      context: ctx(),
      now: NOW,
    });
    const fromPacket = readinessSensorFromReviewSnapshot(
      packet.recentSensorSnapshot,
      packet.recentSensorSnapshotAnnotation,
    );
    expect(fromPacket?.capturedAt).toBe(packet.recentSensorSnapshot?.capturedAt);
    expect(fromPacket?.severity).toBe(packet.recentSensorSnapshot?.severity);
    expect(fromPacket?.source).toBe(packet.recentSensorSnapshotAnnotation?.source);
    expect(fromPacket?.stale).toBe(packet.recentSensorSnapshotAnnotation?.stale);
    expect(fromPacket?.trust).toBe(packet.recentSensorSnapshotAnnotation?.trust);
  });
});
