/**
 * PlantDetailAiDoctorReadiness — presentation-only card that tells
 * growers whether enough plant context exists for a useful AI Doctor
 * check-in.
 *
 * Read-only. Uses existing page data signals only. No AI calls, no
 * writes, RPC, scheduling, or autonomous actions. Copy stays cautious:
 * never promises diagnosis certainty and never implies a single photo
 * is sufficient.
 *
 * Sensor evidence is sourced from provenance-aware current tent rows. The
 * coarse bridge audit may preserve a stale/invalid explanation, but cannot
 * grant `usable` because it cannot distinguish a test packet from a physical
 * sensor. The legacy timeline presence boolean is never promoted to usable.
 */
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ReadinessFSignal } from "@/lib/aiDoctorReadinessSummaryRules";
import {
  Stethoscope,
  AlertCircle,
  CheckCircle2,
  MinusCircle,
  ArrowRight,
  ShieldAlert,
  Clock,
  HelpCircle,
  Plus,
} from "lucide-react";
import { Link } from "@/lib/react-router-compat";

import {
  AI_DOCTOR_SENSOR_EVIDENCE_MODE_LABELS,
  buildPlantDetailAiDoctorReadiness,
  formatAiDoctorSensorEvidenceStatus,
  type PlantDetailAiDoctorReadinessInput,
  type AiDoctorReadinessLevel,
  type AiDoctorSensorEvidenceMode,
} from "@/lib/plantDetailAiDoctorReadiness";
import {
  classificationFromStatusResult,
  type Classification,
  type SnapshotStatus,
} from "@/lib/sensorSnapshotStatusContract";
import { buildSensorsTentRouteHref } from "@/lib/sensorRouteTentIntentRules";
import { usePlantRecentActivity } from "@/hooks/usePlantRecentActivity";
import { useSensorBridgeHealth } from "@/hooks/useSensorBridgeHealth";
import { useNowTick } from "@/hooks/useNowTick";
import { useSensorReadingsByTents } from "@/hooks/use-sensor-readings";
import {
  AI_DOCTOR_CURRENT_SENSOR_ROW_CAP,
  AI_DOCTOR_CURRENT_SENSOR_SOURCES,
  AI_DOCTOR_MANUAL_SENSOR_SOURCES,
  classifyAiDoctorCurrentSensorEvidence,
  mergeAiDoctorCurrentSensorWindows,
  selectAiDoctorSensorEvidenceClassification,
} from "@/lib/aiDoctorCurrentSensorSnapshotRules";
import { isUuid } from "@/lib/isUuid";
import {
  plantPhotoCountsForReadiness,
  readinessDiaryPhotoCandidates,
  verifiedReadinessDiaryPhotoCandidates,
  resolveAiDoctorReadinessDetailClassification,
  type AiDoctorReadinessEffectiveSensor,
} from "@/lib/aiDoctorReadinessEffectiveSensorRules";
import {
  buildPlantQuickLogPrefill,
  PLANT_QUICKLOG_PREFILL_EVENT,
} from "@/lib/plantQuickLogPrefillRules";
import { buildPlantRecentActivity } from "@/lib/plantRecentActivityRules";
import { classifyTimelineEntry } from "@/lib/timelineEntryClassification";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface PlantDetailAiDoctorReadinessProps {
  plantId: string | null | undefined;
  growId?: string | null;
  tentId?: string | null;
  stage?: string | null;
  hasPlantPhoto?: boolean;
  /** Sensor the review request will send. Null keeps today's tent-row label. */
  requestSensor?: AiDoctorReadinessEffectiveSensor | null;
  /** Optional: reports current-sensor read state to a parent readiness summary. */
  onReadinessSignal?: (signal: ReadinessFSignal) => void;
}

const NO_CURRENT_SENSOR_ROWS: never[] = [];

const HEADING_ID = "plant-detail-ai-doctor-readiness-heading";
const CARD_TEST_ID = "plant-detail-ai-doctor-readiness-card";

function deriveSignals(
  plantId: string | null | undefined,
  hasPlantPhoto: boolean,
  rawRows: readonly unknown[] | null | undefined,
  photoRows: readonly unknown[] | null | undefined,
  photoParents: readonly { id?: unknown; plant_id?: unknown; is_deleted?: unknown }[] | null,
  photoEvidenceKnown: boolean,
  nowMs: number,
): Pick<
  PlantDetailAiDoctorReadinessInput,
  | "hasTimelineEntries"
  | "hasRecentPhoto"
  | "hasSensorSnapshot"
  | "hasRecentWateringOrFeed"
  | "photoEvidenceKnown"
> {
  const rows = buildPlantRecentActivity(rawRows ?? [], { plantId: plantId ?? null, limit: 10 });

  const hasTimelineEntries = rows.length > 0;
  const photos =
    photoParents == null
      ? readinessDiaryPhotoCandidates(photoRows ?? [])
      : verifiedReadinessDiaryPhotoCandidates(photoRows ?? [], photoParents);
  const hasRecentPhoto =
    photoEvidenceKnown &&
    plantPhotoCountsForReadiness({
      hasProfilePhoto: hasPlantPhoto,
      plantId: plantId ?? null,
      nowMs,
      photos,
    });
  let hasSensorSnapshot = false;
  let hasRecentWateringOrFeed = false;

  for (const r of rows) {
    if (r.hasSnapshot) hasSensorSnapshot = true;
    const cat = classifyTimelineEntry({ eventType: r.eventType });
    if (cat === "watering" || cat === "feeding") hasRecentWateringOrFeed = true;
  }

  return {
    hasTimelineEntries,
    hasRecentPhoto,
    hasSensorSnapshot,
    hasRecentWateringOrFeed,
    photoEvidenceKnown,
  };
}

function levelIcon(level: AiDoctorReadinessLevel) {
  switch (level) {
    case "ready":
      return <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />;
    case "partial":
      return <MinusCircle className="h-4 w-4 text-[hsl(var(--info))]" aria-hidden="true" />;
    case "empty":
      return <AlertCircle className="h-4 w-4 text-[hsl(var(--warning))]" aria-hidden="true" />;
  }
}

function levelBadgeClass(level: AiDoctorReadinessLevel): string {
  switch (level) {
    case "ready":
      return "border-emerald-400/50 text-emerald-400";
    case "partial":
      return "border-[hsl(var(--info))]/50 text-[hsl(var(--info))]";
    case "empty":
      return "border-[hsl(var(--warning))]/50 text-[hsl(var(--warning))]";
  }
}

function levelBadgeLabel(level: AiDoctorReadinessLevel): string {
  switch (level) {
    case "ready":
      return "Ready";
    case "partial":
      return "Partial";
    case "empty":
      return "Empty";
  }
}

function modeBadgeClass(mode: AiDoctorSensorEvidenceMode): string {
  switch (mode) {
    case "healthy":
      return "border-emerald-400/50 text-emerald-400";
    case "cautionary":
      return "border-[hsl(var(--warning))]/50 text-[hsl(var(--warning))]";
    case "unsafe":
      return "border-destructive/50 text-destructive";
    case "missing":
      return "border-muted-foreground/40 text-muted-foreground";
    default:
      return "border-muted-foreground/40 text-muted-foreground";
  }
}

function modeIcon(mode: AiDoctorSensorEvidenceMode) {
  switch (mode) {
    case "healthy":
      return <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />;
    case "cautionary":
      return <Clock className="h-3.5 w-3.5" aria-hidden="true" />;
    case "unsafe":
      return <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />;
    case "missing":
      return <Plus className="h-3.5 w-3.5" aria-hidden="true" />;
    default:
      return <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

interface SnapshotNextAction {
  kind: "snapshot";
  label: string;
}

interface RouteNextAction {
  kind: "route";
  label: string;
  to: string;
}

type NextAction = SnapshotNextAction | RouteNextAction;

function nextActionForStatus(
  status: SnapshotStatus | null,
  tentId: string | null,
): NextAction | null {
  const sensorReviewHref = buildSensorsTentRouteHref(tentId, { requireExactMatch: true });
  switch (status) {
    case "stale":
      return { kind: "snapshot", label: "Add fresh sensor snapshot" };
    case "invalid":
      return { kind: "route", label: "Review sensor intake", to: sensorReviewHref };
    case "needs_review":
      return { kind: "route", label: "Review snapshot issue", to: sensorReviewHref };
    case "no_data":
      return { kind: "snapshot", label: "Add sensor snapshot" };
    case "usable":
    default:
      return null;
  }
}

export default function PlantDetailAiDoctorReadiness({
  plantId,
  growId,
  tentId,
  stage,
  hasPlantPhoto = false,
  requestSensor = null,
  onReadinessSignal,
}: PlantDetailAiDoctorReadinessProps) {
  const nowMs = useNowTick();
  const activity = usePlantRecentActivity(plantId ?? null, { photoWindow: true });
  const rawRows = activity.data;
  const isLoading = activity.isLoading;
  const photoRows = activity.photoRows;
  const photoEvidenceKnown = activity.photoEvidenceKnown !== false;
  const { data: bridgeHealth } = useSensorBridgeHealth();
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
  const currentSensorLoading = mixedStatus === "loading" || manualStatus === "loading";
  const mixedRows =
    tentId && !mixedFailed
      ? (mixedWindow.byTent[tentId] ?? NO_CURRENT_SENSOR_ROWS)
      : NO_CURRENT_SENSOR_ROWS;
  const manualRows =
    tentId && !manualFailed
      ? (manualWindow.byTent[tentId] ?? NO_CURRENT_SENSOR_ROWS)
      : NO_CURRENT_SENSOR_ROWS;
  const currentSensorRows = mergeAiDoctorCurrentSensorWindows(mixedRows, manualRows);
  const refetchCurrentSensorRows = () => {
    void mixedWindow.refetch();
    void manualWindow.refetch();
  };

  const signals = useMemo(() => {
    return deriveSignals(
      plantId,
      hasPlantPhoto,
      rawRows ?? [],
      photoRows,
      activity.photoParents ?? null,
      photoEvidenceKnown,
      nowMs,
    );
  }, [
    plantId,
    hasPlantPhoto,
    rawRows,
    photoRows,
    activity.photoParents,
    photoEvidenceKnown,
    nowMs,
  ]);

  // Row-level current evidence is the only source allowed to grant usable.
  // Audit counts may preserve a cautionary/unsafe state, but a coarse audit
  // `usable` result cannot override row-level no-data/testbench filtering.
  const sensorSnapshot = useMemo<Classification | null>(() => {
    const current = classifyAiDoctorCurrentSensorEvidence(currentSensorRows, {
      now: new Date(nowMs),
    });
    const audit = bridgeHealth
      ? classificationFromStatusResult({
          status: bridgeHealth.status,
          reasonCode: bridgeHealth.latestReasonCode,
        })
      : null;
    const fallback = selectAiDoctorSensorEvidenceClassification(current, audit);
    if (!requestSensor) return fallback;
    return resolveAiDoctorReadinessDetailClassification({
      current,
      auditFallback: audit,
      requestSensor,
      nowMs,
    });
  }, [bridgeHealth, currentSensorRows, nowMs, requestSensor]);

  // A failed read cannot prove absence; a surviving usable snapshot can still help.
  const currentSensorError = (mixedFailed || manualFailed) && sensorSnapshot?.status !== "usable";

  const refetchRef = useRef(refetchCurrentSensorRows);
  refetchRef.current = refetchCurrentSensorRows;
  const retryCurrentSensorRows = useCallback(() => refetchRef.current(), []);
  const signalLoading = isLoading || currentSensorLoading;
  useEffect(() => {
    onReadinessSignal?.({
      loading: signalLoading,
      readError: currentSensorError,
      retry: retryCurrentSensorRows,
    });
  }, [onReadinessSignal, signalLoading, currentSensorError, retryCurrentSensorRows]);

  const result = useMemo(() => {
    return buildPlantDetailAiDoctorReadiness({
      stage,
      ...signals,
      sensorSnapshot,
    });
  }, [stage, signals, sensorSnapshot]);

  const sensor = result.sensorEvidence;
  const nextAction = nextActionForStatus(sensor.status, tentId ?? null);
  const snapshotPrefill = useMemo(
    () =>
      buildPlantQuickLogPrefill({
        plantId,
        growId,
        tentId,
        eventType: "environment",
      }),
    [growId, plantId, tentId],
  );
  const openPlantSnapshot = useCallback(() => {
    if (typeof window === "undefined" || !snapshotPrefill) return;
    window.dispatchEvent(
      new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, { detail: snapshotPrefill }),
    );
  }, [snapshotPrefill]);

  return (
    <section
      aria-labelledby={HEADING_ID}
      data-testid={CARD_TEST_ID}
      className="glass rounded-2xl p-4 my-3"
    >
      <header className="flex items-center justify-between gap-2 mb-3">
        <h2
          id={HEADING_ID}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          <Stethoscope className="h-3.5 w-3.5 text-primary" />
          AI Doctor readiness
        </h2>
        {!isLoading && !currentSensorLoading && !currentSensorError && (
          <Badge
            variant="outline"
            className={`text-[10px] uppercase tracking-wide ${levelBadgeClass(result.level)}`}
            data-testid="plant-detail-ai-doctor-readiness-badge"
            data-level={result.level}
          >
            {levelBadgeLabel(result.level)}
          </Badge>
        )}
      </header>

      {isLoading || currentSensorLoading ? (
        <div
          data-testid="plant-detail-ai-doctor-readiness-loading"
          role="status"
          aria-live="polite"
          className="space-y-2"
        >
          <div className="h-8 rounded-lg bg-secondary/40 animate-pulse" aria-hidden />
          <div className="h-4 rounded-lg bg-secondary/40 animate-pulse w-3/4" aria-hidden />
          <span className="sr-only">Loading AI Doctor readiness…</span>
        </div>
      ) : currentSensorError ? (
        <div
          data-testid="plant-detail-ai-doctor-readiness-sensor-error"
          role="alert"
          className="space-y-2"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 text-destructive mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-foreground/90">
                Current sensor evidence unavailable
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Verdant could not load this tent&apos;s current sensor rows, so it will not treat
                the result as an empty snapshot.
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7"
            data-testid="plant-detail-ai-doctor-readiness-sensor-error-retry"
            onClick={() => {
              void refetchCurrentSensorRows();
            }}
          >
            Try sensor read again
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-start gap-2">
            {levelIcon(result.level)}
            <div className="min-w-0 flex-1">
              <p
                className="text-sm font-medium text-foreground/90"
                data-testid="plant-detail-ai-doctor-readiness-headline"
              >
                {result.headline}
              </p>
              <p
                className="text-xs text-muted-foreground mt-0.5"
                data-testid="plant-detail-ai-doctor-readiness-subhead"
              >
                {result.subhead}
              </p>
            </div>
          </div>

          {result.missing.length > 0 && (
            <ul data-testid="plant-detail-ai-doctor-readiness-missing-list" className="space-y-1">
              {result.missing.map((m) => (
                <li
                  key={m.kind}
                  data-testid={`plant-detail-ai-doctor-readiness-missing-${m.kind}`}
                  className="flex items-center gap-2 text-xs text-muted-foreground"
                >
                  <span
                    className="h-1 w-1 rounded-full bg-muted-foreground/60"
                    aria-hidden="true"
                  />
                  {m.label}
                </li>
              ))}
            </ul>
          )}

          {/* Sensor evidence panel — real intake classification. */}
          <div
            data-testid="plant-detail-ai-doctor-sensor-evidence-panel"
            data-status={sensor.status ?? "unknown"}
            data-reason={sensor.reason ?? "unknown"}
            data-mode={sensor.mode}
            data-counts-as-healthy={sensor.countsAsHealthyEvidence ? "true" : "false"}
            className="mt-2 rounded-lg border border-border/40 bg-secondary/20 p-2 space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Sensor evidence
              </span>
              <Badge
                variant="outline"
                className={`inline-flex items-center gap-1 text-[10px] uppercase tracking-wide ${modeBadgeClass(sensor.mode)}`}
                data-testid="plant-detail-ai-doctor-sensor-evidence-mode-badge"
              >
                {modeIcon(sensor.mode)}
                {AI_DOCTOR_SENSOR_EVIDENCE_MODE_LABELS[sensor.mode]}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span data-testid="plant-detail-ai-doctor-sensor-evidence-status">
                {formatAiDoctorSensorEvidenceStatus(sensor.status)}
              </span>
              <span data-testid="plant-detail-ai-doctor-sensor-evidence-healthy">
                Counts as current evidence: {sensor.countsAsHealthyEvidence ? "yes" : "no"}
              </span>
            </div>
            <p
              className="text-xs text-muted-foreground"
              data-testid="plant-detail-ai-doctor-sensor-evidence-explanation"
            >
              {sensor.label}
            </p>
            {nextAction && (
              <div className="pt-1">
                {nextAction.kind === "snapshot" && snapshotPrefill ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1"
                    onClick={openPlantSnapshot}
                    data-testid={`plant-detail-ai-doctor-sensor-evidence-next-action-${sensor.status}`}
                    data-next-action-status={sensor.status ?? "unknown"}
                    data-handoff="plant-quick-log"
                  >
                    {nextAction.label} <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1"
                    data-testid={`plant-detail-ai-doctor-sensor-evidence-next-action-${sensor.status}`}
                    data-next-action-status={sensor.status ?? "unknown"}
                    data-handoff="sensor-page"
                  >
                    <Link to={nextAction.kind === "route" ? nextAction.to : "/sensors"}>
                      {nextAction.label} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
