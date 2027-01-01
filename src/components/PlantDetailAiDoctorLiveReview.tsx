/**
 * PlantDetailAiDoctorLiveReview — grower-initiated, gated AI Doctor review
 * entry point.
 *
 * Hard constraints:
 *  - Reuses the readiness gate for ordinary reviews. Insufficient current
 *    context stays blocked unless a separate pure rule finds enough
 *    sanitized CSV history for a limited historical review.
 *  - Historical eligibility never upgrades current-context readiness and
 *    always preserves the missing-current-reading caveat.
 *  - A successful review delegates one saved-session snapshot to the
 *    existing ownership-checked persistence helper. It never writes alerts,
 *    Action Queue rows, sensor readings, or device commands.
 *  - Failure / timeout / invalid render the same calm failure copy. A
 *    server missing-config failure renders an honest "unavailable" copy
 *    instead, because it is never a gap in the grower's context. Fail closed.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/lib/react-router-compat";
import { useQueryClient } from "@tanstack/react-query";
import { useTimelineMemory, TIMELINE_MEMORY_DEFAULT_LIMIT } from "@/hooks/useTimelineMemory";
import {
  evaluateAiDoctorContextFromSources,
  type AiDoctorContextPlantSource,
} from "@/lib/aiDoctorContextViewModel";
import type { AiDoctorContextReadiness } from "@/lib/aiDoctorContextRules";
import {
  AI_DOCTOR_REVIEW_PACKET_CSV_ROW_CAP,
  AI_DOCTOR_REVIEW_PACKET_ROOT_ZONE_CAP,
  type AiDoctorReviewRequestPacket,
} from "@/lib/aiDoctorReviewRequestPacket";
import { buildGuardedAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewPacketGuard";
import {
  AI_DOCTOR_CURRENT_SENSOR_ROW_CAP,
  AI_DOCTOR_CURRENT_SENSOR_SOURCES,
  AI_DOCTOR_MANUAL_SENSOR_SOURCES,
  classifyAiDoctorCurrentSensorEvidence,
  mergeAiDoctorCurrentSensorWindows,
} from "@/lib/aiDoctorCurrentSensorSnapshotRules";
import type { ReadinessCSignal } from "@/lib/aiDoctorReadinessSummaryRules";
import {
  diaryPhotoCandidatesFromTimeline,
  plantPhotoCountsForReadiness,
  readinessSensorFromReviewSnapshot,
} from "@/lib/aiDoctorReadinessEffectiveSensorRules";
import { useAiDoctorLiveReview } from "@/hooks/useAiDoctorLiveReview";
import {
  AI_DOCTOR_LIVE_REVIEW_STOP_COPY,
  AI_DOCTOR_LIVE_REVIEW_STOP_REFERENCE_LABEL,
  formatAiDoctorLiveReviewStopReference,
} from "@/lib/aiDoctorLiveReviewStopRules";
import {
  AI_DOCTOR_LIVE_REVIEW_CREDIT_COPY,
  AI_DOCTOR_LIVE_REVIEW_REFUSAL_COPY,
  AI_DOCTOR_LIVE_REVIEW_SAME_REQUEST_RETRY_COPY,
} from "@/lib/aiDoctorLiveReviewRefusalRules";
import AiDoctorReviewResultPreview from "@/components/AiDoctorReviewResultPreview";
import AiDoctorImportedHistoryDisclosurePanel from "@/components/AiDoctorImportedHistoryDisclosurePanel";

import AiCreditRemainingBadge from "@/components/AiCreditRemainingBadge";
import AiCreditLimitNotice from "@/components/AiCreditLimitNotice";
import AiDoctorLowCreditTopUp from "@/components/AiDoctorLowCreditTopUp";
import AiCreditServiceDegradedNotice from "@/components/AiCreditServiceDegradedNotice";
import PaywallCta from "@/components/PaywallCta";
import { useSensorReadingsByTents } from "@/hooks/use-sensor-readings";
import { useImportedSensorHistory } from "@/hooks/useImportedSensorHistory";
import { useRootZoneObservations } from "@/hooks/useRootZoneObservations";
import { isUuid } from "@/lib/isUuid";
import { aiDoctorSessionDetailPath, plantDetailPath } from "@/lib/routes";
import { buildPlantAiDoctorReviewPath } from "@/lib/aiDoctorEntryRules";
import { useMyEntitlements } from "@/hooks/useMyEntitlements";
import { buildAiCreditLimitNoticeViewModel } from "@/lib/aiCreditLimitNoticeViewModel";
import {
  AI_DOCTOR_LOW_CREDIT_SURFACE,
  buildAiDoctorLowCreditTopUpViewModel,
} from "@/lib/aiDoctorLowCreditTopUpViewModel";
import { trackFunnelEvent } from "@/lib/funnelAnalytics";
import type { Classification } from "@/lib/sensorSnapshotStatusContract";
import {
  buildAiDoctorReviewEvidenceAcceptance,
  type AiDoctorReviewEvidenceAcceptance,
} from "@/lib/aiDoctorReviewEvidenceReceiptRules";
import { evaluateAiDoctorReviewEligibility } from "@/lib/aiDoctorReviewEligibilityRules";
import {
  buildAiDoctorLiveReviewScopeKey,
  canRetryAiDoctorLiveReviewFailure,
  getAiDoctorLiveReviewVisibility,
  isAiDoctorServiceUnavailableFailure,
  type AiDoctorLiveReviewVisibilityResult,
} from "@/lib/aiDoctorLiveReviewRecoveryRules";
import { resolveAiDoctorImportedHistoryRecovery } from "@/lib/aiDoctorImportedHistoryRecoveryRules";
import { applyStageTargetSeverityToPacket } from "@/lib/aiDoctorPacketStageTargetRules";
import {
  AI_DOCTOR_POST_VALUE_UPGRADE_SURFACE,
  buildAiDoctorPostValueUpgradeViewModel,
} from "@/lib/aiDoctorPostValueUpgradeViewModel";

/** Stable empty-array identity so the packet memo does not churn. */
const NO_TENT_SENSOR_ROWS: never[] = [];
const NO_ROOT_ZONE_OBSERVATIONS: never[] = [];

export const AI_DOCTOR_LIVE_REVIEW_LOADING_COPY = "Preparing cautious AI Doctor review…";
export const AI_DOCTOR_LIVE_REVIEW_FAILURE_COPY =
  "AI Doctor review could not be safely displayed. Add more context or try again later.";
export const AI_DOCTOR_LIVE_REVIEW_UNAVAILABLE_COPY =
  "AI Doctor is unavailable right now because of a problem on Verdant's side, not your plant's context. No AI credit was used. Try again later.";
export const AI_DOCTOR_LIVE_REVIEW_STALE_EVIDENCE_NOTE_COPY =
  "This review used evidence that was current when it started.";
export const AI_DOCTOR_LIVE_REVIEW_STALE_EVIDENCE_RETRY_BLOCK_COPY =
  "Evidence is older than 7 days. Capture a fresh reading to retry.";
export const AI_DOCTOR_LIVE_REVIEW_UNKNOWN_EVIDENCE_RETRY_BLOCK_COPY =
  "Evidence freshness could not be established. Capture a fresh reading to retry.";
export const AI_DOCTOR_LIVE_REVIEW_PARTIAL_COPY =
  "Context is partial — review may have limited confidence.";
export const AI_DOCTOR_LIVE_REVIEW_STRONG_COPY = "Context is strong enough for a cautious review.";
export const AI_DOCTOR_LIVE_REVIEW_HISTORICAL_COPY =
  "Historical review only — this is imported CSV history, not live telemetry. It may show patterns, but it cannot establish current conditions.";
export const AI_DOCTOR_LIVE_REVIEW_VALIDATED_LABEL = "Validated AI Doctor review.";
export const AI_DOCTOR_LIVE_REVIEW_START_LABEL = "Run cautious AI Doctor review";
export const AI_DOCTOR_LIVE_REVIEW_RETRY_LABEL = "Try once more";
export const AI_DOCTOR_IMPORTED_HISTORY_LOAD_FAILED_COPY =
  "Verdant couldn’t load this tent’s imported sensor history. Retry, or continue without it. Continuing means AI Doctor will not use that historical sensor evidence.";
export const AI_DOCTOR_IMPORTED_HISTORY_OMITTED_COPY =
  "This AI Doctor review is proceeding without imported sensor history and may have less context.";
export const AI_DOCTOR_IMPORTED_HISTORY_INSUFFICIENT_COPY =
  "The remaining context is not enough to run AI Doctor while imported sensor history is unavailable.";
export const AI_DOCTOR_IMPORTED_HISTORY_RETRY_LABEL = "Retry imported history";
export const AI_DOCTOR_IMPORTED_HISTORY_CONTINUE_LABEL = "Continue without history";
export const AI_DOCTOR_ROOT_ZONE_HISTORY_LOAD_FAILED_COPY =
  "Verdant couldn’t load this plant’s recent watering and feeding measurements. Retry, or continue without them. Continuing means AI Doctor will not use that root-zone history.";
export const AI_DOCTOR_ROOT_ZONE_HISTORY_OMITTED_COPY =
  "This AI Doctor review is proceeding without recent root-zone history and may have less context.";
export const AI_DOCTOR_ROOT_ZONE_HISTORY_RETRY_LABEL = "Retry root-zone history";
export const AI_DOCTOR_ROOT_ZONE_HISTORY_CONTINUE_LABEL = "Continue without root-zone history";
export const AI_DOCTOR_HISTORY_SAVING_COPY = "Saving this review to AI Doctor history…";
export const AI_DOCTOR_HISTORY_SAVED_COPY = "Saved to AI Doctor history.";
export const AI_DOCTOR_HISTORY_SAVE_FAILED_COPY =
  "Review shown, but it could not be saved to history. Your result is still available below.";
export const AI_DOCTOR_HISTORY_SAVE_SKIPPED_COPY =
  "Review shown, but it could not be linked to history because grow context is missing.";

export interface PlantDetailAiDoctorLiveReviewProps {
  plantId: string;
  plant: (AiDoctorContextPlantSource & { potSize?: string | null }) | null;
  /** Scope IDs used to write the AI Doctor sensor evidence audit row. */
  growId?: string | null;
  tentId?: string | null;
  /** Test seam: override edge invoke. */
  invoke?: Parameters<typeof useAiDoctorLiveReview>[0]["invoke"];
  /** Test seam: override audit persist. */
  persist?: Parameters<typeof useAiDoctorLiveReview>[0]["persist"];
  /** Test seam: pre-resolved sensor classification (otherwise read live). */
  sensorClassificationOverride?: Classification | null;
  /** Optional: reports start-blocking state, eligibility and context to a readiness summary. */
  onReadinessSignal?: (signal: ReadinessCSignal) => void;
  /**
   * Optional: hides the pre-start confidence line when a parent readiness summary
   * already states the verdict. Once a review has started, the line renders as before.
   */
  hidePreStartConfidenceCopy?: boolean;
}

export default function PlantDetailAiDoctorLiveReview({
  ...props
}: PlantDetailAiDoctorLiveReviewProps) {
  const scopeKey = buildAiDoctorLiveReviewScopeKey(props.plantId, props.tentId, props.growId);
  return <PlantDetailAiDoctorLiveReviewScope key={scopeKey} {...props} />;
}

interface AcceptedAiDoctorReviewRequest {
  scopeKey: string;
  acceptedAtMs: number;
  packet: AiDoctorReviewRequestPacket;
  sensorClassification: Classification | null;
  evidenceAcceptance: AiDoctorReviewEvidenceAcceptance;
  mode: "standard" | "historical_review";
  readiness: AiDoctorContextReadiness;
  includedRootZoneHistory: boolean;
  confidenceCopy: string;
  omittedImportedHistory: boolean;
  omittedRootZoneHistory: boolean;
}

function PlantDetailAiDoctorLiveReviewScope({
  plantId,
  plant,
  growId,
  tentId,
  invoke,
  persist,
  sensorClassificationOverride,
  onReadinessSignal,
  hidePreStartConfidenceCopy = false,
}: PlantDetailAiDoctorLiveReviewProps) {
  const historicalStartTrackedRef = useRef(false);
  const reviewStartTrackedRef = useRef(false);
  const acceptedReviewModeRef = useRef<"standard" | "historical_review" | null>(null);
  const trackedResultRef = useRef<unknown>(null);
  const trackedSessionIdRef = useRef<string | null>(null);
  const trackedPostValuePaywallResultRef = useRef<unknown>(null);
  const trackedLowCreditResultRef = useRef<unknown>(null);
  const pendingAcceptedReviewStartRef = useRef<string | null>(null);
  const historyScopeKey = buildAiDoctorLiveReviewScopeKey(plantId, tentId, growId);
  const [historyOmissionScope, setHistoryOmissionScope] = useState<string | null>(null);
  const [rootZoneOmissionScope, setRootZoneOmissionScope] = useState<string | null>(null);
  const [acceptedReviewRequest, setAcceptedReviewRequest] =
    useState<AcceptedAiDoctorReviewRequest | null>(null);
  const [retryBlockedReason, setRetryBlockedReason] =
    useState<AiDoctorLiveReviewVisibilityResult["retryBlockedReason"]>(null);
  const [, setContextRevision] = useState(0);
  const historyOmissionAcknowledged = historyOmissionScope === historyScopeKey;
  const rootZoneOmissionAcknowledged = rootZoneOmissionScope === historyScopeKey;
  const queryClient = useQueryClient();
  useEffect(() => {
    historicalStartTrackedRef.current = false;
    reviewStartTrackedRef.current = false;
    acceptedReviewModeRef.current = null;
    trackedResultRef.current = null;
    trackedSessionIdRef.current = null;
    trackedPostValuePaywallResultRef.current = null;
    pendingAcceptedReviewStartRef.current = null;
  }, [growId, plantId, tentId]);
  const { items: evidenceItems } = useTimelineMemory(
    { kind: "plant", plantId, tentId },
    TIMELINE_MEMORY_DEFAULT_LIMIT,
  );
  const rootZoneScope =
    isUuid(plantId) && isUuid(tentId) && isUuid(growId)
      ? ({ kind: "plant_context", plantId, tentId, growId } as const)
      : isUuid(plantId)
        ? ({ kind: "plant", plantId } as const)
        : null;
  const rootZoneHistory = useRootZoneObservations(
    rootZoneScope,
    AI_DOCTOR_REVIEW_PACKET_ROOT_ZONE_CAP,
  );
  const queryRootZoneRecovery = resolveAiDoctorImportedHistoryRecovery({
    hasTentScope: rootZoneScope !== null,
    isFetching: rootZoneHistory.isFetching,
    isError: rootZoneHistory.isError,
    omissionAcknowledged: rootZoneOmissionAcknowledged,
  });
  const queryRootZoneObservations =
    queryRootZoneRecovery.state === "ready"
      ? rootZoneHistory.observations
      : NO_ROOT_ZONE_OBSERVATIONS;
  // Dedicated bounded imported-history read. It filters permitted CSV source
  // identities before the cap and orders by historical `captured_at`, so the
  // AI packet receives the newest observations rather than newest imports.
  const importedHistory = useImportedSensorHistory(
    isUuid(tentId) ? tentId : null,
    AI_DOCTOR_REVIEW_PACKET_CSV_ROW_CAP,
  );
  const queryHistoryRecovery = resolveAiDoctorImportedHistoryRecovery({
    hasTentScope: isUuid(tentId),
    isFetching: importedHistory.isFetching,
    isError: importedHistory.isError,
    omissionAcknowledged: historyOmissionAcknowledged,
  });
  // TanStack Query may retain cached data after a failed refetch. Only a
  // settled, successful read is authoritative for a new request; loading,
  // failed, and explicitly omitted history all contribute zero rows.
  const queryTentSensorRows =
    isUuid(tentId) && queryHistoryRecovery.state === "ready" && !queryHistoryRecovery.blocksReview
      ? (importedHistory.data ?? NO_TENT_SENSOR_ROWS)
      : NO_TENT_SENSOR_ROWS;
  // Separate bounded current-source read. Keeping it distinct from the CSV
  // query prevents a high-frequency current stream from crowding history
  // out, and prevents historical rows from being mistaken for the latest
  // live/manual snapshot.
  const tentIds = isUuid(tentId) ? [tentId] : [];
  const mixedWindow = useSensorReadingsByTents(
    tentIds,
    AI_DOCTOR_CURRENT_SENSOR_ROW_CAP,
    AI_DOCTOR_CURRENT_SENSOR_SOURCES,
  );
  const manualWindow = useSensorReadingsByTents(
    tentIds,
    AI_DOCTOR_CURRENT_SENSOR_ROW_CAP,
    AI_DOCTOR_MANUAL_SENSOR_SOURCES,
  );
  const mixedStatus = isUuid(tentId) ? (mixedWindow.statusByTent[tentId] ?? "loading") : "success";
  const manualStatus = isUuid(tentId)
    ? (manualWindow.statusByTent[tentId] ?? "loading")
    : "success";
  const mixedFailed = mixedStatus === "error" || mixedStatus === "refresh_error";
  const manualFailed = manualStatus === "error" || manualStatus === "refresh_error";
  const mixedRows =
    tentId && !mixedFailed
      ? (mixedWindow.byTent[tentId] ?? NO_TENT_SENSOR_ROWS)
      : NO_TENT_SENSOR_ROWS;
  const manualRows =
    tentId && !manualFailed
      ? (manualWindow.byTent[tentId] ?? NO_TENT_SENSOR_ROWS)
      : NO_TENT_SENSOR_ROWS;
  const currentSensorRows = mergeAiDoctorCurrentSensorWindows(mixedRows, manualRows);
  const currentSensorPending = mixedStatus === "loading" || manualStatus === "loading";
  const sensorContextBlocked =
    currentSensorPending || queryHistoryRecovery.blocksReview || queryRootZoneRecovery.blocksReview;

  const evaluateContext = useCallback(
    (now?: number) => {
      const nowMs = typeof now === "number" && Number.isFinite(now) ? now : Date.now();
      const profilePhoto =
        plant?.hasPlantPhoto === true ||
        (typeof plant?.photo === "string" && plant.photo.trim().length > 0);
      const reviewPlant = plant
        ? {
            ...plant,
            hasPlantPhoto: plantPhotoCountsForReadiness({
              hasProfilePhoto: profilePhoto,
              plantId: plant.id ?? plantId,
              photos: diaryPhotoCandidatesFromTimeline(evidenceItems),
              nowMs,
            }),
          }
        : plant;
      return evaluateAiDoctorContextFromSources({
        plant: reviewPlant,
        timelineItems: evidenceItems,
        rootZoneObservations: queryRootZoneObservations,
        currentSensorRows,
        tentId,
        now: nowMs,
      });
    },
    [plant, plantId, evidenceItems, queryRootZoneObservations, currentSensorRows, tentId],
  );
  const context = evaluateContext();

  // Row-level, provenance-aware classification. The ingest audit only knows
  // counts/source transport and cannot distinguish a UI test packet from a
  // physical sensor, so it must never grant healthy evidence here.
  const sensorClassification = useMemo<Classification | null>(() => {
    if (sensorClassificationOverride !== undefined) {
      return sensorClassificationOverride;
    }
    return classifyAiDoctorCurrentSensorEvidence(currentSensorRows);
  }, [currentSensorRows, sensorClassificationOverride]);

  // Build the bounded, sanitized candidate before eligibility is resolved so
  // the gate inspects the exact imported-history summary that would reach the
  // server. The start handler builds it once more with click-time freshness,
  // so a tab left open cannot silently preserve an out-of-date sensor state.
  const buildReviewPacket = useCallback(
    (classification: Classification | null, now?: Date, reviewContext = context) =>
      // Grade the current reading against the plant's own stage targets so
      // an out-of-target reading never reaches the model as "ok" (BUG-008).
      applyStageTargetSeverityToPacket(
        buildGuardedAiDoctorReviewRequestPacket({
          plant,
          timelineItems: evidenceItems,
          context: reviewContext,
          csvHistoryRows: queryTentSensorRows,
          currentSensorRows,
          rootZoneObservations: queryRootZoneObservations,
          now,
        }),
      ),
    [
      plant,
      evidenceItems,
      context,
      queryTentSensorRows,
      currentSensorRows,
      queryRootZoneObservations,
    ],
  );
  const candidatePacket = useMemo(
    () => buildReviewPacket(sensorClassification),
    [buildReviewPacket, sensorClassification],
  );
  const eligibility = useMemo(
    () =>
      evaluateAiDoctorReviewEligibility({
        context,
        hasPlantProfile: plant !== null,
        importedHistory: candidatePacket.imported_sensor_history,
        historicalRows: queryTentSensorRows,
        missingLiveSensorReadings: candidatePacket.missingLiveSensorReadings === true,
      }),
    [
      candidatePacket.imported_sensor_history,
      candidatePacket.missingLiveSensorReadings,
      context,
      plant,
      queryTentSensorRows,
    ],
  );
  const allowed = eligibility.allowed;
  const packet = allowed ? candidatePacket : null;
  const candidateConfidenceCopy = !allowed
    ? AI_DOCTOR_IMPORTED_HISTORY_INSUFFICIENT_COPY
    : eligibility.mode === "historical_review"
      ? AI_DOCTOR_LIVE_REVIEW_HISTORICAL_COPY
      : context.readiness === "partial"
        ? AI_DOCTOR_LIVE_REVIEW_PARTIAL_COPY
        : AI_DOCTOR_LIVE_REVIEW_STRONG_COPY;

  // Once the grower starts a logical review, its packet and evidence decision
  // are immutable. Background query changes cannot silently add/remove CSV
  // context from a manual retry.
  const activeReviewRequest =
    acceptedReviewRequest?.scopeKey === historyScopeKey ? acceptedReviewRequest : null;

  const readinessSignalSnapshot = useMemo(
    () =>
      readinessSensorFromReviewSnapshot(
        candidatePacket.recentSensorSnapshot,
        candidatePacket.recentSensorSnapshotAnnotation,
        { tentId, plantId },
        Date.now(),
      ),
    [
      candidatePacket.recentSensorSnapshot,
      candidatePacket.recentSensorSnapshotAnnotation,
      tentId,
      plantId,
    ],
  );
  const readinessSignalHold: ReadinessCSignal["hold"] = currentSensorPending
    ? "pending"
    : queryHistoryRecovery.blocksReview || queryRootZoneRecovery.blocksReview
      ? "recovery"
      : "none";
  const readinessSignalMissingKey = context.missing.join("|");
  const readinessSignalSource = readinessSignalSnapshot?.source ?? null;
  const readinessSignalCapturedAt = readinessSignalSnapshot?.capturedAt ?? null;
  const readinessSignalStale = readinessSignalSnapshot?.stale ?? null;
  const readinessSignalSeverity = readinessSignalSnapshot?.severity ?? null;
  const readinessSignalTrust = readinessSignalSnapshot?.trust ?? null;
  const readinessSignalCardLine = readinessSignalSnapshot?.cardLine ?? null;
  const readinessSignalHasSensor = readinessSignalSnapshot !== null;
  useEffect(() => {
    if (!onReadinessSignal) return;
    onReadinessSignal({
      hold: readinessSignalHold,
      gate: eligibility.mode,
      ctx: context.readiness,
      missing: readinessSignalMissingKey ? readinessSignalMissingKey.split("|") : [],
      sensor: readinessSignalHasSensor
        ? {
            source: readinessSignalSource,
            capturedAt: readinessSignalCapturedAt,
            stale: readinessSignalStale,
            severity: readinessSignalSeverity,
            trust: readinessSignalTrust,
            cardLine: readinessSignalCardLine,
          }
        : null,
    });
  }, [
    onReadinessSignal,
    readinessSignalHold,
    eligibility.mode,
    context.readiness,
    readinessSignalMissingKey,
    readinessSignalSource,
    readinessSignalCapturedAt,
    readinessSignalStale,
    readinessSignalSeverity,
    readinessSignalTrust,
    readinessSignalCardLine,
    readinessSignalHasSensor,
  ]);
  const buildEvidenceAcceptanceForPacket = useCallback(
    (reviewPacket: AiDoctorReviewRequestPacket, reviewMode: "standard" | "historical_review") =>
      buildAiDoctorReviewEvidenceAcceptance({
        reviewMode,
        importedHistory: {
          hasTentScope: isUuid(tentId),
          included: reviewPacket.imported_sensor_history !== null,
          omittedByChoice: queryHistoryRecovery.state === "omitted_by_choice",
        },
        rootZoneHistory: {
          scope:
            rootZoneScope?.kind === "plant_context"
              ? "plant_and_shared_tent"
              : rootZoneScope?.kind === "plant"
                ? "plant_only"
                : "not_scoped",
          included: (reviewPacket.recentRootZoneObservations?.length ?? 0) > 0,
          omittedByChoice: queryRootZoneRecovery.state === "omitted_by_choice",
        },
      }),
    [queryHistoryRecovery.state, queryRootZoneRecovery.state, rootZoneScope?.kind, tentId],
  );
  const candidateEvidenceAcceptance = useMemo(
    () =>
      buildEvidenceAcceptanceForPacket(
        candidatePacket,
        eligibility.mode === "historical_review" ? "historical_review" : "standard",
      ),
    [buildEvidenceAcceptanceForPacket, candidatePacket, eligibility.mode],
  );

  const historyRecovery = activeReviewRequest
    ? {
        state: activeReviewRequest.omittedImportedHistory
          ? ("omitted_by_choice" as const)
          : ("ready" as const),
        blocksReview: false,
        showsRecovery: activeReviewRequest.omittedImportedHistory,
      }
    : queryHistoryRecovery;
  const rootZoneRecovery = activeReviewRequest
    ? {
        state: activeReviewRequest.omittedRootZoneHistory
          ? ("omitted_by_choice" as const)
          : ("ready" as const),
        blocksReview: false,
        showsRecovery: activeReviewRequest.omittedRootZoneHistory,
      }
    : queryRootZoneRecovery;

  const handlePersisted = useCallback(
    (_sessionId: string) => {
      void queryClient.invalidateQueries({ queryKey: ["ai_doctor_sessions"] });
      void queryClient.invalidateQueries({ queryKey: ["timeline_memory"] });
    },
    [queryClient],
  );

  const review = useAiDoctorLiveReview({
    enabled: activeReviewRequest !== null || (allowed && !sensorContextBlocked),
    packet: activeReviewRequest?.packet ?? packet,
    invoke,
    growId: growId ?? null,
    tentId: tentId ?? null,
    plantId,
    sensorClassification: activeReviewRequest
      ? activeReviewRequest.sensorClassification
      : sensorClassification,
    evidenceAcceptance: activeReviewRequest
      ? activeReviewRequest.evidenceAcceptance
      : candidateEvidenceAcceptance,
    persist,
    onPersisted: handlePersisted,
  });
  const { start: startReview, status: reviewStatus } = review;
  // Start only after React has committed the accepted request. This makes the
  // initial provider call use the exact frozen packet rather than the previous
  // render’s candidate, and remains idempotent under StrictMode effects.
  useEffect(() => {
    if (
      pendingAcceptedReviewStartRef.current !== historyScopeKey ||
      activeReviewRequest === null ||
      reviewStatus !== "idle"
    ) {
      return;
    }
    pendingAcceptedReviewStartRef.current = null;
    startReview();
  }, [activeReviewRequest, historyScopeKey, reviewStatus, startReview]);

  const {
    entitlement,
    loading: entitlementLoading,
    lookupFailed: entitlementLookupFailed,
  } = useMyEntitlements();
  const canRetryReview = canRetryAiDoctorLiveReviewFailure(review.reason);
  // Keep the start gate on current time. Accepted visibility also checks the
  // current sources at acceptance time, so aging alone cannot hide a review.
  // Real source removal still revokes ordinary context; newly valid current
  // context and the existing historical/omission/root-zone exceptions remain.
  const activeReviewAcceptedContext = useMemo(
    () => (activeReviewRequest ? evaluateContext(activeReviewRequest.acceptedAtMs) : null),
    [activeReviewRequest, evaluateContext],
  );
  const activeReviewEligibility = useMemo(
    () =>
      activeReviewRequest && activeReviewAcceptedContext
        ? evaluateAiDoctorReviewEligibility({
            context: activeReviewAcceptedContext,
            hasPlantProfile: plant !== null,
            importedHistory: candidatePacket.imported_sensor_history,
            historicalRows: queryTentSensorRows,
            missingLiveSensorReadings: candidatePacket.missingLiveSensorReadings === true,
          })
        : null,
    [
      activeReviewAcceptedContext,
      activeReviewRequest,
      candidatePacket.imported_sensor_history,
      candidatePacket.missingLiveSensorReadings,
      plant,
      queryTentSensorRows,
    ],
  );
  const activeReviewVisibilityNow = Date.now();
  const activeReviewVisibility = useMemo(
    () =>
      activeReviewRequest
        ? getAiDoctorLiveReviewVisibility({
            allowed,
            acceptedEligibilityAllowed: activeReviewEligibility?.allowed === true,
            mode: activeReviewRequest.mode,
            omittedImportedHistory: activeReviewRequest.omittedImportedHistory,
            omittedRootZoneHistory: activeReviewRequest.omittedRootZoneHistory,
            includedRootZoneHistory: activeReviewRequest.includedRootZoneHistory,
            rootZoneBlocksReview: queryRootZoneRecovery.blocksReview,
            evidenceCapturedAt: activeReviewRequest.packet.recentSensorSnapshot?.capturedAt ?? null,
            now: activeReviewVisibilityNow,
          })
        : {
            visible: false,
            retryBlockedReason: null,
            showsStaleEvidenceNote: false,
          },
    [
      activeReviewRequest,
      activeReviewEligibility?.allowed,
      activeReviewVisibilityNow,
      allowed,
      queryRootZoneRecovery.blocksReview,
    ],
  );
  const activeReviewVisible = activeReviewVisibility.visible;

  // If a background/refocus refetch succeeds before the grower starts, the
  // earlier omission choice is no longer relevant. Once a review has begun,
  // retain the disclosure because that request packet was already frozen.
  useEffect(() => {
    if (
      !importedHistory.isError &&
      review.status === "idle" &&
      historyOmissionScope === historyScopeKey
    ) {
      setHistoryOmissionScope(null);
    }
  }, [historyOmissionScope, historyScopeKey, importedHistory.isError, review.status]);

  useEffect(() => {
    if (
      !rootZoneHistory.isError &&
      review.status === "idle" &&
      rootZoneOmissionScope === historyScopeKey
    ) {
      setRootZoneOmissionScope(null);
    }
  }, [historyScopeKey, review.status, rootZoneHistory.isError, rootZoneOmissionScope]);
  useEffect(() => {
    if (retryBlockedReason === null) return;
    if (
      review.status !== "error" ||
      activeReviewVisibility.retryBlockedReason !== retryBlockedReason
    ) {
      setRetryBlockedReason(null);
    }
  }, [activeReviewVisibility.retryBlockedReason, retryBlockedReason, review.status]);

  // Credit denials have no newly saved result, so they return to the same
  // plant-scoped reviewer. The post-value handoff below uses the durable
  // session route instead, preserving the exact result that earned the click.
  const reviewReturnTo = useMemo(
    () =>
      buildPlantAiDoctorReviewPath({ plantId, tentId: tentId ?? null }) ?? plantDetailPath(plantId),
    [plantId, tentId],
  );
  const savedSessionReturnTo =
    review.persistence.status === "saved"
      ? aiDoctorSessionDetailPath(review.persistence.sessionId)
      : null;

  // Paid low-balance top-up. Mutually exclusive with the Free upgrade below by
  // construction: that one requires effectivePlanId === "free", this one
  // requires paid billing provenance via creditPackPurchaseEligible.
  const lowCreditTopUp = useMemo(
    () =>
      buildAiDoctorLowCreditTopUpViewModel({
        credit: review.creditRemaining,
        viewerEntitlement: entitlement,
        entitlementLoading,
        durableSessionSaved: review.persistence.status === "saved",
        returnTo: savedSessionReturnTo,
      }),
    [
      entitlement,
      entitlementLoading,
      review.creditRemaining,
      review.persistence.status,
      savedSessionReturnTo,
    ],
  );

  const postValueUpgrade = useMemo(
    () =>
      buildAiDoctorPostValueUpgradeViewModel({
        credit: review.creditRemaining,
        viewerEntitlement: entitlement,
        entitlementLoading,
        durableSessionSaved: review.persistence.status === "saved",
        returnTo: savedSessionReturnTo,
      }),
    [
      entitlement,
      entitlementLoading,
      review.creditRemaining,
      review.persistence.status,
      savedSessionReturnTo,
    ],
  );

  // Keep funnel tracking aligned with the notice's server-plan + defensive
  // entitlement rules. Paid, founder, and unknown denials must never register
  // as an upgrade opportunity.
  const creditNoticeKind = useMemo(() => {
    if (review.status !== "error" || review.reason !== "credit_denied" || !review.credit) {
      return null;
    }

    return buildAiCreditLimitNoticeViewModel({
      credit: review.credit,
      surface: "doctor",
      returnTo: reviewReturnTo,
      viewerEntitlement: entitlement,
      viewerEntitlementVerified: !entitlementLookupFailed,
    }).kind;
  }, [
    entitlement,
    entitlementLookupFailed,
    review.credit,
    review.reason,
    review.status,
    reviewReturnTo,
  ]);

  useEffect(() => {
    if (creditNoticeKind === "upsell") {
      trackFunnelEvent("paywall_viewed", { surface: "ai_doctor_limit" });
    }
  }, [creditNoticeKind]);

  // Top-up impression. "wait" is exactly the branch that renders the pack
  // link — the view model sets packHref unconditionally there — so this
  // counts CTAs actually shown, not denials in general. Kept separate from
  // paywall_viewed above because this viewer already pays; counting them as
  // an upgrade impression would inflate the upgrade funnel.
  useEffect(() => {
    if (creditNoticeKind === "wait") {
      trackFunnelEvent("credit_pack_cta_viewed", { surface: "ai_doctor_limit" });
    }
  }, [creditNoticeKind]);

  const handleBuyCreditsClick = useCallback(() => {
    trackFunnelEvent("credit_pack_cta_clicked", { surface: "ai_doctor_limit" });
  }, []);

  // This is intentionally an explicit CTA-intent marker, not a checkout or
  // entitlement signal. AiCreditLimitNotice attaches it only to the Free
  // denial's rendered pricing CTA; paid/founder/unknown notices have no CTA.
  const handleCreditLimitPlansClick = useCallback(() => {
    trackFunnelEvent("paywall_cta_clicked", { surface: "ai_doctor_limit" });
  }, []);

  const handlePostValuePlansClick = useCallback(() => {
    trackFunnelEvent("paywall_cta_clicked", {
      surface: AI_DOCTOR_POST_VALUE_UPGRADE_SURFACE,
    });
  }, []);

  useEffect(() => {
    // These events describe value the grower can actually see. If eligibility
    // disappears while the request is in flight, the component renders
    // nothing and neither the result nor durable-save milestone is counted.
    if (!activeReviewVisible || review.status !== "result" || !review.result) return;
    const surface = acceptedReviewModeRef.current;
    if (!surface) return;
    if (trackedResultRef.current !== review.result) {
      trackedResultRef.current = review.result;
      trackFunnelEvent("ai_doctor_result_received", { surface });
    }

    // Persistence can resolve in the same microtask turn as the model result.
    // Emit from this post-render effect so saved can never precede result.
    if (
      review.persistence.status === "saved" &&
      trackedSessionIdRef.current !== review.persistence.sessionId
    ) {
      trackedSessionIdRef.current = review.persistence.sessionId;
      trackFunnelEvent("ai_doctor_session_saved", { surface });
    }
  }, [activeReviewVisible, review.persistence, review.result, review.status]);

  useEffect(() => {
    // Value must be visible and durably saved before a conversion impression.
    // This effect is declared after the result/session milestone effect above,
    // preserving result -> saved -> paywall ordering even when persistence and
    // the provider result settle in the same render turn.
    if (
      !activeReviewVisible ||
      review.status !== "result" ||
      !review.result ||
      !postValueUpgrade.visible
    ) {
      return;
    }
    if (trackedPostValuePaywallResultRef.current === review.result) return;
    trackedPostValuePaywallResultRef.current = review.result;
    trackFunnelEvent("paywall_viewed", {
      surface: AI_DOCTOR_POST_VALUE_UPGRADE_SURFACE,
    });
  }, [activeReviewVisible, postValueUpgrade.visible, review.result, review.status]);

  useEffect(() => {
    // The paid counterpart, emitted from the PARENT for the same reason the
    // impression above is: React runs child effects before parent ones, so an
    // effect inside AiDoctorLowCreditTopUp would fire before
    // ai_doctor_result_received / ai_doctor_session_saved and report the offer
    // as preceding the value that earns it. Declared after both milestone
    // effects, so the ordering holds even when result and persistence settle
    // in the same render turn.
    if (!activeReviewVisible || review.status !== "result" || !review.result) return;
    if (!lowCreditTopUp.visible) return;
    if (trackedLowCreditResultRef.current === review.result) return;
    trackedLowCreditResultRef.current = review.result;
    trackFunnelEvent("credit_pack_cta_viewed", { surface: AI_DOCTOR_LOW_CREDIT_SURFACE });
  }, [activeReviewVisible, lowCreditTopUp.visible, review.result, review.status]);

  // Credit-gate freshness: a review attempt CONCLUDING is the moment credit
  // state may have changed — a credited result consumes allowance, a failed
  // model call appends a refund row, and a denial reveals exhaustion the
  // pre-flight read missed. Keyed on the status transition rather than on
  // persistence (which is optional and can fail independently of the spend)
  // so the tent-alerts doctor-CTA gate never serves a stale answer after
  // any of those outcomes.
  const prevCreditGateReviewStatusRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevCreditGateReviewStatusRef.current;
    prevCreditGateReviewStatusRef.current = review.status;
    if (review.status === prev) return;
    if (review.status !== "result" && review.status !== "error") return;
    void queryClient.invalidateQueries({ queryKey: ["ai_credit_gate_reads"] });
  }, [queryClient, review.status]);

  const showHistoryOmission = historyRecovery.state === "omitted_by_choice";
  const showHistoryRecovery = historyRecovery.state === "decision_required" || showHistoryOmission;
  const showRootZoneOmission = rootZoneRecovery.state === "omitted_by_choice";
  const showRootZoneRecovery =
    rootZoneRecovery.state === "decision_required" || showRootZoneOmission;
  const showReviewAction = activeReviewRequest
    ? review.status === "error" && canRetryReview && retryBlockedReason === null
    : allowed &&
      historyRecovery.state !== "decision_required" &&
      rootZoneRecovery.state !== "decision_required" &&
      review.status === "idle";
  const liveReviewFailureCopy =
    retryBlockedReason === "stale-evidence"
      ? AI_DOCTOR_LIVE_REVIEW_STALE_EVIDENCE_RETRY_BLOCK_COPY
      : retryBlockedReason === "unknown-evidence-freshness"
        ? AI_DOCTOR_LIVE_REVIEW_UNKNOWN_EVIDENCE_RETRY_BLOCK_COPY
        : isAiDoctorServiceUnavailableFailure(review.reason)
          ? AI_DOCTOR_LIVE_REVIEW_UNAVAILABLE_COPY
          : review.stop
            ? AI_DOCTOR_LIVE_REVIEW_STOP_COPY[review.stop.stage]
            : review.refusal?.kind
              ? AI_DOCTOR_LIVE_REVIEW_REFUSAL_COPY[review.refusal.kind]
              : AI_DOCTOR_LIVE_REVIEW_FAILURE_COPY;
  // The stop reference is shown only with its own stop copy, never under the
  // stale-evidence or service-unavailable copy that outranks it.
  const liveReviewStopReference =
    retryBlockedReason === null &&
    !isAiDoctorServiceUnavailableFailure(review.reason) &&
    review.stop
      ? formatAiDoctorLiveReviewStopReference(review.stop)
      : null;
  const liveReviewSupportReference =
    liveReviewStopReference ??
    (retryBlockedReason === null ? (review.refusal?.reference ?? null) : null);
  // The credit line states only what the response proves. "Same request" is
  // promised only while the retry button that reuses the request is shown.
  const liveReviewCreditCopy = review.refusal
    ? review.refusal.credit === "same_request_on_retry" && showReviewAction
      ? `${AI_DOCTOR_LIVE_REVIEW_CREDIT_COPY.same_request_on_retry} ${AI_DOCTOR_LIVE_REVIEW_SAME_REQUEST_RETRY_COPY}`
      : AI_DOCTOR_LIVE_REVIEW_CREDIT_COPY[review.refusal.credit]
    : null;

  if (!allowed && !showHistoryRecovery && !showRootZoneRecovery && !activeReviewVisible)
    return null;

  const handleRetryImportedHistory = () => {
    setHistoryOmissionScope(null);
    void importedHistory.refetch();
  };

  const handleContinueWithoutImportedHistory = () => {
    setHistoryOmissionScope(historyScopeKey);
  };

  const handleRetryRootZoneHistory = () => {
    setRootZoneOmissionScope(null);
    void rootZoneHistory.refetch();
  };

  const handleContinueWithoutRootZoneHistory = () => {
    setRootZoneOmissionScope(historyScopeKey);
  };

  const handleInitialStart = () => {
    if (!review.canStart) return;
    if (!packet || pendingAcceptedReviewStartRef.current === historyScopeKey) return;
    setRetryBlockedReason(null);

    const acceptedAt = new Date();
    const acceptedContext = evaluateContext(acceptedAt.getTime());
    const acceptedSensorClassification =
      sensorClassificationOverride !== undefined
        ? sensorClassificationOverride
        : classifyAiDoctorCurrentSensorEvidence(currentSensorRows, { now: acceptedAt });
    const acceptedPacket = buildReviewPacket(
      acceptedSensorClassification,
      acceptedAt,
      acceptedContext,
    );
    const acceptedEligibility = evaluateAiDoctorReviewEligibility({
      context: acceptedContext,
      hasPlantProfile: plant !== null,
      importedHistory: acceptedPacket.imported_sensor_history,
      historicalRows: queryTentSensorRows,
      missingLiveSensorReadings: acceptedPacket.missingLiveSensorReadings === true,
    });
    if (!acceptedEligibility.allowed) {
      // Re-render the current eligibility instead of leaving an expired start action visible.
      setContextRevision((revision) => revision + 1);
      return;
    }
    const acceptedMode =
      acceptedEligibility.mode === "historical_review" ? "historical_review" : "standard";
    const acceptedEvidenceAcceptance = buildEvidenceAcceptanceForPacket(
      acceptedPacket,
      acceptedMode,
    );

    acceptedReviewModeRef.current = acceptedMode;
    pendingAcceptedReviewStartRef.current = historyScopeKey;
    setAcceptedReviewRequest({
      scopeKey: historyScopeKey,
      acceptedAtMs: acceptedAt.getTime(),
      packet: acceptedPacket,
      sensorClassification: acceptedSensorClassification,
      evidenceAcceptance: acceptedEvidenceAcceptance,
      mode: acceptedMode,
      readiness: acceptedContext.readiness,
      includedRootZoneHistory: queryRootZoneObservations.length > 0,
      confidenceCopy:
        acceptedMode === "historical_review"
          ? AI_DOCTOR_LIVE_REVIEW_HISTORICAL_COPY
          : acceptedContext.readiness === "partial"
            ? AI_DOCTOR_LIVE_REVIEW_PARTIAL_COPY
            : AI_DOCTOR_LIVE_REVIEW_STRONG_COPY,
      omittedImportedHistory: historyRecovery.state === "omitted_by_choice",
      omittedRootZoneHistory: rootZoneRecovery.state === "omitted_by_choice",
    });
    if (!entitlementLookupFailed && !reviewStartTrackedRef.current) {
      reviewStartTrackedRef.current = true;
      trackFunnelEvent("ai_doctor_review_started", { surface: acceptedMode });
    }
    if (
      !entitlementLookupFailed &&
      acceptedEligibility.mode === "historical_review" &&
      !historicalStartTrackedRef.current
    ) {
      historicalStartTrackedRef.current = true;
      trackFunnelEvent("historical_ai_review_started");
    }
  };
  const handleRetryReview = () => {
    if (activeReviewVisibility.retryBlockedReason === "stale-evidence") {
      setRetryBlockedReason("stale-evidence");
      return;
    }
    if (activeReviewVisibility.retryBlockedReason === "unknown-evidence-freshness") {
      setRetryBlockedReason("unknown-evidence-freshness");
      return;
    }
    setRetryBlockedReason(null);
    review.retry();
  };
  const confidenceCopy = activeReviewRequest?.confidenceCopy ?? candidateConfidenceCopy;
  // Before start, disclose the exact sanitized history from the allowed packet
  // that could reach AI Doctor. Once a review begins, stay pinned to its
  // accepted packet so background CSV refetches cannot rewrite the evidence
  // beside the result. Normalize optional transport fields for the presenter.
  const importedHistoryDisclosurePacket = activeReviewRequest?.packet ?? packet;
  const importedHistoryDisclosureContext = importedHistoryDisclosurePacket
    ? {
        imported_sensor_history: importedHistoryDisclosurePacket.imported_sensor_history ?? null,
        missingLiveSensorReadings:
          importedHistoryDisclosurePacket.missingLiveSensorReadings === true,
      }
    : null;

  return (
    <section
      aria-labelledby="plant-ai-doctor-live-review-heading"
      data-testid="plant-ai-doctor-live-review"
      data-readiness={activeReviewRequest?.readiness ?? context.readiness}
      data-review-mode={activeReviewRequest?.mode ?? eligibility.mode}
      data-status={review.status}
      data-history-recovery-state={historyRecovery.state}
      data-root-zone-recovery-state={rootZoneRecovery.state}
      className="glass rounded-2xl p-4 my-3 space-y-3"
    >
      <header className="flex items-start justify-between gap-2 flex-wrap">
        <h2
          id="plant-ai-doctor-live-review-heading"
          className="text-base font-semibold tracking-tight"
        >
          Cautious AI Doctor review
        </h2>
        {showReviewAction ? (
          <button
            type="button"
            onClick={review.status === "error" ? handleRetryReview : handleInitialStart}
            disabled={!review.canStart}
            data-testid={
              review.status === "error"
                ? "plant-ai-doctor-live-review-retry"
                : "plant-ai-doctor-live-review-start"
            }
            className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/40 px-3 py-1.5 text-xs font-medium hover:bg-background/60 disabled:opacity-50"
          >
            {review.status === "error"
              ? AI_DOCTOR_LIVE_REVIEW_RETRY_LABEL
              : AI_DOCTOR_LIVE_REVIEW_START_LABEL}
          </button>
        ) : null}
      </header>

      {hidePreStartConfidenceCopy && !activeReviewRequest ? null : (
        <p
          className="text-xs text-muted-foreground"
          data-testid="plant-ai-doctor-live-review-confidence-copy"
        >
          {confidenceCopy}
        </p>
      )}
      {activeReviewVisibility.showsStaleEvidenceNote ? (
        <p
          className="text-xs text-muted-foreground"
          data-testid="plant-ai-doctor-live-review-stale-evidence-note"
        >
          {AI_DOCTOR_LIVE_REVIEW_STALE_EVIDENCE_NOTE_COPY}
        </p>
      ) : null}

      <AiDoctorImportedHistoryDisclosurePanel context={importedHistoryDisclosureContext} />

      {historyRecovery.state === "decision_required" ? (
        <div
          className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100"
          role="alert"
          data-testid="plant-ai-doctor-imported-history-recovery"
        >
          <p>{AI_DOCTOR_IMPORTED_HISTORY_LOAD_FAILED_COPY}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRetryImportedHistory}
              disabled={importedHistory.isFetching}
              className="rounded-md border border-amber-300/40 px-2 py-1 font-medium hover:bg-amber-500/10 disabled:opacity-50"
              data-testid="plant-ai-doctor-imported-history-retry"
            >
              {AI_DOCTOR_IMPORTED_HISTORY_RETRY_LABEL}
            </button>
            <button
              type="button"
              onClick={handleContinueWithoutImportedHistory}
              disabled={importedHistory.isFetching}
              className="rounded-md border border-amber-300/40 px-2 py-1 font-medium hover:bg-amber-500/10 disabled:opacity-50"
              data-testid="plant-ai-doctor-imported-history-continue"
            >
              {AI_DOCTOR_IMPORTED_HISTORY_CONTINUE_LABEL}
            </button>
          </div>
        </div>
      ) : showHistoryOmission ? (
        <div
          className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100"
          role="status"
          aria-live="polite"
          data-testid="plant-ai-doctor-imported-history-omitted"
        >
          <p>{AI_DOCTOR_IMPORTED_HISTORY_OMITTED_COPY}</p>
          {review.status === "idle" ? (
            <button
              type="button"
              onClick={handleRetryImportedHistory}
              disabled={importedHistory.isFetching}
              className="mt-2 rounded-md border border-amber-300/40 px-2 py-1 font-medium hover:bg-amber-500/10 disabled:opacity-50"
              data-testid="plant-ai-doctor-imported-history-retry"
            >
              {AI_DOCTOR_IMPORTED_HISTORY_RETRY_LABEL}
            </button>
          ) : null}
        </div>
      ) : null}

      {rootZoneRecovery.state === "decision_required" ? (
        <div
          className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100"
          role="alert"
          data-testid="plant-ai-doctor-root-zone-history-recovery"
        >
          <p>{AI_DOCTOR_ROOT_ZONE_HISTORY_LOAD_FAILED_COPY}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRetryRootZoneHistory}
              disabled={rootZoneHistory.isFetching}
              className="rounded-md border border-amber-300/40 px-2 py-1 font-medium hover:bg-amber-500/10 disabled:opacity-50"
              data-testid="plant-ai-doctor-root-zone-history-retry"
            >
              {AI_DOCTOR_ROOT_ZONE_HISTORY_RETRY_LABEL}
            </button>
            <button
              type="button"
              onClick={handleContinueWithoutRootZoneHistory}
              disabled={rootZoneHistory.isFetching}
              className="rounded-md border border-amber-300/40 px-2 py-1 font-medium hover:bg-amber-500/10 disabled:opacity-50"
              data-testid="plant-ai-doctor-root-zone-history-continue"
            >
              {AI_DOCTOR_ROOT_ZONE_HISTORY_CONTINUE_LABEL}
            </button>
          </div>
        </div>
      ) : showRootZoneOmission ? (
        <div
          className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100"
          role="status"
          aria-live="polite"
          data-testid="plant-ai-doctor-root-zone-history-omitted"
        >
          <p>{AI_DOCTOR_ROOT_ZONE_HISTORY_OMITTED_COPY}</p>
          {review.status === "idle" ? (
            <button
              type="button"
              onClick={handleRetryRootZoneHistory}
              disabled={rootZoneHistory.isFetching}
              className="mt-2 rounded-md border border-amber-300/40 px-2 py-1 font-medium hover:bg-amber-500/10 disabled:opacity-50"
              data-testid="plant-ai-doctor-root-zone-history-retry"
            >
              {AI_DOCTOR_ROOT_ZONE_HISTORY_RETRY_LABEL}
            </button>
          ) : null}
        </div>
      ) : null}

      {review.status === "loading" ? (
        <p
          className="text-xs text-amber-200"
          data-testid="plant-ai-doctor-live-review-loading"
          role="status"
          aria-live="polite"
        >
          {AI_DOCTOR_LIVE_REVIEW_LOADING_COPY}
        </p>
      ) : null}

      {review.status === "error" ? (
        review.reason === "credit_denied" && review.credit ? (
          <AiCreditLimitNotice
            credit={review.credit}
            surface="doctor"
            returnTo={reviewReturnTo}
            onUpsellCtaClick={handleCreditLimitPlansClick}
            onBuyCreditsClick={handleBuyCreditsClick}
            data-testid="plant-ai-doctor-live-review-credit-denied"
          />
        ) : review.reason === "upstream_credit_exhausted" ? (
          <>
            <AiCreditServiceDegradedNotice
              surface="doctor"
              data-testid="plant-ai-doctor-live-review-upstream-credit-exhausted"
            />
            {retryBlockedReason !== null ? (
              <p role="status" data-testid="plant-ai-doctor-live-review-evidence-retry-block">
                {liveReviewFailureCopy}
              </p>
            ) : null}
          </>
        ) : (
          <p
            className="text-xs text-amber-200"
            data-testid="plant-ai-doctor-live-review-failure"
            data-failure-kind={
              isAiDoctorServiceUnavailableFailure(review.reason) ? "service_unavailable" : "review"
            }
            data-stop-stage={liveReviewStopReference ? review.stop?.stage : undefined}
            data-refusal-kind={
              retryBlockedReason === null && !review.stop && review.refusal?.kind
                ? review.refusal.kind
                : undefined
            }
            role="status"
            aria-live="polite"
          >
            {liveReviewFailureCopy}
          </p>
        )
      ) : null}

      {review.status === "error" && liveReviewCreditCopy ? (
        <p
          className="text-xs text-muted-foreground"
          data-testid="plant-ai-doctor-live-review-credit-outcome"
          data-credit-outcome={review.refusal?.credit}
        >
          {liveReviewCreditCopy}
        </p>
      ) : null}

      {review.status === "error" && liveReviewSupportReference ? (
        <p
          className="text-[11px] text-muted-foreground"
          data-testid="plant-ai-doctor-live-review-stop-reference"
        >
          {AI_DOCTOR_LIVE_REVIEW_STOP_REFERENCE_LABEL} {liveReviewSupportReference}
        </p>
      ) : null}

      {review.status === "result" && review.result ? (
        <div data-testid="plant-ai-doctor-live-review-result-wrap">
          <p
            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-200"
            data-testid="plant-ai-doctor-live-review-validated-label"
          >
            {AI_DOCTOR_LIVE_REVIEW_VALIDATED_LABEL}
          </p>
          {review.persistence.status === "saving" ? (
            <p
              className="mt-2 text-xs text-muted-foreground"
              role="status"
              aria-live="polite"
              data-testid="plant-ai-doctor-history-saving"
            >
              {AI_DOCTOR_HISTORY_SAVING_COPY}
            </p>
          ) : review.persistence.status === "saved" ? (
            <div
              className="mt-2 flex flex-wrap items-center gap-2 text-xs text-emerald-200"
              role="status"
              aria-live="polite"
              data-testid="plant-ai-doctor-history-saved"
            >
              <span>{AI_DOCTOR_HISTORY_SAVED_COPY}</span>
              <Link
                to={aiDoctorSessionDetailPath(review.persistence.sessionId)}
                className="font-medium underline underline-offset-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                data-testid="plant-ai-doctor-history-saved-link"
              >
                View saved session
              </Link>
            </div>
          ) : review.persistence.status === "failed" ? (
            <div
              className="mt-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-100"
              role="alert"
              data-testid="plant-ai-doctor-history-save-failed"
              data-failure-category={review.persistence.diagnostic.category}
            >
              <p>{AI_DOCTOR_HISTORY_SAVE_FAILED_COPY}</p>
              {review.canRetrySave ? (
                <button
                  type="button"
                  onClick={review.retrySave}
                  className="mt-2 rounded-md border border-amber-300/40 px-2 py-1 font-medium hover:bg-amber-500/10"
                  data-testid="plant-ai-doctor-history-save-retry"
                >
                  Retry saving to history
                </button>
              ) : null}
            </div>
          ) : review.persistence.status === "skipped" ? (
            <p
              className="mt-2 text-xs text-amber-100"
              role="status"
              data-testid="plant-ai-doctor-history-save-skipped"
            >
              {AI_DOCTOR_HISTORY_SAVE_SKIPPED_COPY}
            </p>
          ) : null}
          {review.creditRemaining ? (
            <AiCreditRemainingBadge
              credit={review.creditRemaining}
              data-testid="plant-ai-doctor-live-review-credit-remaining"
            />
          ) : null}
          {/* Paid counterpart to the Free post-value upgrade below: a paying
              grower near the end of their monthly allowance needs a pack, not
              a plan. Sits under the badge that states the balance so the two
              read as one thought. */}
          <AiDoctorLowCreditTopUp
            vm={lowCreditTopUp}
            data-testid="plant-ai-doctor-live-review-low-credit-topup"
          />
          <AiDoctorReviewResultPreview result={review.result} testIdPrefix="plant-detail-live" />
          {postValueUpgrade.visible ? (
            <PaywallCta
              vm={postValueUpgrade.paywallVm}
              onPrimaryCtaClick={handlePostValuePlansClick}
              className="mt-4"
              data-testid="plant-ai-doctor-post-value-upgrade"
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
