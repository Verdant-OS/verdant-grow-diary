/**
 * PlantDetailAiDoctorContextReadinessMount — read-only mount that
 * compiles plant context from existing RLS-safe hooks and renders
 * `AiDoctorContextReadinessPanel`.
 *
 * Hard constraints:
 *  - No model/API calls. No Supabase writes. No alerts. No Action Queue writes.
 *  - Sensor data comes from manual logs already on file; never fabricated.
 *  - Compilation failures degrade to a safe fallback, never crash the page.
 */
import { useCallback, useEffect, useMemo } from "react";
import type { ReadinessASignal } from "@/lib/aiDoctorReadinessSummaryRules";
import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import AiDoctorContextReadinessPanel from "@/components/AiDoctorContextReadinessPanel";
import AiDoctorCheckInPreviewPanel from "@/components/AiDoctorCheckInPreviewPanel";
import PlantSensorContextAuditPanel from "@/components/PlantSensorContextAuditPanel";
import { usePlantRecentActivity } from "@/hooks/usePlantRecentActivity";
import { usePlantManualSensorLogs } from "@/hooks/usePlantManualSensorHistory";
import { usePlantAssignedTentAlerts } from "@/hooks/usePlantAssignedTentAlerts";
import { useSensorReadingsByTents } from "@/hooks/use-sensor-readings";
import {
  buildPlantAiDoctorContext,
  mergePlantAndTentManualSensorLogs,
  tentManualSensorRowsToPlantSensorLogs,
  type DiaryEntryRowLike,
  type ManualSensorLogLike,
} from "@/lib/plantAiDoctorContextAdapter";
import { AI_DOCTOR_CURRENT_SENSOR_ROW_CAP } from "@/lib/aiDoctorCurrentSensorSnapshotRules";
import { isUuid } from "@/lib/isUuid";
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";
import type { ManualSensorLog } from "@/lib/manualSensorChronologyDeltaRules";
import type { PlantRowLike } from "@/lib/aiDoctorContextCompiler";
import { QUICK_LOG_V2_OPEN_EVENT, buildQuickLogV2OpenIntent } from "@/lib/quickLogV2OpenIntent";
import { resolveFastAddIntent, type FastAddActionId } from "@/lib/fastAddActionRules";

export interface PlantDetailAiDoctorContextReadinessMountProps {
  plantId: string;
  growId: string | null;
  tentId: string | null;
  plantName?: string | null;
  strain?: string | null;
  stage?: string | null;
  /** Declared plant type (autoflower / photoperiod / unknown). Never inferred. */
  plantType?: string | null;
  /**
   * Optional pass-through for growing medium. The Plant Detail data
   * source (`useGrowPlant` / `plants` table) does NOT yet expose this
   * field — callers may thread it in when a future profile/metadata
   * source provides it. Never inferred from notes / strain / freeform.
   */
  medium?: string | null;
  /**
   * Optional pass-through for container / pot size. Same provenance
   * rules as `medium` — null when the underlying data source has no
   * value to surface.
   */
  potSize?: string | null;
  /** Optional: reports the readiness view state; `{ view: null }` when no panel renders. */
  onReadinessSignal?: (signal: ReadinessASignal) => void;
}

/** Stable empty identity so tent-unscoped plants do not recompile context every render. */
const NO_TENT_MANUAL_ROWS: never[] = [];

function FallbackShell({ testId, message }: { testId: string; message: string }) {
  return (
    <section
      data-testid={testId}
      role="status"
      className="glass rounded-2xl p-4 my-3 text-xs text-muted-foreground flex items-center gap-2"
    >
      <Activity className="h-4 w-4" aria-hidden="true" />
      {message}
    </section>
  );
}

export default function PlantDetailAiDoctorContextReadinessMount({
  plantId,
  growId,
  tentId,
  plantName,
  strain,
  stage,
  medium,
  potSize,
  plantType,
  onReadinessSignal,
}: PlantDetailAiDoctorContextReadinessMountProps) {
  const recentActivity = usePlantRecentActivity(plantId);
  const manualLogs = usePlantManualSensorLogs(plantId);
  const alerts = usePlantAssignedTentAlerts(tentId, growId, undefined, plantId);
  const tentUuid = isUuid(tentId) ? tentId : null;
  const tentReadings = useSensorReadingsByTents(
    tentUuid ? [tentUuid] : [],
    AI_DOCTOR_CURRENT_SENSOR_ROW_CAP,
    ["manual"],
  );
  const tentSensorStatus = tentUuid
    ? (tentReadings.statusByTent[tentUuid] ?? "loading")
    : "success";
  const tentSensorFailed = tentSensorStatus === "error" || tentSensorStatus === "refresh_error";
  const tentSensorRows =
    tentUuid && !tentSensorFailed
      ? (tentReadings.byTent[tentUuid] ?? NO_TENT_MANUAL_ROWS)
      : NO_TENT_MANUAL_ROWS;

  const hasReadError = recentActivity.isError || manualLogs.isError || tentSensorFailed;
  const isLoading =
    recentActivity.isLoading ||
    recentActivity.isFetching ||
    recentActivity.data === undefined ||
    manualLogs.isLoading ||
    manualLogs.isFetching ||
    manualLogs.data === undefined ||
    Boolean(
      tentUuid && (tentSensorStatus === "loading" || tentReadings.refreshingByTent?.[tentUuid]),
    );

  const retryContextReads = () => {
    void recentActivity.refetch();
    void manualLogs.refetch();
    void tentReadings.refetch();
  };

  const plantRow: PlantRowLike = useMemo(
    () => ({
      id: plantId,
      name: plantName ?? null,
      strain: strain ?? null,
      stage: stage ?? null,
      grow_id: growId,
      tent_id: tentId,
      // Optional pass-through; the compiler normalizes blanks → null.
      // No inference: undefined stays unknown on the context payload.
      medium: medium ?? null,
      pot_size: potSize ?? null,
      plant_type: plantType ?? null,
    }),
    [plantId, plantName, strain, stage, growId, tentId, medium, potSize, plantType],
  );

  const built = useMemo(() => {
    try {
      const diary = (recentActivity.data ?? []) as readonly DiaryEntryRowLike[];
      const logs = (manualLogs.data ?? []) as readonly ManualSensorLogLike[];
      const context = buildPlantAiDoctorContext({
        plant: plantRow,
        diaryEntries: diary,
        manualSensorLogs: logs,
        tentSensorRows,
        tentId: tentUuid ?? tentId,
      });
      return { context, error: null as Error | null };
    } catch (e) {
      return {
        context: null,
        error: e instanceof Error ? e : new Error("Failed to compile AI Doctor context"),
      };
    }
  }, [plantRow, recentActivity.data, manualLogs.data, tentSensorRows, tentUuid, tentId]);

  // NOTE: All hooks below MUST be called unconditionally on every render.
  // Previously `useMemo(auditIdentity)` and `useCallback(openManualSensorEntry)`
  // lived AFTER the early returns for !plantId / isLoading / built.error,
  // which caused "Rendered more hooks than during the previous render."
  // when context flipped from missing/loading to available. Keep these
  // declarations above any conditional return.
  const auditIdentity = useMemo(
    () => ({
      plantId,
      plantName: plantName ?? null,
      growId,
      tentId,
      tentName: null as string | null,
    }),
    [plantId, plantName, growId, tentId],
  );

  const openManualSensorEntry = useCallback(
    (prefill: { plantId: string; growId: string; tentId: string }) => {
      if (typeof window === "undefined") return;
      window.dispatchEvent(new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, { detail: prefill }));
    },
    [],
  );

  const openStructuredWater = useCallback(() => {
    if (typeof window === "undefined") return;
    const intent = buildQuickLogV2OpenIntent({ plantId, tentId, action: "water" });
    if (!intent) return;
    window.dispatchEvent(new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, { detail: intent }));
  }, [plantId, tentId]);

  const openQuickLogActivity = useCallback(
    (actionId: Extract<FastAddActionId, "photo" | "feeding">) => {
      if (typeof window === "undefined" || !growId || !tentId) return;
      const intent = resolveFastAddIntent(actionId, {
        plantId,
        plantName: plantName ?? null,
        growId,
        tentId,
        tentName: null,
      });
      if (intent.kind !== "open-quicklog") return;
      window.dispatchEvent(new CustomEvent(intent.eventName, { detail: intent.prefill }));
    },
    [growId, plantId, plantName, tentId],
  );

  const openEnvironmentSnapshot = useCallback(() => {
    if (typeof window === "undefined" || !growId || !tentId) return;
    window.dispatchEvent(
      new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
        detail: {
          plantId,
          plantName: plantName ?? null,
          growId,
          tentId,
          tentName: null,
          eventType: "environment",
          suggestSnapshot: true,
        },
      }),
    );
  }, [plantId, plantName, growId, tentId]);

  const panelRendered = !!plantId && !hasReadError && !isLoading && !built.error && !!built.context;
  useEffect(() => {
    if (!panelRendered) onReadinessSignal?.({ view: null });
  }, [onReadinessSignal, panelRendered]);

  if (!plantId) {
    return (
      <FallbackShell
        testId="plant-detail-ai-doctor-context-readiness-mount-empty"
        message="AI Doctor context is not available yet."
      />
    );
  }

  if (hasReadError) {
    return (
      <section
        data-testid="plant-detail-ai-doctor-context-readiness-mount-error"
        role="alert"
        className="glass rounded-2xl p-4 my-3 space-y-2"
      >
        <p className="text-sm font-medium">Context preview unavailable.</p>
        <p className="text-xs text-muted-foreground">
          Some plant or tent records could not be loaded. Try again to check what is available.
        </p>
        <Button type="button" size="sm" variant="outline" onClick={retryContextReads}>
          Try context read again
        </Button>
      </section>
    );
  }

  if (isLoading) {
    return (
      <FallbackShell
        testId="plant-detail-ai-doctor-context-readiness-mount-loading"
        message="Checking AI Doctor context…"
      />
    );
  }

  if (built.error || !built.context) {
    return (
      <FallbackShell
        testId="plant-detail-ai-doctor-context-readiness-mount-fallback"
        message="AI Doctor context is not available yet."
      />
    );
  }

  const auditLogs = mergePlantAndTentManualSensorLogs(
    (manualLogs.data ?? []) as ReadonlyArray<ManualSensorLog>,
    tentManualSensorRowsToPlantSensorLogs(tentSensorRows, tentUuid ?? tentId),
  );

  const safeOpenPhoto = growId && tentId ? () => openQuickLogActivity("photo") : undefined;
  const safeOpenFeeding = growId && tentId ? () => openQuickLogActivity("feeding") : undefined;
  const safeOpenManualSensorEntry = growId && tentId ? openManualSensorEntry : undefined;
  const safeOpenStructuredWater = growId && tentId ? openStructuredWater : undefined;
  const safeOpenEnvironmentSnapshot = growId && tentId ? openEnvironmentSnapshot : undefined;

  return (
    <div data-testid="plant-detail-ai-doctor-context-readiness-mount" className="my-3 space-y-2">
      <p
        className="text-xs text-muted-foreground"
        data-testid="plant-detail-ai-doctor-context-readiness-mount-scope"
      >
        This preview uses recent plant diary records and manual sensor readings from its assigned
        tent. Readiness summaries use sensor readings from the last 7 days. Current sensor health is
        shown in AI Doctor readiness.
      </p>
      <AiDoctorContextReadinessPanel
        context={built.context}
        onReadinessSignal={onReadinessSignal}
        // The readiness panel renders this under "Open alerts", so it must be
        // the strictly-open count over the UNCAPPED set — the hook's rows
        // include acknowledged alerts and are truncated for display.
        // Loading and failed reads cannot establish a count, even if rows
        // from a previous read are still retained by the underlying hook.
        openAlertsCount={tentId && alerts.status === "ok" ? alerts.openCount : undefined}
        openAlertsStatus={tentId ? alerts.status : "no_tent"}
        onRetryAlerts={alerts.reload}
        quickActions={{
          // Every action routes into an existing Quick Log surface; the
          // grower still reviews and saves. Dispatching never writes.
          onFastAddPhoto: safeOpenPhoto,
          onAddWatering: safeOpenStructuredWater,
          onAddFeeding: safeOpenFeeding,
          onAddSensorSnapshot: safeOpenEnvironmentSnapshot,
        }}
      />
      <PlantSensorContextAuditPanel
        logs={auditLogs}
        identity={auditIdentity}
        onOpenManualSensorEntry={safeOpenManualSensorEntry}
      />
      <AiDoctorCheckInPreviewPanel context={built.context} />
    </div>
  );
}
