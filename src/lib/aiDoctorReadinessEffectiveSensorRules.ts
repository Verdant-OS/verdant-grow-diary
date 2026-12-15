/**
 * Cards show the reading the review request will send.
 *
 * Pure: no React, no Supabase, no clock. `nowMs` is injected.
 * Stale and invalid readings are never labeled as accepted current evidence.
 */

import { AI_DOCTOR_RECENT_WINDOW_MS } from "@/lib/aiDoctorContextRules";
import { extractQuickLogCompanionView } from "@/lib/quick-log/quickLogDiaryCompanionRules";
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

/** Device clocks may sit this far ahead of the injected `nowMs` and still count. */
export const AI_DOCTOR_READINESS_CLOCK_SKEW_MS = 2 * 60 * 1000;

export const AI_DOCTOR_READINESS_INVALID_READING_LINE = classificationFromStatusResult({
  status: "invalid",
  reasonCode: "malformed_payload",
}).label;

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
  cardLine?: string | null;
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

function timestampVerdict(
  capturedAt: string | null,
  nowMs: number | undefined,
): "ok" | "future" | "invalid" | "unchecked" {
  if (nowMs === undefined) return "unchecked";
  if (typeof capturedAt !== "string") return "invalid";
  const at = Date.parse(capturedAt);
  if (!Number.isFinite(at) || !Number.isFinite(nowMs)) return "invalid";
  if (at - nowMs > AI_DOCTOR_READINESS_CLOCK_SKEW_MS) return "future";
  return "ok";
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
  nowMs?: number,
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
  const clock = timestampVerdict(capturedAt, nowMs);
  if (clock === "invalid") return null;
  const invalidOnly =
    readings.length === 0 && (source === "invalid" || snapshot.severity === "invalid");
  if ((readings.length === 0 && !invalidOnly) || capturedAt === null || source === null)
    return null;
  const trust =
    annotation?.trust === "low" || annotation?.trust === "medium" || annotation?.trust === "high"
      ? annotation.trust
      : null;
  const severity =
    snapshot.severity === "ok" || snapshot.severity === "warning" || snapshot.severity === "invalid"
      ? snapshot.severity
      : null;
  const invalidReading = invalidOnly || source === "invalid" || severity === "invalid";
  return {
    source: invalidReading ? "invalid" : source,
    capturedAt,
    stale: annotation?.stale === true || clock === "future",
    severity: invalidReading ? "invalid" : severity,
    trust,
    cardLine: invalidReading ? AI_DOCTOR_READINESS_INVALID_READING_LINE : null,
  };
}

function requestReadingIsFreshAndValid(
  sensor: AiDoctorReadinessEffectiveSensor | null | undefined,
  nowMs?: number,
): boolean {
  if (!sensor) return false;
  if (sensor.severity === "invalid" || sensor.source === "invalid") return false;
  if (sensor.stale === true) return false;
  if (sensor.source !== "manual" && sensor.source !== "live") return false;
  if (typeof sensor.capturedAt !== "string") return false;
  const clock = timestampVerdict(sensor.capturedAt, nowMs);
  if (clock === "invalid" || clock === "future") return false;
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
  nowMs?: number;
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

  if (requestReadingIsFreshAndValid(request, args.nowMs)) {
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
  key?: string | null;
  linkedGrowEventId?: string | null;
}

/** True only when a parseable timestamp is ahead of the clock past the skew. */
export function capturedAtIsOutsideReadinessClock(capturedAt: unknown, nowMs: number): boolean {
  if (typeof capturedAt !== "string" || !Number.isFinite(nowMs)) return false;
  return timestampVerdict(capturedAt, nowMs) === "future";
}

export function dropFutureManualSnapshots<T>(
  items: readonly T[] | null | undefined,
  nowMs: number,
): T[] {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => {
    if (!item || typeof item !== "object") return false;
    const row = item as { kind?: unknown; occurredAt?: unknown; card?: { capturedAt?: unknown } };
    if (row.kind !== "manual_sensor_snapshot") return true;
    const capturedAt = row.card?.capturedAt ?? row.occurredAt;
    return !capturedAtIsOutsideReadinessClock(capturedAt, nowMs);
  });
}

export function dropFutureSensorRows<
  T extends { captured_at?: unknown; ts?: unknown; created_at?: unknown },
>(rows: readonly T[] | null | undefined, nowMs: number): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter((row) => {
    const capturedAt = row?.captured_at ?? row?.ts ?? row?.created_at;
    if (capturedAt == null || capturedAt === "") return true;
    return !capturedAtIsOutsideReadinessClock(capturedAt, nowMs);
  });
}

export function diaryPhotoCandidatesFromTimeline(
  items: readonly unknown[] | null | undefined,
): DiaryPhotoCandidate[] {
  if (!Array.isArray(items)) return [];
  const photos: DiaryPhotoCandidate[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const companion = companionPhotoFromUnknown(item);
    if (companion) {
      photos.push(companion);
      continue;
    }
    const row = item as {
      kind?: unknown;
      hasPhoto?: unknown;
      occurredAt?: unknown;
      plantId?: unknown;
    };
    if (row.kind !== "diary" || row.hasPhoto !== true) continue;
    const owner = typeof row.plantId === "string" && row.plantId.length > 0 ? row.plantId : null;
    photos.push({
      plantId: owner,
      hasPhoto: true,
      occurredAt: typeof row.occurredAt === "string" ? row.occurredAt : null,
    });
  }
  return photos;
}

function companionPhotoFromUnknown(item: unknown): DiaryPhotoCandidate | null {
  if (!item || typeof item !== "object") return null;
  const row = item as { plant_id?: unknown; entry_at?: unknown; id?: unknown; kind?: unknown };
  if (row.kind === "diary" || row.kind === "manual_sensor_snapshot") return null;
  const view = extractQuickLogCompanionView(
    item as { details?: unknown; photo_url?: string | null },
  );
  if (!view?.photoUrl) return null;
  const plantId = typeof row.plant_id === "string" && row.plant_id.length > 0 ? row.plant_id : null;
  const occurredAt = typeof row.entry_at === "string" ? row.entry_at : null;
  return {
    plantId,
    hasPhoto: true,
    occurredAt,
    key: typeof row.id === "string" ? row.id : null,
    linkedGrowEventId: view.linkedGrowEventId,
  };
}

function nonBlankPhoto(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

/**
 * Every diary row in the caller's window, including a Quick Log companion
 * whose photo lives only in `details.photo_url`. No row cap.
 */
export function readinessDiaryPhotoCandidates(
  rows: readonly unknown[] | null | undefined,
): DiaryPhotoCandidate[] {
  if (!Array.isArray(rows)) return [];
  const photos: DiaryPhotoCandidate[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const companion = companionPhotoFromUnknown(row);
    if (companion) {
      photos.push(companion);
      continue;
    }
    const rec = row as Record<string, unknown>;
    const details =
      rec.details && typeof rec.details === "object"
        ? (rec.details as Record<string, unknown>)
        : null;
    const photoUrl = nonBlankPhoto(rec.photo_url) ?? nonBlankPhoto(details?.photo_url);
    const hasPhoto = rec.hasPhoto === true || photoUrl !== null;
    if (!hasPhoto) continue;
    const plantId =
      typeof rec.plant_id === "string" && rec.plant_id.length > 0
        ? rec.plant_id
        : typeof rec.plantId === "string" && rec.plantId.length > 0
          ? rec.plantId
          : null;
    const occurredAt =
      typeof rec.entry_at === "string"
        ? rec.entry_at
        : typeof rec.occurredAt === "string"
          ? rec.occurredAt
          : null;
    photos.push({ plantId, hasPhoto: true, occurredAt });
  }
  return photos;
}

/** Quick Log companion rows, in the shape `diary_entries` stores them. */
export function quickLogCompanionPhotoEvidence(
  rows: readonly unknown[] | null | undefined,
): DiaryPhotoCandidate[] {
  if (!Array.isArray(rows)) return [];
  const photos: DiaryPhotoCandidate[] = [];
  for (const row of rows) {
    const photo = companionPhotoFromUnknown(row);
    if (photo) photos.push(photo);
  }
  return photos;
}

/**
 * Companion photos count only when the linked grow event is present, not
 * deleted, and owned by the same plant. A row photo has no link and stays.
 */
export function verifiedReadinessDiaryPhotoCandidates(
  rows: readonly unknown[] | null | undefined,
  parents: readonly { id?: unknown; plant_id?: unknown; is_deleted?: unknown }[] | null | undefined,
): DiaryPhotoCandidate[] {
  const allowed = new Set<string>();
  for (const parent of parents ?? []) {
    if (!parent || parent.is_deleted === true) continue;
    if (typeof parent.id !== "string" || parent.id.length === 0) continue;
    const plantId = typeof parent.plant_id === "string" ? parent.plant_id : "";
    allowed.add(`${parent.id}:${plantId}`);
  }
  return readinessDiaryPhotoCandidates(rows).filter((photo) => {
    if (!photo.linkedGrowEventId) return true;
    return allowed.has(`${photo.linkedGrowEventId}:${photo.plantId ?? ""}`);
  });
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
    if (age >= -AI_DOCTOR_READINESS_CLOCK_SKEW_MS && age <= windowMs) return true;
  }
  return false;
}
