import VpdStageMissingBadge from "@/components/VpdStageMissingBadge";
import EcowittLatestSnapshotCard from "@/components/EcowittLatestSnapshotCard";
import { stripBackPointerTokens } from "@/lib/actionQueueProvenanceRules";
import { computeEnvironmentStability } from "@/lib/environmentStabilityRules";
import { resolveAlertContextStage } from "@/lib/alertStageResolution";
import {
  isCurrentReadForAlertWrite,
  plantsForAlertPersistence,
  resolveSelectedTentStagePlants,
} from "@/lib/alertPlantStageScopeRules";
import { resolveSnapshotStageScope } from "@/lib/alertSnapshotStageScopeRules";
import { formatStabilityChipView } from "@/lib/dashboardStabilityChipCopyRules";
import StabilityChipDrilldown from "@/components/StabilityChipDrilldown";
import {
  computeStabilityRollup,
  STABILITY_ROLLUP_TONE_CLASS,
} from "@/lib/dashboardStabilityRollupRules";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "@/lib/react-router-compat";

import { AlertTriangle, Box, Sprout, Sparkles, ArrowRight } from "lucide-react";
import type { Stage, SensorReading } from "@/mock";
import PageHeader from "@/components/PageHeader";
import TimelineGrowVisitRecorder from "@/components/TimelineGrowVisitRecorder";
import { FieldNotebookScope } from "@/components/FieldNotebookMount";
import DashboardRedesignMount from "@/components/DashboardRedesignMount";
import { dashboardPpfdSlotFromRows, withDashboardPpfdSlot } from "@/lib/dashboardRedesignRules";
import { dashboardStageByTentId } from "@/lib/dashboardReadingVerdictRules";
import {
  buildFieldNotebookReadingsByTent,
  type FieldNotebookTentSnapshot,
} from "@/lib/fieldNotebookReadingSlotsRules";
import KpiCard from "@/components/KpiCard";
import MetricChip from "@/components/MetricChip";
import SeverityBadge from "@/components/SeverityBadge";
import StageBadge from "@/components/StageBadge";
import SensorChart from "@/components/SensorChart";
import EnvironmentRibbon from "@/components/EnvironmentRibbon";
import { vpdTargetBandFromRange } from "@/lib/environmentRibbonViewModel";
import ScopedGrowBanner from "@/components/ScopedGrowBanner";
import GrowBreadcrumbs from "@/components/GrowBreadcrumbs";
import DashboardDataSourceDisclosure from "@/components/DashboardDataSourceDisclosure";
import GrowDataLoadError, { GrowDataLoadingState } from "@/components/GrowDataLoadError";
// Mock side-panel hooks intentionally removed — the Dashboard renders
// an honest empty state for AI Insights until backed by real data.
// See docs/qa/v0-demo-loop-checklist.md and docs/safety/static-safety-scans.md.
import { useGrowPlants, useGrowTents } from "@/hooks/useGrowData";
import { useGrows } from "@/store/grows";
import OnboardingChecklistCard from "@/components/OnboardingChecklistCard";
import PublicQuickLogHandoffCard from "@/components/PublicQuickLogHandoffCard";
import OnboardingProgressPill from "@/components/OnboardingProgressPill";
import DashboardZeroTentEmptyState from "@/components/DashboardZeroTentEmptyState";
import OperatorModeCallout from "@/components/OperatorModeCallout";
import DashboardOperatorAccountReadModels from "@/components/DashboardOperatorAccountReadModels";
import { usePageSeo } from "@/hooks/usePageSeo";
import ReleaseReadinessOperatorCard from "@/components/ReleaseReadinessOperatorCard";
import LineageRepairCta from "@/components/LineageRepairCta";

import DashboardPendingOutcomeReviewsCard from "@/components/DashboardPendingOutcomeReviewsCard";
import SafeByDesignNotice from "@/components/SafeByDesignNotice";
import DashboardSensorHealthSummary from "@/components/DashboardSensorHealthSummary";
import { buildDashboardSensorHealthSummary } from "@/lib/dashboardSensorHealthViewModel";
import { buildSensorSnapshotReadState } from "@/lib/sensorSnapshotReadStateRules";
import { buildDashboardEmptyEnvironmentViewModel } from "@/lib/dashboardEmptyEnvironmentViewModel";
import { sanitizeActionCopy } from "@/lib/actionQueueRowView";
import { APPROVAL_QUEUE_EMPTY_COPY, mapRiskToSeverity } from "@/lib/dashboardActionQueueViewModel";
import { buildOnboardingChecklistViewModel } from "@/lib/onboardingChecklistViewModel";
import { selectConnectedOneTentGraph } from "@/lib/connectedOneTentActivationRules";
import { countActivatingSensorReadings } from "@/lib/onboardingSensorActivationRules";
import { useOneTentActivationEvidence } from "@/hooks/useOneTentActivationEvidence";
import { useSensorReadings, useSensorReadingsByTents } from "@/hooks/use-sensor-readings";
import { useSensorsQuickLogManualReadings } from "@/hooks/useSensorsQuickLogManualReadings";
import {
  mergeVpdStabilityInputs,
  quickLogManualsForTent,
  QUICK_LOG_MANUAL_HISTORY_COPY,
  resolveManualHistoryReadState,
  vpdStabilityInputsFromWideReadings,
} from "@/lib/vpdStabilityInputRules";
import QuickLogManualHistoryNotice from "@/components/QuickLogManualHistoryNotice";
import { useNowTick } from "@/hooks/useNowTick";
import { describeCurrentStateStaleWindow } from "@/lib/sensorTruthCanon";
import { isUuid } from "@/lib/isUuid";
import { useScopedGrow } from "@/hooks/useScopedGrow";
import { useDashboardScopedData } from "@/hooks/useDashboardScopedData";
import { useLatestSensorSnapshot } from "@/hooks/useLatestSensorSnapshot";
import { LatestSnapshotQuickLogMerge } from "@/lib/latestSnapshotQuickLogMerge";
import { withQuickLogAlertEligibility } from "@/lib/alertsSnapshotQuickLogRules";
import { useEnvironmentTrends } from "@/hooks/useEnvironmentTrends";
import { isDashboardSupplementalLoading } from "@/lib/dashboardSupplementalLoadingRules";
import { useGrowTargets } from "@/hooks/useGrowTargets";
import {
  compareSnapshotToTargets,
  STATUS_HEADLINE as TARGET_STATUS_HEADLINE,
} from "@/lib/environmentTargetComparison";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import {
  dashboardLatestEnvironmentVpd,
  dashboardStageCardVpd,
  dashboardStageVpdInvalidText,
  dashboardStageVpdTone,
} from "@/lib/dashboardStageVpdCardRules";
import {
  classifyVpdAgainstStage,
  normalizeVpdStage,
  vpdMetricChipStatus,
  VPD_STAGE_HELPER_TEXT,
} from "@/lib/stageAwareVpdTargets";
import {
  classifyTempAgainstStage,
  classifyRhAgainstStage,
  environmentMetricChipStatus,
} from "@/lib/environmentStageTargetRules";
import {
  buildEnvironmentAlerts,
  EMPTY_ALERTS_MESSAGE,
  type EnvironmentAlert,
} from "@/lib/environmentAlerts";
import {
  ALERT_SAVE_STAGE_UNCONFIRMED_MESSAGE,
  describeAlertSaveBlock,
} from "@/lib/alertFreshnessContext";
import { resolveTentEnvironmentStage, resolveTentGrowStage } from "@/lib/tentEnvironmentStageRules";
import { saveAlert, logAlertEvent } from "@/lib/alerts";
import { usePersistEnvironmentAlerts } from "@/hooks/usePersistEnvironmentAlerts";
import TypedSubstrateReadingAlerts from "@/components/TypedSubstrateReadingAlerts";
import { hasTypedSubstrateTarget } from "@/lib/plantTypedReadingAlertRules";
import { useAlertsList } from "@/hooks/useAlertsList";
import { buildDashboardOpenAlertsView } from "@/lib/dashboardOpenAlertsViewModel";
import { resolveSelectedTentIds, type TentSelection } from "@/lib/dashboardLatestEnvironmentRules";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

import { SOURCE_LABEL, formatValue, isSnapshotStale } from "@/lib/sensorSnapshot";
import { buildSensorSourceDisplayLabel } from "@/lib/sensorSourceDisplayLabel";
import { formatSensorSourceLabel } from "@/lib/manualSensorSourceLabel";
import { formatTemperatureDisplay } from "@/lib/temperatureUnitPreference";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import AlertReasonText from "@/components/AlertReasonText";
import { mergeDashboardChartReadingsWithQuickLogManuals } from "@/lib/sensorsQuickLogManualSeriesRules";

import { Button } from "@/components/ui/button";
import GrowTargetsEditor from "@/components/GrowTargetsEditor";
import DailyGrowCheckStatusCard from "@/components/DailyGrowCheckStatusCard";
import DashboardDailyGrowCheckPanel from "@/components/DashboardDailyGrowCheckPanel";
import GuidedActionChecklistPanel from "@/components/GuidedActionChecklistPanel";

import { Badge } from "@/components/ui/badge";
import SensorSourceBadge from "@/components/SensorSourceBadge";
import {
  actionDetailPath,
  actionsPath,
  alertDetailPath,
  alertsPath,
  dashboardPath,
  sensorsPath,
  timelinePath,
  tentDetailPath,
  tentsPath,
  withGrowId,
} from "@/lib/routes";
import {
  buildTentSnapshotView,
  type BuildTentSnapshotInput,
} from "@/lib/dashboardEnvironmentSnapshotViewModel";
import { CaptureFreshness } from "@/lib/captureFreshnessRules";
import { tentsListCanonicalVpd } from "@/lib/tentsListVpdRules";
import { formatDistanceToNow } from "date-fns";
import {
  buildDashboardStabilityReadings,
  dashboardSnapshotForHealthyCues,
  evaluateDashboardSensorQuality,
  groupDashboardSensorReadings,
  resolveDashboardSensorBadgeStatus,
  selectDashboardSensorEvidenceRows,
} from "@/lib/dashboardSensorEvidenceRules";
import GrowRecoveryPrompt from "@/components/GrowRecoveryPrompt";
import TonightTentHomeCard from "@/components/TonightTentHomeCard";
import { resolveSensorReadingTentScope } from "@/lib/tentScopedSensorReadingsRules";
import {
  buildTonightLastLog,
  buildTonightTentMetrics,
  resolveTonightTentSelection,
} from "@/lib/tonightTentHomeViewModel";
import { tonightRowsFromQuickLogManualReadings } from "@/lib/tentManualEnvironmentSnapshotRules";
import { selectDashboardTentSnapshotRows } from "@/lib/dashboardTentSnapshotRowsRules";
import { localizeReadingAtTimestamps } from "@/lib/alertReasonDisplayRules";

/**
 * Renders the grower's overview for a valid URL-selected grow or the full account.
 * Keeps sensor history and saved environment evidence distinct, with scoped
 * evidence retries and in-page access to the existing reading details.
 */
export default function Dashboard() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const latestEnvironmentRef = useRef<HTMLElement>(null);
  usePageSeo({
    title: "Grow Room Dashboard | Verdant Grow Diary",
    description:
      "Track tents, plants, sensor snapshots, environment stability, and grow activity in one grower-controlled dashboard.",
    path: "/",
  });
  // Shared URL `?growId=` resolution against RLS-loaded grows. When growId is
  // absent or invalid, hooks fetch the user's full set (legacy behavior).
  const { urlGrowId, scopedGrow, scopedGrowName, isValidScopedGrow, backHref } = useScopedGrow();
  const scopedGrowId = isValidScopedGrow ? (urlGrowId ?? undefined) : undefined;
  const tentsQuery = useGrowTents(scopedGrowId);
  const plantsQuery = useGrowPlants(undefined, scopedGrowId);
  const { data: tents = [] } = tentsQuery;
  const { data: plants = [] } = plantsQuery;
  // Per-tent windows over this scope's tents; never the unscoped all-tents
  // read, which hit the Postgres statement timeout (QA 2026-09-24).
  const dashboardTentScope = resolveSensorReadingTentScope({ tents: tentsQuery });
  const dashboardReadingsQuery = useSensorReadings({
    tentIds: dashboardTentScope.tentIds,
    scopeError: dashboardTentScope.scopeError,
    retryScope: tentsQuery.refetch,
  });
  const { data: rawReadings = [] } = dashboardReadingsQuery;
  // Diagnostic packets may be stored with a canonical `live` source. Keep
  // raw provenance only through this shared fence; charts/counts receive the
  // evidence-only rows and the grouped projection contains no raw payload.
  const dashboardSensorRows = selectDashboardSensorEvidenceRows(rawReadings);
  const readings = groupDashboardSensorReadings(dashboardSensorRows);
  const temperatureUnit = useTemperatureUnitPreference();
  // Per-tent sensor windows for the stability summary. Each tent gets its
  // own 200-row window so a busy tent cannot push another tent's VPD rows
  // out of a shared global cap. Read-only; no writes.
  // Mock-fallback tent ids ("t1"…) would 400 against the uuid tent_id
  // column — only query real UUIDs; a non-UUID id cannot have rows, so its
  // absence is established (same guard as the Tents list).
  const tentIds = tents.map((t) => t.id).filter((id) => isUuid(id));
  const chartQuickLogManualQuery = useSensorsQuickLogManualReadings(tentIds);
  // Every tent's strip grade uses this same multi-tent manual read (per-tent
  // windows). A pending or failed read is disclosed beside the stored
  // readings, never read as "no manual history".
  const stripManuals = chartQuickLogManualQuery;
  const stripManualsReadState =
    tentIds.length > 0 ? resolveManualHistoryReadState(stripManuals) : "ready";
  const quickLogManualsIncomplete =
    chartQuickLogManualQuery.isPending ||
    chartQuickLogManualQuery.isError ||
    chartQuickLogManualQuery.fetchStatus === "fetching";
  const sensorReadingsIncomplete =
    Boolean(dashboardReadingsQuery.isLoading) ||
    Boolean((dashboardReadingsQuery as { isPending?: boolean }).isPending) ||
    Boolean(dashboardReadingsQuery.isError) ||
    Boolean((dashboardReadingsQuery as { isFetching?: boolean }).isFetching) ||
    (dashboardReadingsQuery as { fetchStatus?: string }).fetchStatus === "fetching";
  const exportIncomplete = quickLogManualsIncomplete || sensorReadingsIncomplete;
  const quickLogManualReadings = chartQuickLogManualQuery.data ?? [];
  // A pending, refreshing, paused or failed manual read never backs a saved
  // alert: its readings may be superseded (Copilot on #3144, same rule here).
  const quickLogManualsSettled =
    !quickLogManualsIncomplete && chartQuickLogManualQuery.fetchStatus !== "paused";
  const dashboardExportReadings = mergeDashboardChartReadingsWithQuickLogManuals(
    readings as unknown as SensorReading[],
    quickLogManualReadings,
  );
  // Pick the first tent that actually has readings so the chart isn't blank
  // when tents[0] has none but other tents do. Falls back to tents[0] (or null).
  const chartTent =
    tents.find((t) => dashboardExportReadings.some((r) => r.tentId === t.id)) ?? tents[0] ?? null;
  const chartTentName = chartTent?.name ?? "Tent";
  const chartReadings = chartTent
    ? dashboardExportReadings.filter((r) => r.tentId === chartTent.id)
    : [];
  const sharedLatest = CaptureFreshness.newestReading(
    chartReadings,
    readings as unknown as SensorReading[],
  );
  const tentNamesById = Object.fromEntries(tents.map((t) => [t.id, t.name]));
  const { byTent: readingsByTent, statusByTent: sensorStatusByTent } =
    useSensorReadingsByTents(tentIds);
  // Freshness is time-relative: re-evaluate the snapshot strip's clock every
  // minute so an open tab cannot keep a fresh label past the stale boundary.
  const nowTick = useNowTick();
  // AI Insights: no real-data hook yet — render an honest empty state below.
  const { recent, pending, reload } = useDashboardScopedData(scopedGrowId ?? null);
  // Multi-tent selector for the Latest Environment card. Defaults to "all"
  // (matches prior behavior); when a specific tent is chosen the snapshot
  // hook only queries that tent so the displayed reading matches context.
  const [tentSelection, setTentSelection] = useState<TentSelection>("all");
  const selectableTents = tents.map((t) => ({ id: t.id, name: t.name }));
  const selectedTentIds = resolveSelectedTentIds(selectableTents, tentSelection);
  const baseSensorState = useLatestSensorSnapshot(scopedGrowId ?? null, selectedTentIds);
  // Quick Log snapshots are not in the sensor or diary read; the manuals this
  // page already loads join it, newest capture wins (#2821). A snapshot made
  // entirely of one Quick Log capture can back a saved alert, judged as the
  // Alerts page judges it (Cheek, 2026-12-02).
  const sensorState = useMemo(
    () =>
      baseSensorState.status === "ok"
        ? {
            ...baseSensorState,
            snapshot: withQuickLogAlertEligibility(
              LatestSnapshotQuickLogMerge.merge(
                baseSensorState.snapshot,
                quickLogManualReadings,
                selectedTentIds,
              ),
              quickLogManualsSettled ? quickLogManualReadings : [],
              selectedTentIds,
            ),
          }
        : baseSensorState,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      baseSensorState,
      chartQuickLogManualQuery.data,
      selectedTentIds.join("|"),
      quickLogManualsSettled,
    ],
  );
  // Stage for alert/threshold evaluation on the scoped Dashboard (live
  // audit #14). Resolved from the grow row PLUS the tents in the SAME
  // selection scope as the snapshot being classified — a specific tent
  // selection evaluates that tent's reading against its own stage; "all"
  // considers every grow tent (most advanced known stage wins, so a stale
  // `grows.stage` cannot drive outdated bands while the tent badge shows
  // a later stage). Unscoped renders pass null: `tents` is the full
  // account set there, so no tent stage may be inferred.
  const stageContextTents = tents.filter((t) => selectedTentIds.includes(t.id));
  // Only a current, successful plant read may decide a persisted stage.
  const plantsForPersistence = plantsForAlertPersistence(plantsQuery);
  // Both alert writes, automatic and the manual save button, need current,
  // successful tent and plant reads: while either is pending, has failed
  // (`isFetched` is true then too) or is refetching, alertContextStage may
  // rest on missing or stale rows, and an alert saved in that window would
  // not be removed once they arrive (Codex review on #1683).
  const stageReadsCurrentForWrite =
    isCurrentReadForAlertWrite(tentsQuery) && plantsForPersistence !== null;
  const stageSaveBlock = stageReadsCurrentForWrite ? null : ALERT_SAVE_STAGE_UNCONFIRMED_MESSAGE;
  const trendsState = useEnvironmentTrends(
    scopedGrowId ?? null,
    tents.map((t) => t.id),
  );
  const targetsState = useGrowTargets(scopedGrowId ?? null, { retryOnUnavailable: true });
  const targetsPending = targetsState.status !== "ok";
  // The tent on screen can belong to another grow than the page's scope (the
  // page may have none). Its one-word readings need that grow's own targets.
  const [shownTentGrowId, setShownTentGrowId] = useState<string | null>(null);
  const shownGrowInScope = shownTentGrowId === (scopedGrowId ?? null);
  const shownGrowTargetsState = useGrowTargets(shownGrowInScope ? null : shownTentGrowId, {
    retryOnUnavailable: true,
  });
  const verdictTargetsState = shownGrowInScope ? targetsState : shownGrowTargetsState;
  const [targetsEditorOpen, setTargetsEditorOpen] = useState(false);
  const snapshotReadState = buildSensorSnapshotReadState(sensorState);
  const currentSensorSnapshot = snapshotReadState.confirmedSnapshot;
  const emptyEnvironment = buildDashboardEmptyEnvironmentViewModel({
    scoped: !!scopedGrowId,
    state: sensorState,
    selectedTents: stageContextTents,
  });
  // Tent attribution for a manually saved alert, taken from the same snapshot
  // the alert was derived from. Null when the current view spans several tents
  // — inventing a winner there would pin a real breach on an arbitrary tent.
  // Hoisted rather than inlined at the saveAlert call simply to keep that
  // deeply-indented payload readable; nothing depends on its width any more
  // (alert-events.test.ts used to scan a fixed 2000-char window here — this
  // PR re-anchored it to the handler's content, so the constraint is gone).
  const manualAlertTentId = currentSensorSnapshot?.tent_id ?? null;
  // Unverified/simulated snapshots remain visible with their honest source
  // label, but they cannot drive green quality, target, stage, alert, or
  // persistence semantics.
  const dashboardHealthSnapshot = dashboardSnapshotForHealthyCues(currentSensorSnapshot);
  // Alerts grade a temperature and RH capture with no stored VPD on its
  // calculated VPD, as the tent page does (#3124).
  const dashboardAlertSnapshot = withCaptureDerivedVpd(dashboardHealthSnapshot);
  const dashboardSensorQuality = evaluateDashboardSensorQuality(currentSensorSnapshot, nowTick);
  // When the snapshot names one of the selected tents, only that tent and its
  // plants vote (friction item 1), the same scope the Alerts page persists
  // with, so one reading cannot raise opposite alerts on the two pages
  // (Codex on #3021). A snapshot spanning tents keeps the selection scope.
  const dashboardStageScope = resolveSnapshotStageScope({
    snapshotTentId: dashboardHealthSnapshot?.tent_id ?? null,
    tents: stageContextTents,
    // Plants in the same selection scope that belong to this grow by the
    // canonical attribution (QA 2026-09-24, BUG-006; Codex on #1683).
    plants: scopedGrow
      ? resolveSelectedTentStagePlants(plants, scopedGrow.id, tents, selectedTentIds)
      : [],
  });
  const alertContextStage = scopedGrow
    ? resolveAlertContextStage({
        growStage: scopedGrow.stage,
        tentStages: dashboardStageScope.tentStages,
        plantStages: dashboardStageScope.plantStages,
      }).stage
    : null;

  // First-run activation is relationship-aware. Independent grow/tent/plant
  // counts cannot prove that a usable One-Tent chain exists.
  const {
    grows,
    activeGrowId,
    loading: growsLoading,
    error: growsError,
    refresh: refreshGrows,
  } = useGrows();
  const activationGraph = selectConnectedOneTentGraph({
    grows,
    tents,
    plants,
    preferredGrowId: scopedGrowId ?? activeGrowId,
  });
  const activationEvidence = useOneTentActivationEvidence(activationGraph);
  // One-Tent Home first fold: one tent, never an arbitrary pick among several.
  const homeSelection = resolveTonightTentSelection({
    tents,
    plants,
    connectedTentId: activationGraph.tentId,
  });
  const homeTent = homeSelection.kind === "tent" ? homeSelection.tent : null;
  // Diary-inclusive snapshot for this tent alone, so Quick Log manual readings
  // count; idle (never "missing") when the tent has no grow id.
  const homeSnapshotState = useLatestSensorSnapshot(
    homeTent?.growId ?? null,
    homeTent ? [homeTent.id] : [],
  );
  const homeSensorRows = homeTent ? (readingsByTent[homeTent.id] ?? []) : [];
  const homeManualRows = tonightRowsFromQuickLogManualReadings(
    homeTent ? quickLogManualsForTent(quickLogManualReadings, homeTent.id) : [],
    homeTent?.id ?? null,
    nowTick,
  );
  const homeMetrics = buildTonightTentMetrics({
    rows: [...homeSensorRows, ...homeManualRows],
    // Same rule as the tent strip: a UUID tent with no reported status is still
    // loading; non-UUID ids are never queried, so their absence is established.
    rowsRead: {
      status:
        homeTent && isUuid(homeTent.id)
          ? (sensorStatusByTent[homeTent.id] ?? "loading")
          : "success",
    },
    snapshot: { status: homeSnapshotState.status, snapshot: homeSnapshotState.snapshot },
    now: new Date(nowTick),
  });
  const homeLastLog = buildTonightLastLog({
    applies: !!homeTent && activationGraph.tentId === homeTent.id,
    status: activationEvidence.status,
    latestAt: activationEvidence.summary.latestAt,
    now: new Date(nowTick),
  });
  const connectedSensorReadingCount = activationGraph.tentId
    ? countActivatingSensorReadings(readingsByTent[activationGraph.tentId] ?? [])
    : 0;
  // Quick-log-carried manual snapshot evidence on the connected tent (diary
  // details.manual_sensor_snapshot rows + manual environment grow_events).
  // Additive only — the sensor_readings path above is never weakened.
  const quickLogManualSnapshotCount =
    activationEvidence.status === "ok" ? (activationEvidence.summary.manualSnapshotCount ?? 0) : 0;
  // LIVE MISS hardening: when the graph has no tent yet, tentless plant rows
  // still carry plant memory. Prefer graph.plantId; fall back to the first
  // loaded plant so connected-scope framing cannot ignore plants.length.
  const plantMemoryFallbackId =
    activationGraph.plantId ??
    plants.find((p) => !activationGraph.growId || p.growId === activationGraph.growId)?.id ??
    plants[0]?.id ??
    null;
  const onboardingVm = buildOnboardingChecklistViewModel({
    growCount: grows.length,
    tentCount: tents.length,
    plantCount: plants.length,
    diaryEntryCount: 0,
    sensorReadingCount: connectedSensorReadingCount + quickLogManualSnapshotCount,
    connectedScope: {
      growId: activationGraph.growId,
      tentId: activationGraph.tentId,
      plantId: plantMemoryFallbackId,
    },
    firstLogEvidenceCount:
      activationEvidence.status === "ok" ? activationEvidence.summary.count : null,
    firstLogEvidenceStatus: activationEvidence.status,
  });
  // Real persisted alerts for this grow (open only). Read-only display so
  // growers can see the loop close: manual reading → derived alert → persisted.
  const persistedAlertsState = useAlertsList(
    scopedGrowId ? { growId: scopedGrowId, status: "open" } : { status: "open" },
  );
  const persistedOpenCount = scopedGrowId ? persistedAlertsState.alerts.length : 0;
  // useAlertsList starts each read in a passive effect, so right after a grow
  // scope change it still reports the previous scope's 'ok'. This effect
  // follows that hook's effect, so the new scope and its loading state land
  // together (same guard as usePlantAssignedTentAlerts).
  const alertsScopeKey = scopedGrowId ?? null;
  const [alertsReadScope, setAlertsReadScope] = useState(alertsScopeKey);
  useEffect(() => {
    setAlertsReadScope(alertsScopeKey);
  }, [alertsScopeKey]);

  // Persist derived Environment Alerts into public.alerts when (and only
  // when) they are backed by real, valid sensor readings. Idempotent and
  // user-scoped via RLS. Not automation; not device control.
  usePersistEnvironmentAlerts({
    growId: scopedGrowId ?? null,
    // Sourced from the SAME snapshot being alerted on, so attribution can
    // never describe different evidence. Null while the view spans tents.
    tentId: dashboardHealthSnapshot?.tent_id ?? null,
    snapshot: dashboardAlertSnapshot,
    quality: dashboardSensorQuality,
    targets: compareSnapshotToTargets(
      dashboardAlertSnapshot,
      targetsState.status === "ok" ? targetsState.targets : null,
    ),
    targetsPending,
    // Gated on current tent and plant reads; see stageReadsCurrentForWrite.
    enabled: !!scopedGrowId && stageReadsCurrentForWrite,
    stage: alertContextStage,
  });

  // Open alert count and recent alerts come from real persisted alerts (RLS).
  const openAlerts = persistedAlertsState.alerts.filter((a) => a.status === "open").length;
  // A pending or failed read is not "zero alerts"; see dashboardOpenAlertsViewModel.
  const openAlertsView = buildDashboardOpenAlertsView({
    status: persistedAlertsState.status,
    openCount: openAlerts,
    readScopeCurrent: alertsReadScope === alertsScopeKey,
  });

  // Latest reading per tent for the strip + a read-only stability summary
  // computed from the same tent-scoped readings (no extra fetches, no writes).
  // Each tent is graded by the stage Alerts use: its grow row, the tent and
  // the active plants in it, like the Tents list and Tent Detail (Codex
  // review on #1683). Grading is withheld until the grow row and the plant
  // rows are known; a failed plant refresh keeps its cached rows.
  const plantsForStage = plantsQuery.isPlaceholderData ? null : (plantsQuery.data ?? null);
  const latestPerTent = tents.map((t) => {
    const tentRows = selectDashboardSensorEvidenceRows(readingsByTent[t.id] ?? []);
    const chartRows = groupDashboardSensorReadings(tentRows);
    const rs = buildDashboardStabilityReadings(tentRows);
    const stabilityReadings = mergeVpdStabilityInputs(
      rs,
      vpdStabilityInputsFromWideReadings(quickLogManualsForTent(stripManuals.data, t.id)),
    );
    const envStage = resolveTentEnvironmentStage({
      tentId: t.id,
      tentGrowId: t.growId ?? null,
      tentStage: t.stage,
      ...resolveTentGrowStage({
        growId: t.growId,
        grows,
        loading: growsLoading,
        error: growsError,
      }),
      plants: plantsForStage,
    });
    const stability = computeEnvironmentStability(stabilityReadings, { stage: envStage });
    // The tent card's latest reading uses the plant page's rule: the newest
    // observation wins, including this tent's Quick Log manual readings, so
    // the two pages name the same latest reading. Charts and stability keep
    // the sensor rows above.
    const snapRows = selectDashboardTentSnapshotRows({
      sensorRows: readingsByTent[t.id] ?? [],
      quickLogManuals: quickLogManualReadings,
      tentId: t.id,
      nowMs: nowTick,
    });
    return {
      tent: t,
      envStage,
      last: chartRows[chartRows.length - 1],
      stability,
      snapRows,
    };
  });

  // One tent snapshot view for the tent panel and the field notebook card, so
  // the card names the same latest reading, source, staleness and VPD
  // validity as the panel below it. No new query.
  const tentPanelSnapshotView = (
    tentId: string,
    envStage: (typeof latestPerTent)[number]["envStage"],
    snapRows: (typeof latestPerTent)[number]["snapRows"],
  ) => {
    // Pending/failed reads must not masquerade as established
    // absence or as data. Non-UUID ids (mock-fallback tents)
    // are never queried — a uuid column cannot hold them, so
    // their absence is established (parity with the Tents list).
    const sensorReadStatus = isUuid(tentId) ? (sensorStatusByTent[tentId] ?? "loading") : "success";
    return buildTentSnapshotView(snapRows as BuildTentSnapshotInput[], envStage, nowTick, {
      temperatureUnit,
      // A capture dated beyond the shared clock-skew allowance is Stale here,
      // as on the plant page (#3171).
      staleBeyondFutureSkew: true,
      // The redesigned tiles compare the unrounded number with a target.
      includeGradingValues: true,
      // Same Tonight derivation the tent page and /tents list use,
      // so a newer manual temperature/RH pair replaces an older CSV VPD.
      // It reads the rows the card shows, Quick Log manuals included, so a
      // fresh manual pair is not graded by an older sensor VPD (#3134).
      // The home tent reuses Tonight's diary snapshot for that VPD. The last
      // argument keeps that snapshot from replacing the card's rows: those
      // already pick the newest sensor or Quick Log observation (#3049).
      canonicalVpd: tentsListCanonicalVpd(
        snapRows as BuildTentSnapshotInput[],
        tentId,
        nowTick,
        tentId === homeTent?.id
          ? {
              status: homeSnapshotState.status,
              snapshot: homeSnapshotState.snapshot,
            }
          : { status: "idle", snapshot: null },
        sensorReadStatus === "loading" ||
          sensorReadStatus === "error" ||
          sensorReadStatus === "refresh_error"
          ? sensorReadStatus
          : "success",
        false,
      ),
    });
  };
  const fieldNotebookTentSnapshots: FieldNotebookTentSnapshot[] = [];
  for (const { tent, envStage, snapRows } of latestPerTent) {
    fieldNotebookTentSnapshots.push({
      tentId: tent.id,
      view: tentPanelSnapshotView(tent.id, envStage, snapRows),
    });
  }
  const fieldNotebookReadingsByTent = buildFieldNotebookReadingsByTent(
    fieldNotebookTentSnapshots,
    nowTick,
  );
  const redesignReadingsByTent = useMemo(() => {
    const next: typeof fieldNotebookReadingsByTent = {};
    for (const tent of tents) {
      next[tent.id] = withDashboardPpfdSlot(
        fieldNotebookReadingsByTent[tent.id],
        dashboardPpfdSlotFromRows(readingsByTent[tent.id], nowTick),
      );
    }
    return next;
  }, [fieldNotebookReadingsByTent, nowTick, readingsByTent, tents]);

  // Another scope's rows are not this grow's alerts.
  const recentAlerts =
    openAlertsView.kind === "known" ? persistedAlertsState.alerts.slice(0, 3) : [];

  if (tentsQuery.isError || plantsQuery.isError || growsError) {
    return (
      <div className="space-y-4 md:space-y-6" data-testid="dashboard-root">
        <GrowBreadcrumbs
          growId={urlGrowId}
          growName={scopedGrowName}
          current="Dashboard"
          section="dashboard"
        />
        <PageHeader
          title="Dashboard"
          description="Track your tents, plants, sensors, and grow activity in one place."
          icon={<Sparkles className="h-5 w-5" />}
        />
        <GrowDataLoadError
          resource="Dashboard grow data"
          testId="dashboard-grow-data-error"
          onRetry={() => {
            void Promise.all([tentsQuery.refetch(), plantsQuery.refetch()]);
            if (growsError) void refreshGrows();
          }}
        />
      </div>
    );
  }

  if (
    growsLoading ||
    tentsQuery.isPending ||
    plantsQuery.isPending ||
    tentsQuery.isLoading ||
    plantsQuery.isLoading
  ) {
    const waitingForConnection =
      (tentsQuery.isPending && tentsQuery.fetchStatus === "paused") ||
      (plantsQuery.isPending && plantsQuery.fetchStatus === "paused");
    return (
      <div className="space-y-4 md:space-y-6" data-testid="dashboard-root">
        <GrowBreadcrumbs
          growId={urlGrowId}
          growName={scopedGrowName}
          current="Dashboard"
          section="dashboard"
        />
        <PageHeader
          title="Dashboard"
          description="Track your tents, plants, sensors, and grow activity in one place."
          icon={<Sparkles className="h-5 w-5" />}
        />
        {waitingForConnection ? (
          <div
            className="glass rounded-2xl p-6 text-center text-sm text-muted-foreground"
            role="status"
            aria-live="polite"
            data-testid="dashboard-grow-data-loading"
          >
            <p className="font-semibold">Waiting for connection</p>
            <p className="mt-1">
              Your tents and plants haven't loaded yet. They'll appear when the connection returns.
            </p>
          </div>
        ) : (
          <GrowDataLoadingState
            resource="Dashboard grow data"
            testId="dashboard-grow-data-loading"
          />
        )}
      </div>
    );
  }

  // Non-landmark container: AppShell already owns the <main> landmark around
  // the route Outlet, so the page root must not nest another.
  return (
    <div className="min-w-0 max-w-full space-y-4 md:space-y-6" data-testid="dashboard-root">
      {isValidScopedGrow ? (
        <TimelineGrowVisitRecorder growId={urlGrowId} reason="route" />
      ) : null}
      {scopedGrowId && targetsState.targets && hasTypedSubstrateTarget(targetsState.targets) ? (
        <TypedSubstrateReadingAlerts
          growId={scopedGrowId}
          tentIds={tents.map((t) => t.id)}
          plants={plantsForPersistence ?? []}
          targets={targetsState.targets}
          ready={targetsState.status === "ok" && stageReadsCurrentForWrite}
        />
      ) : null}
      {/* data-testid="dashboard-ready" is the e2e readiness marker (census, responsive,
          signed-in performance). Loaded branch only; keep it unconditional. */}
      <div className="flex items-center gap-2 flex-wrap" data-testid="dashboard-ready">
        <OnboardingProgressPill vm={onboardingVm} />
      </div>
      <DashboardRedesignMount
        growId={scopedGrowId ?? activeGrowId ?? null}
        growName={
          scopedGrowName ??
          grows.find((grow) => grow.id === (scopedGrowId ?? activeGrowId))?.name ??
          null
        }
        tents={tents}
        plants={plants}
        readingsByTent={redesignReadingsByTent}
        recentItems={recent.status === "ok" ? recent.items : []}
        pendingItems={pending.status === "ok" ? pending.items : []}
        alerts={openAlertsView.kind === "known" ? persistedAlertsState.alerts : []}
        alertsKnown={openAlertsView.kind === "known"}
        alertsGrowId={scopedGrowId ?? null}
        pendingKnown={pending.status === "ok"}
        pendingGrowId={scopedGrowId ?? null}
        reloadRecent={reload}
        onChangeGrow={(nextGrowId) => {
          navigate(withGrowId(location.pathname, nextGrowId));
        }}
        onEditTargets={() => setTargetsEditorOpen(true)}
        onShownTentGrowChange={setShownTentGrowId}
        targets={
          verdictTargetsState.status === "ok" && verdictTargetsState.loadedGrowId
            ? { growId: verdictTargetsState.loadedGrowId, targets: verdictTargetsState.targets }
            : null
        }
        stageByTentId={dashboardStageByTentId(latestPerTent)}
      />
      {(scopedGrowId ?? activeGrowId) && (
        <GrowTargetsEditor
          open={targetsEditorOpen}
          onOpenChange={setTargetsEditorOpen}
          growId={scopedGrowId ?? activeGrowId ?? ""}
          growName={
            scopedGrowName ??
            grows.find((grow) => grow.id === (scopedGrowId ?? activeGrowId))?.name
          }
          onSaved={() => {
            targetsState.reload();
            shownGrowTargetsState.reload();
          }}
        />
      )}
      <details
        className="rounded-2xl border border-border bg-card p-4"
        data-testid="dashboard-existing-features"
        open={tents.length === 0}
      >
        <summary className="min-h-11 cursor-pointer font-semibold">
          Setup, checks, and other tools
        </summary>
      <GrowBreadcrumbs
        growId={urlGrowId}
        growName={scopedGrowName}
        current="Dashboard"
        section="dashboard"
      />
      {urlGrowId && (
        <ScopedGrowBanner
          growId={urlGrowId}
          growName={scopedGrowName}
          label="dashboard"
          clearHref={dashboardPath()}
          backHref={backHref}
        />
      )}
      <FieldNotebookScope
        growsLoading={growsLoading}
        growId={scopedGrowId ?? activeGrowId ?? null}
        tents={tents
          .filter((tent) => tent.growId === (scopedGrowId ?? activeGrowId))
          .map((tent) => ({ id: tent.id, name: tent.name }))}
        readingsByTent={fieldNotebookReadingsByTent}
        reloadRecent={scopedGrowId ? reload : undefined}
      />
      <TonightTentHomeCard
        selection={homeSelection}
        metrics={homeMetrics}
        lastLog={homeLastLog}
        logHref={withGrowId("/daily-check", homeTent?.growId ?? scopedGrowId)}
      />

      <div className="my-3">
        <PublicQuickLogHandoffCard className="mb-3" />
        <OnboardingChecklistCard vm={onboardingVm} />
      </div>

      <div className="my-3">
        <OperatorModeCallout />
      </div>

      <DashboardOperatorAccountReadModels growId={scopedGrowId} />

      <div className="my-3">
        <ReleaseReadinessOperatorCard />
      </div>

      {/* Lineage Repair stays below the core Quick Log + Environment loop.
          First-run guidance now has one canonical relationship-aware card
          above, so two checklists cannot disagree or compete on mobile. */}

      {/* The One-Tent Home card's Log is the page's single primary Log entry;
          AppShell owns the Quick Log sheet triggers (header button, mobile FAB).
          The "Log your first plant memory" CTA was a duplicate entry point and was removed.
          The same CTA remains on TentDetail where it is contextually unique. */}

      <DashboardPendingOutcomeReviewsCard scopedGrowId={scopedGrowId ?? null} />

      <DashboardDataSourceDisclosure
        scopedGrowId={scopedGrowId}
        hasAnyData={tents.length > 0 || plants.length > 0}
        hasGrow={grows.length > 0}
        onRetry={() => {
          void Promise.all([tentsQuery.refetch(), plantsQuery.refetch()]);
        }}
        snapshotSource={sensorState.status === "ok" ? sensorState.snapshot.source : undefined}
      />

      <DailyGrowCheckStatusCard
        className="mb-6"
        growId={scopedGrowId ?? null}
        // null while this scope's tents load (card stays loading); [] for a
        // grow with no tents (empty scope), never "every active tent".
        tentIds={dashboardTentScope.tentIds}
      />

      <DashboardDailyGrowCheckPanel scopedGrowId={scopedGrowId ?? null} className="mb-6" />

      <GuidedActionChecklistPanel scopedGrowId={scopedGrowId ?? null} className="mb-6" />

      {tents.length === 0 ? (
        <DashboardZeroTentEmptyState growId={activationGraph.growId} />
      ) : (
        <>
          <h2
            data-testid="dashboard-section-heading-environment"
            className="font-display text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mt-2 mb-1 md:mt-4"
          >
            Environment
          </h2>
          <section
            aria-labelledby="dashboard-environment-snapshot-heading"
            data-testid="dashboard-environment-snapshot"
            className="mb-6"
          >
            <div className="mb-2 flex min-w-0 flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h2
                  id="dashboard-environment-snapshot-heading"
                  className="font-display font-semibold text-base"
                >
                  Environment Snapshot
                </h2>
                <p className="text-xs text-muted-foreground break-words">
                  Latest reading per tent with honest source labels.
                </p>
              </div>
              <Button asChild size="sm" variant="ghost">
                <Link
                  to={sensorsPath(scopedGrowId)}
                  data-testid="dashboard-environment-snapshot-open-sensors"
                >
                  Open sensors <ArrowRight className="h-3 w-3" />
                </Link>
              </Button>
            </div>
            {(() => {
              const anyReading = latestPerTent.some((x) => !!x.last) || chartReadings.length > 0;
              const hasPendingTentRead = tentIds.some(
                (tentId) => sensorStatusByTent[tentId] === "loading",
              );
              const hasFailedTentRead = tentIds.some(
                (tentId) =>
                  sensorStatusByTent[tentId] === "error" ||
                  sensorStatusByTent[tentId] === "refresh_error",
              );
              const snapshotQuality = currentSensorSnapshot ? dashboardSensorQuality : null;
              const isStaleSnap =
                sensorState.status === "ok" &&
                !!sensorState.snapshot.ts &&
                isSnapshotStale(sensorState.snapshot, nowTick);
              const isInvalidSnap =
                !!snapshotQuality && snapshotQuality.suspiciousFields.length > 0;
              const isUnverifiedSnap =
                currentSensorSnapshot !== null &&
                currentSensorSnapshot.source !== "unavailable" &&
                dashboardHealthSnapshot === null;
              if (dashboardReadingsQuery.isLoading || (!anyReading && hasPendingTentRead)) {
                return (
                  <GrowDataLoadingState
                    resource="Environment snapshots"
                    testId="dashboard-environment-snapshot-loading"
                  />
                );
              }
              if (dashboardReadingsQuery.isError) {
                return (
                  <GrowDataLoadError
                    resource="Dashboard sensor history"
                    testId="dashboard-sensor-history-error"
                    message="Sensor history couldn't be loaded. No empty-state or environment conclusion is shown until that read succeeds."
                    onRetry={() => {
                      void dashboardReadingsQuery.refetch();
                    }}
                  />
                );
              }
              if (!anyReading && hasFailedTentRead) {
                return (
                  <GrowDataLoadError
                    resource="Environment snapshots"
                    testId="dashboard-environment-snapshot-error"
                    message="One or more tent reads failed. We can't confirm that sensor history is empty."
                  />
                );
              }
              if (!anyReading) {
                if (emptyEnvironment.kind !== "empty") {
                  return (
                    <div
                      data-testid={
                        emptyEnvironment.kind === "evidence"
                          ? "dashboard-environment-snapshot-evidence"
                          : `dashboard-environment-snapshot-evidence-${emptyEnvironment.kind}`
                      }
                      className="glass rounded-2xl p-6 space-y-2"
                      role="status"
                    >
                      <h3 className="font-display font-semibold text-base">
                        {emptyEnvironment.heading}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {emptyEnvironment.description}
                      </p>
                      {emptyEnvironment.kind === "evidence" && (
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto p-0"
                          onClick={() => {
                            latestEnvironmentRef.current?.scrollIntoView({ block: "start" });
                            latestEnvironmentRef.current?.focus({ preventScroll: true });
                          }}
                        >
                          Review saved environment evidence
                        </Button>
                      )}
                      {emptyEnvironment.kind === "error" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            void queryClient.invalidateQueries({
                              predicate: (query) =>
                                query.queryKey[0] === "latest-sensor-snapshot" &&
                                query.queryKey[2] === scopedGrowId,
                            });
                          }}
                        >
                          Retry environment evidence
                        </Button>
                      )}
                    </div>
                  );
                }
                return (
                  <div
                    data-testid="dashboard-environment-snapshot-empty"
                    className="glass rounded-2xl p-6 text-center"
                  >
                    <h3 className="font-display font-semibold text-base mb-1">
                      {emptyEnvironment.heading}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {emptyEnvironment.description}{" "}
                      <Link
                        to={sensorsPath(scopedGrowId)}
                        data-testid="dashboard-environment-snapshot-empty-sensors-link"
                        className="underline text-primary hover:opacity-80"
                      >
                        Set up a sensor.
                      </Link>
                    </p>
                    <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
                      {/* Sensors entry-point dedupe: a single primary "Go to
                      Sensors" CTA. Manual reading + Import sensor data
                      remain available as secondary anchors into the same
                      Sensors page (no new routes). */}
                      <Button asChild size="sm" className="gradient-leaf text-primary-foreground">
                        <Link
                          to={sensorsPath(scopedGrowId)}
                          data-testid="dashboard-environment-snapshot-go-to-sensors"
                          aria-label="Go to Sensors page"
                        >
                          Go to Sensors
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link
                          to={withGrowId("/sensors#manual-reading", scopedGrowId)}
                          data-testid="dashboard-environment-snapshot-add-manual-reading"
                          aria-label="Add manual sensor reading"
                        >
                          Add manual reading
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link
                          to={withGrowId("/sensors#csv-import", scopedGrowId)}
                          data-testid="dashboard-environment-snapshot-import-sensor-data"
                          aria-label="Import sensor data"
                        >
                          Import sensor data
                        </Link>
                      </Button>
                    </div>
                  </div>
                );
              }
              return (
                <>
                  {(isStaleSnap || isInvalidSnap || isUnverifiedSnap) && (
                    <div
                      data-testid="dashboard-environment-snapshot-status-banner"
                      data-state={
                        isUnverifiedSnap ? "unverified" : isInvalidSnap ? "invalid" : "stale"
                      }
                      className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200"
                    >
                      {isUnverifiedSnap
                        ? "Latest reading has unverified or simulated provenance — shown as context only, never as healthy sensor evidence."
                        : isInvalidSnap
                          ? "Latest reading looks invalid — not shown as current. Check the sensor source on the Sensors page."
                          : `Latest reading is stale (${describeCurrentStateStaleWindow(sensorState.snapshot.source)}) — not shown as current.`}
                    </div>
                  )}
                  <div className="grid lg:grid-cols-3 gap-4">
                    {(() => {
                      return (
                        <div className="lg:col-span-2 glass rounded-2xl p-4">
                          <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap">
                              <div>
                                <h2 className="font-display font-semibold">
                                  {chartTentName} · 7-day environment
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                  Temperature, humidity, VPD
                                </p>
                              </div>
                              {sharedLatest && (
                                <SensorSourceBadge
                                  source={sharedLatest.source}
                                  status={resolveDashboardSensorBadgeStatus(sharedLatest, nowTick)}
                                  testId="dashboard-tent-chart-source-badge"
                                />
                              )}
                            </div>
                            <Button asChild size="sm" variant="ghost">
                              <Link
                                to={sensorsPath(scopedGrowId)}
                                data-testid="dashboard-environment-snapshot-sensor-data"
                              >
                                Sensor data <ArrowRight className="h-3 w-3" />
                              </Link>
                            </Button>
                          </div>
                          {chartReadings.length === 0 ? (
                            <div
                              data-testid="dashboard-tent-chart-empty"
                              className="rounded-xl border border-border/40 bg-secondary/20 p-4 text-center text-sm text-muted-foreground"
                            >
                              No readings yet for {chartTentName}. Add a manual reading or connect a
                              sensor to see the 7-day environment here.
                            </div>
                          ) : (
                            <>
                              {/* Tranche 1 (additive): 24h ribbon with provenance band.
                                  SensorChart below is unchanged. */}
                              <EnvironmentRibbon
                                readings={chartReadings}
                                now={nowTick}
                                targetVpd={vpdTargetBandFromRange(
                                  targetsState.status === "ok"
                                    ? (targetsState.targets?.vpd ?? null)
                                    : null,
                                )}
                                title={`${chartTentName} · last 24 hours`}
                                testIdPrefix="dashboard-environment-ribbon"
                              />
                              <div className="mt-4">
                                <SensorChart
                                  data={chartReadings}
                                  exportData={dashboardExportReadings}
                                  tentNamesById={tentNamesById}
                                  exportDisabled={exportIncomplete}
                                  exportDisabledReason={
                                    chartQuickLogManualQuery.isError ||
                                    dashboardReadingsQuery.isError
                                      ? "Sensor or Quick Log history could not be checked — CSV export is disabled until all sources load."
                                      : "Refreshing sensor and Quick Log history…"
                                  }
                                  metric="temp"
                                  height={200}
                                />
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })()}

                    <div className="glass rounded-2xl p-4">
                      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="font-display font-semibold">Environment strip</h2>
                          {(() => {
                            if (!sharedLatest) return null;
                            return (
                              <SensorSourceBadge
                                source={sharedLatest.source}
                                status={resolveDashboardSensorBadgeStatus(sharedLatest, nowTick)}
                                testId="dashboard-env-strip-source-badge"
                              />
                            );
                          })()}
                        </div>
                        {(() => {
                          const rollup = computeStabilityRollup(
                            latestPerTent.map((x) => x.stability),
                          );
                          return (
                            <div
                              data-testid="dashboard-stability-rollup"
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${STABILITY_ROLLUP_TONE_CLASS[rollup.tone]}`}
                            >
                              {rollup.copy}
                            </div>
                          );
                        })()}
                      </div>

                      <QuickLogManualHistoryNotice
                        state={stripManualsReadState}
                        onRetry={() => {
                          void stripManuals.refetch();
                        }}
                        testIdPrefix="dashboard-manual-history"
                        className="mb-2"
                      />
                      <div className="space-y-2.5">
                        {latestPerTent.map(({ tent, envStage, stability, snapRows }) => {
                          const stabilityView = formatStabilityChipView(stability);
                          // Pending/failed reads must not masquerade as established
                          // absence or as data. Non-UUID ids (mock-fallback tents)
                          // are never queried — a uuid column cannot hold them, so
                          // their absence is established (parity with the Tents list).
                          const sensorReadStatus = isUuid(tent.id)
                            ? (sensorStatusByTent[tent.id] ?? "loading")
                            : "success";
                          const snapView = tentPanelSnapshotView(tent.id, envStage, snapRows);
                          const sensorReadStatusLabel =
                            sensorReadStatus === "loading"
                              ? "sensor data loading"
                              : sensorReadStatus === "error"
                                ? "sensor data unavailable"
                                : sensorReadStatus === "refresh_error"
                                  ? snapView.hasReading
                                    ? "sensor refresh unavailable, last loaded readings shown"
                                    : "sensor refresh unavailable, no last loaded readings"
                                  : null;
                          const manualHistoryLabel =
                            !isUuid(tent.id) || stripManualsReadState === "ready"
                              ? null
                              : stripManualsReadState === "unavailable"
                                ? QUICK_LOG_MANUAL_HISTORY_COPY.ariaUnavailable
                                : QUICK_LOG_MANUAL_HISTORY_COPY.ariaPending;
                          const ariaParts = [
                            tent.name,
                            sensorReadStatusLabel,
                            manualHistoryLabel,
                            snapView.hasReading ? `source ${snapView.sourceLabel}` : null,
                            snapView.hasReading
                              ? `last updated ${snapView.lastUpdatedDisplay}`
                              : null,
                            ...snapView.metrics.map(
                              (m) =>
                                `${m.label} ${m.display}${m.unit}${m.statusLabel ? ` (${m.statusLabel})` : ""}`,
                            ),
                          ].filter(Boolean);
                          return (
                            <Link
                              key={tent.id}
                              to={tentDetailPath(tent.id)}
                              aria-label={ariaParts.join(", ")}
                              data-testid={`dashboard-env-snapshot-tent-${tent.id}`}
                              className="block rounded-xl border border-border/40 p-3 hover:bg-secondary/30 transition"
                            >
                              <div className="flex items-center justify-between mb-1.5 gap-2 flex-wrap">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-medium text-sm">{tent.name}</span>
                                  <StageBadge stage={tent.stage as Stage} />
                                  {snapView.hasReading && (
                                    <span
                                      data-testid={`dashboard-env-snapshot-source-${tent.id}`}
                                      data-source-label={snapView.sourceLabel}
                                      className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide border-border/50 bg-secondary/40 text-muted-foreground"
                                    >
                                      {snapView.sourceLabel}
                                    </span>
                                  )}
                                </div>
                                {snapView.hasReading && (
                                  <span
                                    data-testid={`dashboard-env-snapshot-last-updated-${tent.id}`}
                                    className="text-[11px] text-muted-foreground"
                                  >
                                    Last updated {snapView.lastUpdatedDisplay}
                                  </span>
                                )}
                              </div>
                              {sensorReadStatus === "loading" ? (
                                <p
                                  className="text-xs text-muted-foreground animate-pulse"
                                  data-testid={`dashboard-env-snapshot-loading-${tent.id}`}
                                >
                                  Loading sensor data…
                                </p>
                              ) : sensorReadStatus === "error" ? (
                                <p
                                  className="text-xs text-muted-foreground"
                                  data-testid={`dashboard-env-snapshot-unavailable-${tent.id}`}
                                >
                                  Sensor data unavailable — readings couldn't be loaded.
                                </p>
                              ) : sensorReadStatus === "refresh_error" && !snapView.hasReading ? (
                                <p
                                  className="text-xs text-muted-foreground"
                                  data-testid={`dashboard-env-snapshot-refresh-unavailable-${tent.id}`}
                                >
                                  Sensor refresh unavailable — no last loaded readings are
                                  available.
                                </p>
                              ) : snapView.hasReading ? (
                                <div className="space-y-2">
                                  {sensorReadStatus === "refresh_error" && (
                                    <p
                                      className="text-xs text-amber-700 dark:text-amber-300"
                                      data-testid={`dashboard-env-snapshot-refresh-error-${tent.id}`}
                                    >
                                      Sensor refresh unavailable — last loaded readings shown.
                                    </p>
                                  )}
                                  <div className="flex flex-wrap gap-1.5">
                                    {snapView.metrics.map((m) => (
                                      <div
                                        key={m.key}
                                        data-testid={`dashboard-env-snapshot-metric-${tent.id}-${m.key}`}
                                        data-status={m.status}
                                        className="inline-flex items-center gap-1"
                                      >
                                        <MetricChip
                                          label={
                                            m.key === "temp" ? "T" : m.key === "rh" ? "RH" : "VPD"
                                          }
                                          value={m.display}
                                          unit={m.unit}
                                          status={m.chipStatus}
                                        />
                                        {m.statusLabel && (
                                          <span
                                            data-testid={`dashboard-env-snapshot-metric-status-${tent.id}-${m.key}`}
                                            className={
                                              m.status === "invalid"
                                                ? "text-[10px] uppercase tracking-wide text-destructive"
                                                : m.status === "stale"
                                                  ? "text-[10px] uppercase tracking-wide text-amber-600"
                                                  : "text-[10px] uppercase tracking-wide text-muted-foreground"
                                            }
                                          >
                                            {m.statusLabel}
                                          </span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ) : (
                                <p
                                  className="text-xs text-muted-foreground"
                                  data-testid={`dashboard-env-snapshot-no-data-${tent.id}`}
                                >
                                  No sensor data yet
                                </p>
                              )}
                              <div className="mt-1.5">
                                <StabilityChipDrilldown
                                  tentId={tent.id}
                                  tentName={tent.name}
                                  stability={stability}
                                  view={stabilityView}
                                />
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </section>
        </>
      )}

      <h2
        data-testid="dashboard-section-heading-needs-attention"
        className="font-display text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mt-4 mb-1"
      >
        Needs attention
      </h2>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="glass rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            {/* h3: nested under the "Needs attention" section H2 above —
                keeping both as H2 rendered two identical visible H2s. */}
            <h3 className="font-display font-semibold">Needs attention</h3>
            <Button asChild size="sm" variant="ghost">
              <Link to={alertsPath()}>
                All alerts <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </div>
          {openAlertsView.kind !== "known" && (
            <p
              className="text-sm text-muted-foreground"
              role="status"
              data-testid="dashboard-active-alerts-unknown"
              data-kind={openAlertsView.kind}
            >
              {openAlertsView.detail}
            </p>
          )}
          {openAlertsView.kind === "known" && recentAlerts.length === 0 && (
            <div
              className="rounded-xl border border-dashed border-border/50 p-3"
              role="status"
              aria-label="No active alerts"
              data-testid="dashboard-active-alerts-empty"
            >
              <p className="text-sm font-medium">No active alerts right now.</p>
              <p className="text-xs text-muted-foreground mt-1">
                Log a manual reading or review your sensor setup to keep this grow's signal strong.
              </p>
            </div>
          )}
          <ul className="space-y-2">
            {recentAlerts.map((a) => (
              <li
                key={a.id}
                className="rounded-xl border border-border/40 p-3"
                data-testid="dashboard-active-alert-item"
              >
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <SeverityBadge severity={a.severity === "watch" ? "warning" : a.severity} />
                  {a.metric && (
                    <span className="inline-flex items-center rounded-full border border-border/40 bg-secondary/30 px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                      {a.metric}
                    </span>
                  )}
                  {a.source && (
                    <span className="inline-flex items-center rounded-full border border-border/40 bg-secondary/30 px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                      {a.source}
                    </span>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                  </span>
                </div>
                <p className="text-sm font-medium">{a.title}</p>
                <AlertReasonText reason={a.reason} className="text-xs text-muted-foreground" />
              </li>
            ))}
          </ul>
        </div>

        <div className="glass rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-semibold">AI insights</h2>
            <Button asChild size="sm" variant="ghost">
              <Link to="/doctor">
                Open Doctor <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </div>
          <div
            className="rounded-xl border border-dashed border-border/50 p-4 text-center"
            role="status"
            aria-label="AI insights empty state"
          >
            <p className="text-sm font-medium">No AI insights yet.</p>
            <p className="text-xs text-muted-foreground mt-1">
              AI insights will appear after enough grow context is available.
            </p>
          </div>
        </div>
      </div>

      {/* One-Tent Home: the equal-weight KPI wall is summary context, not
          first-fold content. It sits below the daily loop, Environment and
          Needs attention. */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <KpiCard label="Active tents" value={tents.length} icon={<Box className="h-3.5 w-3.5" />} />
        <KpiCard
          label="Plants"
          value={plants.length}
          icon={<Sprout className="h-3.5 w-3.5" />}
          hint={`${plants.filter((p) => p.health === "healthy").length} marked healthy · user-assigned, not sensor-derived`}
          accent="success"
        />
        <KpiCard
          label="Open alerts"
          value={openAlertsView.kpiValue}
          icon={<AlertTriangle className="h-3.5 w-3.5" />}
          accent={openAlertsView.accent}
        />
      </div>
      {scopedGrowId ? (
        <>
          <DashboardSensorHealthSummary
            summary={buildDashboardSensorHealthSummary(sensorState)}
            activeAlertCount={openAlerts}
            alertsKnown={openAlertsView.kind === "known"}
            growId={scopedGrowId}
            className="mt-4"
          />
          <section
            id="latest-environment"
            ref={latestEnvironmentRef}
            tabIndex={-1}
            className="glass rounded-2xl p-4 mt-4 scroll-mt-24"
            aria-label="Latest environment"
          >
            <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
              <div>
                <h2 className="font-display font-semibold">Latest Environment</h2>
                <p className="text-xs text-muted-foreground">
                  Grow-scoped detail with per-tent filter and persisted alerts. Not live device
                  control.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {selectableTents.length > 1 && (
                  <Select
                    value={tentSelection}
                    onValueChange={(v) => setTentSelection(v as TentSelection)}
                  >
                    <SelectTrigger
                      className="h-7 text-xs w-[140px]"
                      aria-label="Tent filter"
                      data-testid="latest-env-tent-select"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All tents</SelectItem>
                      {selectableTents.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Link
                  to={timelinePath(scopedGrowId)}
                  className="text-xs text-primary hover:underline"
                >
                  Open Timeline →
                </Link>
              </div>
            </div>
            {/* Known means this grow's read succeeded, not a previous scope's. */}
            {openAlertsView.kind === "known" && (
              <div
                className="mb-3 text-xs text-muted-foreground"
                data-testid="latest-env-persisted-count"
              >
                {persistedOpenCount > 0 ? (
                  <>
                    <Link to={alertsPath()} className="text-primary hover:underline">
                      {persistedOpenCount} persisted open alert
                      {persistedOpenCount === 1 ? "" : "s"}
                    </Link>{" "}
                    for this grow.
                  </>
                ) : (
                  "No persisted open alerts for this grow."
                )}
              </div>
            )}
            {snapshotReadState.pendingNotice && (
              <p
                role="status"
                className="text-sm text-muted-foreground"
                data-testid="latest-env-read-status"
              >
                {snapshotReadState.pendingNotice}
              </p>
            )}
            {sensorState.status === "loading" ||
            sensorState.status === "idle" ? null : sensorState.status === "unavailable" ? (
              <p className="text-sm text-muted-foreground">Sensor data unavailable.</p>
            ) : sensorState.snapshot.source === "unavailable" ? (
              snapshotReadState.pendingNotice ? null : (
                <p className="text-sm text-muted-foreground">No sensor data yet.</p>
              )
            ) : (
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {snapshotReadState.pendingNotice ? "Last loaded · " : null}
                    {sensorState.snapshot.source === "csv"
                      ? buildSensorSourceDisplayLabel({
                          source: "csv",
                          csvVendor: sensorState.snapshot.csvVendor,
                        })
                      : formatSensorSourceLabel({
                          source: sensorState.snapshot.source,
                          deviceId: sensorState.snapshot.device_id ?? null,
                        })}
                  </Badge>
                  {sensorState.snapshot.ts && (
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(sensorState.snapshot.ts), {
                        addSuffix: true,
                      })}
                    </span>
                  )}
                  {isSnapshotStale(sensorState.snapshot) && (
                    <Badge
                      variant="outline"
                      className="text-[10px] uppercase border-amber-500 text-amber-600"
                    >
                      Stale reading
                    </Badge>
                  )}
                </div>
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
                  {[
                    {
                      label: "Temperature",
                      value: formatTemperatureDisplay(sensorState.snapshot.temp, { digits: 1 }),
                    },
                    { label: "Humidity", value: formatValue(sensorState.snapshot.rh, "%") },
                    // A blank-VPD pair newer than the stored VPD shows its
                    // calculated VPD, as the Stage card and alerts do (VER-535).
                    (() => {
                      const vpd = dashboardLatestEnvironmentVpd(sensorState.snapshot, nowTick);
                      return { label: vpd.label, value: formatValue(vpd.kpa, " kPa", 2) };
                    })(),
                    { label: "Soil water", value: formatValue(sensorState.snapshot.soil, "%") },
                    {
                      label: "Soil EC",
                      value: formatValue(sensorState.snapshot.soil_ec, " mS/cm", 2),
                    },
                    {
                      label: "Soil temp",
                      value: formatTemperatureDisplay(sensorState.snapshot.soil_temp, {
                        digits: 1,
                      }),
                    },
                    { label: "PPFD", value: formatValue(sensorState.snapshot.ppfd, " µmol", 0) },
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="rounded-lg border border-border/40 bg-secondary/20 p-2"
                    >
                      <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {m.label}
                      </dt>
                      <dd className="text-sm font-medium">{m.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </section>

          <section
            className="glass rounded-2xl p-4 mt-4"
            aria-label="Latest EcoWitt Snapshot"
            data-testid="dashboard-ecowitt-section"
          >
            <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
              <div>
                <h2 className="font-display font-semibold">Latest EcoWitt Snapshot</h2>
                <p className="text-xs text-muted-foreground">
                  Most recent EcoWitt reading for the selected tent. Not live device control.
                </p>
              </div>
            </div>
            {tentSelection === "all" ? (
              <p
                data-testid="dashboard-ecowitt-select-tent"
                className="text-sm text-muted-foreground"
              >
                Select a tent to view EcoWitt readings.
              </p>
            ) : (
              <EcowittLatestSnapshotCard
                tentId={tentSelection}
                tentName={selectableTents.find((t) => t.id === tentSelection)?.name}
                title="Latest EcoWitt Snapshot"
              />
            )}
          </section>
          {currentSensorSnapshot && (
            <section className="glass rounded-2xl p-4 mt-4" aria-label="Sensor Data Quality">
              {(() => {
                const q = dashboardSensorQuality;
                const tone =
                  q.quality === "good"
                    ? "border-emerald-500 text-emerald-600"
                    : q.quality === "watch"
                      ? "border-amber-500 text-amber-600"
                      : "border-muted-foreground text-muted-foreground";
                return (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <h2 className="font-display font-semibold">Sensor Data Quality</h2>
                        <p className="text-xs text-muted-foreground">
                          Heuristic check of the latest snapshot. Not a plant-health diagnosis.
                        </p>
                      </div>
                      <Link
                        to={timelinePath(scopedGrowId)}
                        className="text-xs text-primary hover:underline"
                      >
                        Inspect history →
                      </Link>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <Badge variant="outline" className={`text-[10px] uppercase ${tone}`}>
                        {q.headline}
                      </Badge>
                      {q.suspiciousFields.length > 0 && (
                        <span className="text-xs text-muted-foreground">
                          Suspicious: {q.suspiciousFields.join(", ")}
                        </span>
                      )}
                    </div>
                    {q.reasons.length > 0 && (
                      <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-0.5">
                        {q.reasons.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })()}
            </section>
          )}
          <div className="my-3">
            <LineageRepairCta />
          </div>
          <h2
            data-testid="dashboard-section-heading-advanced"
            className="font-display text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mt-6 mb-1"
          >
            Advanced
          </h2>
          <section className="glass rounded-2xl p-4 mt-2" aria-label="Environment Trends">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="font-display font-semibold">Environment Trends</h2>
                <p className="text-xs text-muted-foreground">
                  Recent readings summary. Not a plant-health diagnosis.
                </p>
              </div>
              <Link
                to={timelinePath(scopedGrowId)}
                className="text-xs text-primary hover:underline"
              >
                Open Timeline →
              </Link>
            </div>
            {isDashboardSupplementalLoading(trendsState.status) ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : trendsState.status === "idle" ? (
              <p className="text-sm text-muted-foreground">
                Environment trends have not started for this view.
              </p>
            ) : trendsState.status === "unavailable" ? (
              <p className="text-sm text-muted-foreground">Trend data unavailable.</p>
            ) : trendsState.trends.status === "empty" ? (
              <p className="text-sm text-muted-foreground">No trend data yet.</p>
            ) : (
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {trendsState.trends.headline}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {trendsState.trends.count} reading
                    {trendsState.trends.count === 1 ? "" : "s"}
                  </span>
                  {trendsState.trends.latestTs && (
                    <span className="text-xs text-muted-foreground">
                      · latest{" "}
                      {formatDistanceToNow(new Date(trendsState.trends.latestTs), {
                        addSuffix: true,
                      })}
                    </span>
                  )}
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {SOURCE_LABEL[trendsState.trends.source]}
                  </Badge>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                  {[
                    {
                      label: "Temperature",
                      avg: formatTemperatureDisplay(trendsState.trends.temp.avg, { digits: 1 }),
                      range: `${formatTemperatureDisplay(trendsState.trends.temp.min, { digits: 1 })} – ${formatTemperatureDisplay(trendsState.trends.temp.max, { digits: 1 })}`,
                    },
                    {
                      label: "Humidity",
                      avg: formatValue(trendsState.trends.rh.avg, "%"),
                      range: `${formatValue(trendsState.trends.rh.min, "%")} – ${formatValue(trendsState.trends.rh.max, "%")}`,
                    },
                    {
                      label: "VPD",
                      avg: formatValue(trendsState.trends.vpd.avg, " kPa", 2),
                      range: `${formatValue(trendsState.trends.vpd.min, " kPa", 2)} – ${formatValue(trendsState.trends.vpd.max, " kPa", 2)}`,
                    },
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="rounded-lg border border-border/40 bg-secondary/20 p-2"
                    >
                      <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {m.label} · avg
                      </dt>
                      <dd className="text-sm font-medium">{m.avg}</dd>
                      <dd className="text-[11px] text-muted-foreground">range {m.range}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </section>
          <section className="glass rounded-2xl p-4 mt-4" aria-label="Target Comparison">
            {(() => {
              const snap = dashboardHealthSnapshot;
              const targets = targetsState.status === "ok" ? targetsState.targets : null;
              const result = compareSnapshotToTargets(snap, targets);
              const tone =
                result.status === "in_range"
                  ? "border-emerald-500 text-emerald-600"
                  : result.status === "out_of_range"
                    ? "border-amber-500 text-amber-600"
                    : "border-muted-foreground text-muted-foreground";
              return (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <h2 className="font-display font-semibold">Target Comparison</h2>
                      <p className="text-xs text-muted-foreground">
                        Latest snapshot vs configured grow targets. Not a plant-health diagnosis.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Link
                        to={timelinePath(scopedGrowId)}
                        className="text-xs text-primary hover:underline"
                      >
                        Inspect history →
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setTargetsEditorOpen(true)}
                      >
                        Edit targets
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <Badge variant="outline" className={`text-[10px] uppercase ${tone}`}>
                      {result.headline}
                    </Badge>
                    {result.status === "missing_targets" && (
                      <span className="text-xs text-muted-foreground">
                        No grow targets configured.
                      </span>
                    )}
                  </div>
                  {result.metrics.length > 0 && (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                      {result.metrics.map((m) => {
                        const valueText = m.value === null ? "Unknown" : String(m.value);
                        const rangeText =
                          m.min === null && m.max === null
                            ? "No target set"
                            : `${m.min ?? "—"} – ${m.max ?? "—"}`;
                        const stateTone =
                          m.state === "low" || m.state === "high"
                            ? "text-amber-600"
                            : m.state === "in_range"
                              ? "text-emerald-600"
                              : "text-muted-foreground";
                        return (
                          <div
                            key={m.metric}
                            className="rounded-lg border border-border/40 bg-secondary/20 p-2"
                          >
                            <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              {m.label}
                            </dt>
                            <dd className="text-sm font-medium">
                              {valueText}{" "}
                              <span className={`text-xs ${stateTone}`}>
                                ({m.state.replace("_", " ")})
                              </span>
                            </dd>
                            <dd className="text-[11px] text-muted-foreground">
                              target {rangeText}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  )}
                  {result.reasons.length > 0 && (
                    <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-0.5 mt-2">
                      {result.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  )}
                  {(() => {
                    // The capture-derived VPD the alerts grade, so a manual
                    // temperature and RH with no stored VPD is not "—" here (#3134),
                    // behind Tonight's fences and dated by its own capture (#3135).
                    const stageVpd = dashboardStageCardVpd(
                      snap,
                      dashboardAlertSnapshot,
                      Date.now(),
                    );
                    const vpdValue = stageVpd.value;
                    const stale = stageVpd.stale;
                    const vpd = classifyVpdAgainstStage({
                      value: vpdValue,
                      stage: alertContextStage,
                      stale,
                    });
                    // Stale is never green: the shared chip rule decides (#3135 follow-up).
                    const tone = dashboardStageVpdTone(vpd);
                    const toneCls =
                      tone === "ok"
                        ? "border-emerald-500 text-emerald-600"
                        : tone === "warn"
                          ? "border-amber-500 text-amber-600"
                          : "border-muted-foreground text-muted-foreground";
                    const rangeText =
                      vpd.band.min === null && vpd.band.max === null
                        ? "no active VPD target"
                        : `${vpd.band.min ?? "—"}–${vpd.band.max ?? "—"} kPa`;
                    return (
                      <div
                        className="mt-3 rounded-lg border border-border/40 bg-secondary/10 p-2"
                        aria-label="Stage-aware VPD"
                        data-testid="dashboard-stage-aware-vpd"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className={`text-[10px] uppercase ${toneCls}`}>
                            Stage VPD · {vpd.band.stage.replace("_", " ")}
                          </Badge>
                          <span className="text-xs">
                            {stageVpd.invalid
                              ? "Invalid"
                              : vpd.value === null
                                ? "—"
                                : `${vpd.value.toFixed(2)} kPa`}
                            {stageVpd.invalid ? null : (
                              <>
                                {" "}
                                <span className="text-muted-foreground">(target {rangeText})</span>
                              </>
                            )}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {stageVpd.invalid
                            ? dashboardStageVpdInvalidText(stageVpd.invalidReason ?? "inputs")
                            : `${vpd.label}. ${vpd.band.helper}`}
                        </p>
                        {vpd.classification === "stage_unknown" && (
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {VPD_STAGE_HELPER_TEXT}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })()}
          </section>
          <section className="glass rounded-2xl p-4 mt-4" aria-label="Environment Alerts">
            {(() => {
              const snap = dashboardAlertSnapshot;
              const quality = dashboardSensorQuality;
              const targetsCmp = compareSnapshotToTargets(
                snap,
                targetsState.status === "ok" ? targetsState.targets : null,
              );
              const alerts = buildEnvironmentAlerts({
                snapshot: snap,
                quality,
                targets: targetsCmp,
                stage: alertContextStage,
                now: nowTick,
              });
              // Candidates above are DISPLAY-scoped and stay source-aware, so a
              // manual reading current for 24h still shows its warning. Saving
              // one writes a `public.alerts` row stamped first_seen_at = now(),
              // which is the tighter live-window bar — the same gate the
              // automatic persistence path uses. Without this, the manual Save
              // button would bypass the invariant the automatic path enforces.
              // Render-time value, used ONLY for the button's affordance. It
              // ages: `now` defaults to the current clock, so a snapshot that
              // was inside the window at render can be outside it by the time
              // the grower clicks (between useNowTick ticks, or while a
              // background tab's timers are throttled). The write itself must
              // therefore re-evaluate — see the handler below.
              //
              // Deliberately `currentSensorSnapshot`, NOT `snap`: `snap` is
              // already health-filtered to null for any non-live/manual source
              // (dashboardSnapshotForHealthyCues), so the reason gate would see
              // "no snapshot" for a sim/CSV/diary reading that is actually
              // present, just ineligible. Passing the unfiltered snapshot lets
              // "context_only_source" reach the grower instead of misreporting
              // a real (if untrusted) reading as no reading at all.
              const saveBlockedReason =
                describeAlertSaveBlock({
                  snapshot: currentSensorSnapshot,
                  quality: quality.quality,
                }) ?? stageSaveBlock;
              const canPersistAlerts = saveBlockedReason === null;
              const vpdStageMissing =
                snap?.vpd != null && normalizeVpdStage(alertContextStage) === "unknown";
              return (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <h2 className="font-display font-semibold">Environment Alerts</h2>
                      <p className="text-xs text-muted-foreground">
                        Read-only summary of data quality and target status. Not a plant-health
                        diagnosis. Not device control.
                      </p>
                    </div>
                  </div>
                  {vpdStageMissing && (
                    <VpdStageMissingBadge
                      testId="dashboard-vpd-stage-missing-badge"
                      className="mb-2"
                    />
                  )}
                  {snapshotReadState.pendingNotice ? (
                    <p role="status" className="text-sm text-muted-foreground">
                      {snapshotReadState.pendingNotice}
                    </p>
                  ) : alerts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{EMPTY_ALERTS_MESSAGE}</p>
                  ) : (
                    <ul className="space-y-2">
                      {alerts.map((a) => {
                        const tone =
                          a.severity === "critical"
                            ? "border-destructive text-destructive"
                            : a.severity === "warning"
                              ? "border-amber-500 text-amber-600"
                              : a.severity === "watch"
                                ? "border-amber-400 text-amber-500"
                                : "border-muted-foreground text-muted-foreground";
                        return (
                          <li
                            key={a.id}
                            className="rounded-lg border border-border/40 bg-secondary/20 p-2 text-sm"
                          >
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <Badge variant="outline" className={`text-[10px] uppercase ${tone}`}>
                                {a.severity}
                              </Badge>
                              <span className="font-medium text-sm">{a.title}</span>
                            </div>
                            <AlertReasonText
                              reason={a.reason}
                              className="text-xs text-muted-foreground"
                            />
                            {scopedGrowId && (
                              <div className="mt-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={!canPersistAlerts}
                                  title={saveBlockedReason ?? undefined}
                                  onClick={async () => {
                                    // Re-evaluate against the CURRENT clock.
                                    // The render-time value is a cached boolean
                                    // that goes stale as the snapshot ages, so
                                    // checking it here would only re-read the
                                    // same answer and could still write an
                                    // expired reading as a brand-new alert.
                                    // `currentSensorSnapshot`, not `snap` — see
                                    // the render-time comment above for why.
                                    const blockedNow =
                                      describeAlertSaveBlock({
                                        snapshot: currentSensorSnapshot,
                                        quality: quality.quality,
                                      }) ?? stageSaveBlock;
                                    if (blockedNow !== null) {
                                      toast.error(blockedNow);
                                      return;
                                    }
                                    try {
                                      const saved = await saveAlert({
                                        grow_id: scopedGrowId,
                                        tent_id: manualAlertTentId,
                                        severity: a.severity,
                                        title: a.title,
                                        reason: a.reason,
                                        metric: typeof a.metric === "string" ? a.metric : null,
                                      });
                                      try {
                                        await logAlertEvent({
                                          alert_id: saved.id,
                                          grow_id: scopedGrowId,
                                          event_type: "created",
                                          new_status: "open",
                                        });
                                        toast.success("Alert saved", {
                                          action: {
                                            label: "View",
                                            onClick: () =>
                                              window.location.assign(alertDetailPath(saved.id)),
                                          },
                                        });
                                      } catch (logErr) {
                                        toast.warning(
                                          `Alert saved, but audit log failed: ${(logErr as Error).message}`,
                                        );
                                      }
                                    } catch (err) {
                                      toast.error(
                                        `Failed to save alert: ${(err as Error).message}`,
                                      );
                                    }
                                  }}
                                >
                                  Save alert
                                </Button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })()}
          </section>
          <h2
            data-testid="dashboard-section-heading-recent-activity"
            className="font-display text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mt-6 mb-1"
          >
            Recent activity
          </h2>
          <div className="grid min-w-0 lg:grid-cols-2 gap-4 mt-2">
            <section className="min-w-0 glass rounded-2xl p-4" aria-label="Recent activity">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="font-display font-semibold">Recent Activity</h2>
                <Link
                  to={timelinePath(scopedGrowId)}
                  className="text-xs text-primary hover:underline"
                >
                  View full Timeline →
                </Link>
              </div>
              {/* Recovery prompt only on a successful read: "unavailable" is
                  unknown, and unknown must never render as measured absence. */}
              {recent.status === "ok" && (
                <GrowRecoveryPrompt
                  growId={scopedGrowId}
                  items={recent.items}
                  testId="dashboard-no-recent-check-in-recovery"
                />
              )}
              {isDashboardSupplementalLoading(recent.status) ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : recent.status === "idle" ? (
                <p className="text-sm text-muted-foreground">
                  Recent activity has not started for this view.
                </p>
              ) : recent.status === "unavailable" ? (
                <p className="text-sm text-muted-foreground">Recent activity unavailable.</p>
              ) : recent.status === "ok" && recent.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">No recent activity yet.</p>
              ) : recent.status === "ok" ? (
                <ul className="space-y-2">
                  {recent.items.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-border/40 bg-secondary/20 p-2 text-sm"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-[10px] uppercase">
                          {item.kind === "diary" ? "Diary Entry" : "Action Queue Event"}
                        </Badge>
                        <span className="min-w-0 text-xs truncate">{item.title}</span>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(item.ts), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                      {item.detail && (
                        <p className="text-xs mt-1 italic text-muted-foreground">{item.detail}</p>
                      )}
                      {item.href && (
                        <Link to={item.href} className="text-xs text-primary hover:underline">
                          View details →
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>

            <section
              className="min-w-0 glass rounded-2xl p-4"
              aria-label="Pending actions"
              data-testid="dashboard-approval-queue-section"
            >
              <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
                <div>
                  <h2 className="font-display font-semibold">Pending Actions</h2>
                  <p
                    className="text-xs text-muted-foreground"
                    data-testid="dashboard-approval-queue-subtitle"
                  >
                    Approval-Required Action Queue · Verdant suggests, you approve.
                  </p>
                </div>
                <Link
                  to={actionsPath(scopedGrowId)}
                  className="text-xs text-primary hover:underline"
                >
                  View all actions →
                </Link>
              </div>
              <SafeByDesignNotice
                variant="compact"
                className="mb-3"
                testId="dashboard-approval-queue-safe-by-design"
              />
              {isDashboardSupplementalLoading(pending.status) ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : pending.status === "idle" ? (
                <p className="text-sm text-muted-foreground">
                  Pending actions have not started for this view.
                </p>
              ) : pending.status === "unavailable" ? (
                <p className="text-sm text-muted-foreground">Pending actions unavailable.</p>
              ) : pending.status === "ok" && pending.items.length === 0 ? (
                <div
                  data-testid="dashboard-approval-queue-empty"
                  className="rounded-lg border border-dashed border-border/60 bg-secondary/10 p-3 text-sm"
                >
                  <p className="font-medium">{APPROVAL_QUEUE_EMPTY_COPY.title}</p>
                  <span className="sr-only">No pending actions.</span>
                  <p className="text-xs text-muted-foreground mt-1">
                    {APPROVAL_QUEUE_EMPTY_COPY.hint}
                  </p>
                </div>
              ) : pending.status === "ok" ? (
                <ul className="space-y-2">
                  {pending.items.map((a) => {
                    const severity = mapRiskToSeverity(a.risk_level);
                    const tentName = a.tent_id && tents.find((t) => t.id === a.tent_id)?.name;
                    return (
                      <li
                        key={a.id}
                        data-testid="dashboard-approval-queue-item"
                        className="rounded-lg border border-border/40 bg-secondary/20 p-3 text-sm"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <SeverityBadge severity={severity} />
                          <Badge variant="outline" className="text-[10px] uppercase">
                            {a.risk_level} risk
                          </Badge>
                          <span className="min-w-0 text-xs font-medium truncate">
                            {sanitizeActionCopy(a.suggested_change)}
                          </span>
                          <span className="ml-auto text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(a.created_at), {
                              addSuffix: true,
                            })}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-1.5 flex-wrap text-[10px]">
                          {tentName ? (
                            <Badge
                              variant="outline"
                              className="font-normal"
                              data-testid="dashboard-approval-queue-item-tent"
                            >
                              Tent: {tentName}
                            </Badge>
                          ) : null}
                          {a.source ? (
                            <Badge
                              variant="outline"
                              className="font-normal"
                              data-testid="dashboard-approval-queue-item-source"
                            >
                              Source: {a.source}
                            </Badge>
                          ) : null}
                          <Badge
                            variant="outline"
                            className="font-normal"
                            data-testid="dashboard-approval-queue-item-status"
                          >
                            Status: {a.status}
                          </Badge>
                        </div>
                        {a.reason && (
                          <p className="text-xs mt-2 italic text-muted-foreground">
                            {localizeReadingAtTimestamps(
                              sanitizeActionCopy(stripBackPointerTokens(a.reason)),
                            )}
                          </p>
                        )}
                        <div className="mt-2 flex items-center gap-2 flex-wrap">
                          <Button
                            asChild
                            size="sm"
                            className="gradient-leaf text-primary-foreground"
                            data-testid="dashboard-approval-queue-item-approve"
                          >
                            <Link
                              to={actionDetailPath(a.id)}
                              aria-label={`Review and approve: ${sanitizeActionCopy(a.suggested_change)}`}
                              title="Approval-only — no device control is executed"
                            >
                              Review &amp; Approve
                            </Link>
                          </Button>
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            data-testid="dashboard-approval-queue-item-dismiss"
                          >
                            <Link
                              to={actionDetailPath(a.id)}
                              aria-label={`Dismiss: ${sanitizeActionCopy(a.suggested_change)}`}
                              title="Opens the action detail to record a dismissal"
                            >
                              Dismiss
                            </Link>
                          </Button>
                          <span className="text-[10px] text-muted-foreground">
                            Approving here records your decision. It never sends a command to fans,
                            lights, pumps, or any equipment.
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </section>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground mt-4">Select a grow to see scoped activity.</p>
      )}
      </details>
    </div>
  );
}
