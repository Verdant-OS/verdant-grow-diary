/**
 * QuickLog v2 — pure save payload builder.
 * Maps validated form state to the RPC parameter shape.
 * No I/O. No JSX. Deterministic.
 */

import type { QuickLogV2Action, ResolvedQuickLogV2Target } from "./quickLogV2Rules";
import { isQuickLogV2CriticalContentMissing } from "./quickLogV2Rules";
import { isTemperatureValid, isHumidityValid, isVpdValid } from "./sensorReadingNormalizationRules";
import { normalizeQuickLogStage } from "./quickLogStageDefaultRules";
import { hasQuickLogMaturityEvidence } from "./quickLogMaturityEvidenceRules";
import type { QuickLogMaturityEvidenceFormState } from "./quickLogMaturityEvidenceRules";
import { buildManualSensorProvenance } from "./manualSensorProvenanceRules";
import { withQuickLogNoteMarker } from "./quickLogActivityRules";
import { assessWaterVolumeText } from "./quickLogWaterVolumeWarningRules";
import type { StructuredReadingKey } from "./quickLogStructuredReadingRules";
import type { QuickLogNoRecentSensorContext } from "./quickLogSnapshotAttachWindowRules";

export interface QuickLogV2SavePayload {
  p_target_type: "tent" | "plant";
  p_target_id: string;
  p_action: "water" | "note";
  p_volume_ml: number | null;
  p_note: string | null;
  p_temperature_c: number | null;
  p_humidity_pct: number | null;
  p_vpd_kpa: number | null;
  p_occurred_at: string | null;
  p_details?: Record<string, unknown> | null;
  /**
   * Canonical stage tag persisted onto the diary companion (audit fix #2).
   * Normalized client-side; the RPC soft-validates again and a non-null
   * stage earns the diary row even without structured details.
   */
  p_stage?: string | null;
  /**
   * Server-side idempotency key (8..200 chars). One key per logical
   * submission: retries of the same submission MUST reuse the key so
   * quicklog_save_manual dedupes instead of double-writing the diary.
   */
  p_idempotency_key: string;
}

export interface BuildQuickLogV2PayloadInput {
  resolved: ResolvedQuickLogV2Target;
  action: QuickLogV2Action;
  volumeMl: string;
  note: string;
  temperatureC: string;
  humidityPct: string;
  vpdKpa: string;
  occurredAt?: string | null;
  details?: Record<string, unknown> | null;
  /** Stage tag; normalized here — unknown/blank values are simply omitted. */
  stage?: string | null;
  idempotencyKey: string;
  /**
   * Companion photo/video selected on the sheet. Media is not part of the
   * RPC payload shape, but it counts as critical content for note saves so
   * an empty-note photo log can still persist after the empty-content gate.
   */
  hasCompanionMedia?: boolean;
  /** Optional maturity form; non-empty evidence also satisfies the content gate. */
  maturityEvidenceForm?: QuickLogMaturityEvidenceFormState | null;
  /**
   * Structured readings (soil temp, VWC, soil EC, CO2, PPFD) from
   * buildStructuredReadings, stored in details.manual_sensor_snapshot with
   * source "manual" (grower bug item 14). Non-empty readings are content.
   */
  structuredReadings?: Partial<Record<StructuredReadingKey, number>> | null;
  /**
   * Slice 1 pass-through of the log-time attach decision. The V2 sheet's
   * latest-snapshot read is slice 2; this builder only copies the result
   * onto `p_details` and does not choose a snapshot itself.
   * `attach` sets `details.sensor` and omits the marker. `none` sets
   * `details.sensor_context` and does not set `details.sensor`.
   */
  snapshotAttach?:
    | { kind: "attach"; sensor: Record<string, unknown> }
    | { kind: "none"; sensor_context: QuickLogNoRecentSensorContext }
    | null;
}

export type BuildResult =
  { ok: true; payload: QuickLogV2SavePayload } | { ok: false; reason: string };

function applySnapshotAttachPassThrough(
  details: Record<string, unknown> | null | undefined,
  snapshotAttach: BuildQuickLogV2PayloadInput["snapshotAttach"],
): Record<string, unknown> | null | undefined {
  if (snapshotAttach == null) return details;
  const next: Record<string, unknown> = { ...(details ?? {}) };
  if (snapshotAttach.kind === "attach") {
    delete next.sensor_context;
    next.sensor = snapshotAttach.sensor;
    return next;
  }
  if (snapshotAttach.kind === "none") {
    delete next.sensor;
    next.sensor_context = snapshotAttach.sensor_context;
    return next;
  }
  const _exhaustive: never = snapshotAttach;
  return _exhaustive;
}

function parseOptionalNumber(raw: string): number | null | "invalid" {
  const trimmed = raw?.trim?.() ?? "";
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return "invalid";
  return n;
}

export function buildQuickLogV2SavePayload(input: BuildQuickLogV2PayloadInput): BuildResult {
  const { resolved, action } = input;
  if (!resolved?.ok || !resolved.targetType || !resolved.targetId) {
    return { ok: false, reason: "target_unresolved" };
  }
  if ((action as string) === "photo") {
    // Photo saving is intentionally not wired through the RPC payload yet.
    // Surface the specific gate reason so the sheet can show the canonical
    // "photo saving not enabled" copy instead of a generic invalid-action.
    return { ok: false, reason: "photo_saving_not_enabled" };
  }
  if (action !== "water" && action !== "note") {
    return { ok: false, reason: "invalid_action" };
  }

  const idempotencyKey = (input.idempotencyKey ?? "").trim();
  if (idempotencyKey.length < 8 || idempotencyKey.length > 200) {
    return { ok: false, reason: "invalid_idempotency_key" };
  }

  let volume: number | null = null;
  if (action === "water") {
    // Same exact raw-text assessment as the Water form and legacy adapter: the
    // 50,000 ml ceiling is compared before Number() can round an entry such as
    // "50000.000000000001" down to an accepted 50000.
    const assessed = assessWaterVolumeText(input.volumeMl);
    if (assessed.status === "too_large") return { ok: false, reason: "volume_too_large" };
    if (assessed.status !== "valid") return { ok: false, reason: "invalid_volume" };
    volume = assessed.volumeMl;
  }

  const t = parseOptionalNumber(input.temperatureC);
  const h = parseOptionalNumber(input.humidityPct);
  const v = parseOptionalNumber(input.vpdKpa);
  if (t === "invalid" || h === "invalid" || v === "invalid") {
    return { ok: false, reason: "invalid_sensor_value" };
  }
  // Reconcile plausibility onto the single canonical band shared with v1 and
  // the server trigger (temperature -10..60°C, humidity 0..100, VPD 0..10 kPa;
  // null = not provided). Reusing the shared guards keeps a fat-fingered
  // temperature or a physically impossible VPD out of the permanent diary
  // entry, and stops this bound from drifting from the rest of the pipeline.
  if (!isTemperatureValid(t)) {
    return { ok: false, reason: "temperature_out_of_range" };
  }
  if (!isHumidityValid(h)) {
    return { ok: false, reason: "humidity_out_of_range" };
  }
  if (!isVpdValid(v)) {
    return { ok: false, reason: "vpd_out_of_range" };
  }

  const note = (input.note ?? "").trim();
  const structured =
    input.structuredReadings && Object.keys(input.structuredReadings).length > 0
      ? input.structuredReadings
      : null;
  const hasMaturityEvidence =
    structured != null ||
    input.details != null ||
    (input.maturityEvidenceForm != null && hasQuickLogMaturityEvidence(input.maturityEvidenceForm));
  if (
    isQuickLogV2CriticalContentMissing({
      action,
      note,
      temperatureC: input.temperatureC ?? "",
      humidityPct: input.humidityPct ?? "",
      vpdKpa: input.vpdKpa ?? "",
      hasPhoto: input.hasCompanionMedia === true,
      hasVideo: false,
      hasMaturityEvidence,
    })
  ) {
    return { ok: false, reason: "empty_content" };
  }

  // Metadata belongs to the existing diary companion. Do not duplicate the
  // measurements: the RPC already creates their environment event sibling.
  const withStructured: Record<string, unknown> | null | undefined = structured
    ? {
        ...input.details,
        manual_sensor_snapshot: {
          ...(input.details?.manual_sensor_snapshot as Record<string, unknown> | undefined),
          ...structured,
          source: "manual",
          captured_at: input.occurredAt ?? null,
        },
      }
    : input.details;
  const measuredDetails =
    t !== null || h !== null || v !== null || structured
      ? { ...withStructured, manual_provenance: buildManualSensorProvenance() }
      : withStructured;
  // A new note carries the note marker so saved entries can tell it from an
  // issue. Legacy environment-check envelopes keep their own identity.
  const markedDetails =
    action === "note" && !measuredDetails?.environment_check
      ? withQuickLogNoteMarker(measuredDetails)
      : measuredDetails;
  const details = applySnapshotAttachPassThrough(markedDetails, input.snapshotAttach);

  return {
    ok: true,
    payload: {
      p_target_type: resolved.targetType,
      p_target_id: resolved.targetId,
      p_action: action,
      p_volume_ml: volume,
      p_note: note === "" ? null : note,
      p_temperature_c: t,
      p_humidity_pct: h,
      p_vpd_kpa: v,
      p_occurred_at: input.occurredAt ?? null,
      ...(details ? { p_details: details } : {}),
      ...((): { p_stage?: string } => {
        const stage = normalizeQuickLogStage(input.stage ?? "");
        return stage ? { p_stage: stage } : {};
      })(),
      p_idempotency_key: idempotencyKey,
    },
  };
}
