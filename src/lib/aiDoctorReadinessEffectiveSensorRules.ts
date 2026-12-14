/**
 * Cards show the reading the review request will send.
 *
 * Pure: no React, no Supabase, no clock. `nowMs` is injected.
 * Stale and invalid readings are never labeled as accepted current evidence.
 */

import { AI_DOCTOR_RECENT_WINDOW_MS } from "@/lib/aiDoctorContextRules";
import type {
  AiDoctorReviewRequestSnapshot,
  AiDoctorReviewRequestSnapshotAnnotation,
} from "@/lib/aiDoctorReviewRequestPacket";
import type { ReadinessSensorSource } from "@/lib/aiDoctorReadinessSummaryRules";
import {
  classificationFromStatusResult,
  type Classification,
} from "@/lib/sensorSnapshotStatusContract";

export const AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL = "Latest manual snapshot accepted.";

const SOURCES: readonly ReadinessSensorSource[] = [
  "live",
  "manual",
  "csv",
  "demo",
  "stale",
  "invalid",
  "unknown",
];

export interface AiDoctorReadinessEffectiveSensor {
  source: ReadinessSensorSource | null;
  capturedAt: string | null;
  stale: boolean | null;
  severity?: "ok" | "warning" | "invalid" | null;
  trust?: "low" | "medium" | "high" | null;
}

export interface AiDoctorReadinessSnapshotScope {
  tentId?: string | null;
  plantId?: string | null;
  snapshotTentId?: string | null;
  snapshotPlantId?: string | null;
}

function idsDisagree(
  expected: string | null | undefined,
  actual: string | null | undefined,
): boolean {
  if (typeof expected !== "string" || expected.length === 0) return false;
  if (typeof actual !== "string" || actual.length === 0) return false;
  return expected !== actual;
}

function finiteReading(reading: { field?: unknown; value?: unknown; unit?: unknown }): boolean {
  return (
    typeof reading.field === "string" &&
    reading.field.trim().length > 0 &&
    typeof reading.unit === "string" &&
    reading.unit.trim().length > 0 &&
    typeof reading.value === "number" &&
    Number.isFinite(reading.value)
  );
}

/**
 * Map the request snapshot onto the summary signal.
 * Null in, null out. Zero is a value. A reading missing field, unit, or a
 * finite number is omitted. A snapshot from another tent or plant is unused.
 */
export function readinessSensorFromReviewSnapshot(
  snapshot: AiDoctorReviewRequestSnapshot | null | undefined,
  annotation: AiDoctorReviewRequestSnapshotAnnotation | null | undefined,
  scope: AiDoctorReadinessSnapshotScope = {},
): AiDoctorReadinessEffectiveSensor | null {
  if (!snapshot || typeof snapshot !== "object") return null;
  if (
    idsDisagree(scope.tentId, scope.snapshotTentId) ||
    idsDisagree(scope.plantId, scope.snapshotPlantId)
  ) {
    return null;
  }
  const readings = Array.isArray(snapshot.readings) ? snapshot.readings.filter(finiteReading) : [];
  const capturedAt = typeof snapshot.capturedAt === "string" ? snapshot.capturedAt : null;
  const source =
    annotation && (SOURCES as readonly string[]).includes(annotation.source)
      ? (annotation.source as ReadinessSensorSource)
      : null;
  if (readings.length === 0 || capturedAt === null || source === null) return null;
  const trust =
    annotation?.trust === "low" || annotation?.trust === "medium" || annotation?.trust === "high"
      ? annotation.trust
      : null;
  const severity =
    snapshot.severity === "ok" || snapshot.severity === "warning" || snapshot.severity === "invalid"
      ? snapshot.severity
      : null;
  return {
    source,
    capturedAt,
    stale: annotation?.stale === true,
    severity,
    trust,
  };
}

function requestReadingIsFreshAndValid(
  sensor: AiDoctorReadinessEffectiveSensor | null | undefined,
): boolean {
  if (!sensor) return false;
  if (sensor.severity === "invalid" || sensor.source === "invalid") return false;
  if (sensor.stale === true) return false;
  if (sensor.source !== "manual" && sensor.source !== "live") return false;
  if (typeof sensor.capturedAt !== "string") return false;
  return true;
}

function withManualAcceptedLabel(classification: Classification): Classification {
  return { ...classification, label: AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL };
}

/**
 * Detail-card label. A current usable tent row wins. A stale or invalid tent
 * row does not replace a fresh valid diary reading. With no reading, the
 * audit fallback applies as today. Invalid is never "accepted".
 */
export function resolveAiDoctorReadinessDetailClassification(args: {
  current: Classification;
  auditFallback: Classification | null;
  requestSensor: AiDoctorReadinessEffectiveSensor | null | undefined;
}): Classification {
  const current = args.current;
  const audit = args.auditFallback;
  const request = args.requestSensor ?? null;
  const selected =
    current.status !== "no_data" ? current : audit && audit.status !== "usable" ? audit : current;

  if (current.status === "usable") return current;

  if (request && (request.severity === "invalid" || request.source === "invalid")) {
    return classificationFromStatusResult({
      status: "invalid",
      reasonCode: "malformed_payload",
    });
  }

  if (request?.stale === true) {
    return classificationFromStatusResult({ status: "stale", reasonCode: "stale_timestamp" });
  }

  if (requestReadingIsFreshAndValid(request)) {
    const accepted = classificationFromStatusResult({
      status: "usable",
      reasonCode: "fresh_accept",
    });
    return request?.source === "manual" ? withManualAcceptedLabel(accepted) : accepted;
  }

  return selected;
}

export interface DiaryPhotoCandidate {
  plantId: string | null;
  hasPhoto: boolean;
  occurredAt: string | null;
}

export function diaryPhotoCandidatesFromTimeline(
  items: readonly unknown[] | null | undefined,
  scopedPlantId: string | null,
): DiaryPhotoCandidate[] {
  if (!Array.isArray(items)) return [];
  const photos: DiaryPhotoCandidate[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const row = item as {
      kind?: unknown;
      hasPhoto?: unknown;
      occurredAt?: unknown;
      plantId?: unknown;
    };
    if (row.kind !== "diary" || row.hasPhoto !== true) continue;
    const owner =
      typeof row.plantId === "string" && row.plantId.length > 0 ? row.plantId : scopedPlantId;
    photos.push({
      plantId: owner,
      hasPhoto: true,
      occurredAt: typeof row.occurredAt === "string" ? row.occurredAt : null,
    });
  }
  return photos;
}

/** Profile photo, or a diary photo for this plant inside the recent window. */
export function plantPhotoCountsForReadiness(args: {
  hasProfilePhoto: boolean;
  plantId: string | null;
  photos: readonly DiaryPhotoCandidate[] | null | undefined;
  nowMs: number;
  windowMs?: number;
}): boolean {
  if (args.hasProfilePhoto) return true;
  if (!args.plantId) return false;
  const windowMs = args.windowMs ?? AI_DOCTOR_RECENT_WINDOW_MS;
  const nowMs = args.nowMs;
  if (!Number.isFinite(nowMs) || !Number.isFinite(windowMs) || windowMs < 0) return false;
  for (const photo of args.photos ?? []) {
    if (!photo || photo.hasPhoto !== true) continue;
    if (photo.plantId !== args.plantId) continue;
    if (typeof photo.occurredAt !== "string") continue;
    const at = Date.parse(photo.occurredAt);
    if (!Number.isFinite(at)) continue;
    const age = nowMs - at;
    if (age >= 0 && age <= windowMs) return true;
  }
  return false;
}
