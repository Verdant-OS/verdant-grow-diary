import VpdStageMissingBadge from "@/components/VpdStageMissingBadge";
import TimelineGrowVisitRecorder from "@/components/TimelineGrowVisitRecorder";
import EcowittTentSnapshotV0Card from "@/components/EcowittTentSnapshotV0Card";
import EnvironmentStabilityCard from "@/components/EnvironmentStabilityCard";
import WateringCadenceHistoryStrip from "@/components/WateringCadenceHistoryStrip";
import DrybackMonitoringStrip from "@/components/DrybackMonitoringStrip";
import TentAiDoctorSessionsPanel from "@/components/TentAiDoctorSessionsPanel";
import { CaptureFreshness } from "@/lib/captureFreshnessRules";
import { computeEnvironmentStability } from "@/lib/environmentStabilityRules";
import { formatTentHeaderDescription, formatTentLightLine } from "@/lib/tentDetailBlankFieldRules";
import { useParams, Link, useSearchParams } from "@/lib/react-router-compat";
import { useHasRole } from "@/hooks/useHasRole";
import { SensorDevToolingAccess } from "@/lib/sensorDevToolingAccess";
import { useEffect, useMemo, useState, useRef } from "react";
import { useAuth } from "@/store/auth";
import { useNowTick } from "@/hooks/useNowTick";
import { formatDistanceToNow } from "date-fns";
import PageHeader from "@/components/PageHeader";
import StageBadge from "@/components/StageBadge";
import MetricChip from "@/components/MetricChip";
import SensorChart from "@/components/SensorChart";
import EmptyState from "@/components/EmptyState";
import GrowDataSourceDisclosure from "@/components/GrowDataSourceDisclosure";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import QuickLogV2Fab from "@/components/QuickLogV2Fab";
import { ArrowLeft, Box, Lightbulb, Plus, Archive, GitMerge } from "lucide-react";
import CreatePlantDialog from "@/components/CreatePlantDialog";
import AddExistingPlantDialog from "@/components/AddExistingPlantDialog";
import PlantCardActionsMenu from "@/components/PlantCardActionsMenu";
import { DetailGrowContextLine } from "@/components/DetailGrowContextLine";
import OneTentLoopNextStepCard from "@/components/OneTentLoopNextStepCard";
import TentCardActionsMenu from "@/components/TentCardActionsMenu";
import PlantPhoto from "@/components/PlantPhoto";
import TentManualSnapshotChangeContext from "@/components/TentManualSnapshotChangeContext";
import TentManualSnapshotHistoryList, {
  type ManualSnapshotHistoryReading,
} from "@/components/TentManualSnapshotHistoryList";
import { useTentManualEnvironmentEvents } from "@/hooks/useTentManualEnvironmentEvents";
import { useTentManualDiarySnapshots } from "@/hooks/useTentManualDiarySnapshots";
import { buildTentManualHistoryRead } from "@/lib/tentManualEnvironmentEventRules";
import ManualSnapshotTimelineSection from "@/components/ManualSnapshotTimelineSection";
import TimelineMemorySection from "@/components/TimelineMemorySection";
import { TimelineMemoryFilterProvider } from "@/lib/timelineMemoryFilterContext";
import QuickLogGroupedTimelineSection from "@/components/QuickLogGroupedTimelineSection";

import ImportedSensorHistoryPanel from "@/components/ImportedSensorHistoryPanel";
import { resolveImportedSensorHistoryReadStatus } from "@/lib/importedSensorHistoryViewModel";
import { resolveImportedHistoryHandoffReadStatus } from "@/lib/importedSensorHistoryAiDoctorHandoffRules";
import TentSensorWebhookSettingsCard from "@/components/TentSensorWebhookSettingsCard";
import TentBridgeTokensCard from "@/components/TentBridgeTokensCard";
import TentSensorSourceHealthCard from "@/components/TentSensorSourceHealthCard";
import SensorSnapshotTruthStrip from "@/components/SensorSnapshotTruthStrip";
import { buildSensorSnapshotReadModel } from "@/lib/sensors/sensorSnapshotReadModel";
import { useSensorReadings } from "@/hooks/use-sensor-readings";
import { useSensorsQuickLogManualReadings } from "@/hooks/useSensorsQuickLogManualReadings";
import { groupSensorReadingRows } from "@/lib/growAdapters";
import {
  resolveDisplayedVpdObservation,
  resolveManualHistoryReadState,
  buildSharedVpdStabilityInputs,
} from "@/lib/vpdStabilityInputRules";
import QuickLogManualHistoryNotice from "@/components/QuickLogManualHistoryNotice";
import { formatSensorSourceLabel } from "@/lib/manualSensorSourceLabel";
import {
  useImportedSensorHistory,
  IMPORTED_SENSOR_HISTORY_QUERY_LIMIT,
} from "@/hooks/useImportedSensorHistory";
import { useCsvHistoryWindow } from "@/hooks/useCsvHistoryWindow";
import { useGrowTent, useGrowPlants, getGrowDataMeta } from "@/hooks/useGrowData";
import { useGrows } from "@/store/grows";
import { resolveTentEnvironmentStage, resolveTentGrowStage } from "@/lib/tentEnvironmentStageRules";
import { buildTentSensorChartSeries, buildTentSensorHeaderView } from "@/lib/tentSensorChartRules";
import {
  countsAsNonBlockingTentPlant,
  resolveVerifiedAssignedPlantCount,
} from "@/lib/tentManagementRules";
import { buildTentPlantListReadView } from "@/lib/tentPlantListReadStateRules";
import {
  convertCelsiusForDisplay,
  getTemperatureUnitSymbol,
} from "@/lib/temperatureUnitPreference";
import { formatSensorValue } from "@/lib/sensorFormat";
import {
  filterVisiblePlants,
  getActivePlantCount,
  getArchivedPlantLabel,
  shouldShowArchivedToggle,
  withGrowArchiveVisibility,
} from "@/lib/archivedPlantVisibilityRules";
import { ArchivedPlantsToggle } from "@/components/ArchivedPlantsToggle";
import {
  classifyVpdAgainstStage,
  normalizeVpdStage,
  vpdMetricChipStatus,
  VPD_STAGE_HELPER_TEXT,
} from "@/lib/vpdStageTargetRules";
import {
  classifyTempAgainstStage,
  classifyRhAgainstStage,
  environmentMetricChipStatus,
} from "@/lib/environmentStageTargetRules";
import { cn } from "@/lib/utils";
import GlanceNameList from "@/components/GlanceNameList";
import TentPlantGlanceRow from "@/components/TentPlantGlanceRow";
import TentSensorStrip from "@/components/TentSensorStrip";
import TentDetailQuickLogButton from "@/components/TentDetailQuickLogButton";
import { buildGlanceNameListView } from "@/lib/glanceNameListRules";
import { buildTentPlantLastSeen, TENT_PLANT_LAST_SEEN_COPY } from "@/lib/tentPlantLastSeenRules";
import {
  resolveTentSensorStripFreshness,
  resolveTentSensorStripVpd,
  tentEnvironmentHeaderVisible,
} from "@/lib/tentSensorStripRules";
import {
  TENT_SENSOR_STRIP_READ_TIMEOUT_MS,
  buildTentSensorStripPill,
  resolveTentSensorReadState,
  tentSensorReadWaiting,
  tentSensorStripClimateQuality,
  tentSensorStripEmptyCopy,
} from "@/lib/tentSensorStripPillRules";
import { useReadTimedOut } from "@/hooks/useReadTimedOut";
import { tentEnvironmentFlaggedSourceLabel } from "@/lib/tentEnvironmentSourceRules";
import FirstPlantMemoryCta from "@/components/FirstPlantMemoryCta";
import { buildPlantQuickLogPrefill } from "@/lib/plantQuickLogPrefillRules";
import TentPlantRosterPanel from "@/components/TentPlantRosterPanel";
import { buildTentPlantRosterViewModel } from "@/lib/tentPlantRosterViewModel";
import { useTentPlantRosterActivity } from "@/hooks/useTentPlantRosterActivity";
import { usePlantCardPhotoFallback } from "@/hooks/usePlantCardPhotoFallback";
import TentPlantTabs from "@/components/TentPlantTabs";
import { buildTentPlantTabsViewModel } from "@/lib/tentPlantTabsViewModel";
import TentPlantActivityPanels from "@/components/TentPlantActivityPanels";
import { buildTentPlantActivityPanelsViewModel } from "@/lib/tentPlantActivityPanelsViewModel";
import {
  readTentPlantRosterIncludeArchived,
  writeTentPlantRosterIncludeArchived,
} from "@/lib/tentPlantRosterPreferences";
import {
  readTentPlantTabsSelectedPlantId,
  writeTentPlantTabsSelectedPlantId,
} from "@/lib/tentPlantTabsPreferences";
import {
  readTentPlantTabsUrlPlantId,
  applyTentPlantTabsUrlPlantId,
} from "@/lib/tentPlantTabsUrlState";

import { plantDetailPath, tentsPath } from "@/lib/routes";
import { isQueryGrowScopeMismatch } from "@/lib/detailGrowScopeRules";
import StartPhenoHuntButton from "@/components/StartPhenoHuntButton";
import { useTentQuickLogTargetEvidence } from "@/context/TentQuickLogTargetContext";
import TentPendingOutcomeNotice from "@/components/TentPendingOutcomeNotice";
import { useLatestSensorSnapshot } from "@/hooks/useLatestSensorSnapshot";
import { buildTonightTentMetrics, TONIGHT_TENT_HOME_COPY } from "@/lib/tonightTentHomeViewModel";
import {
  resolveDisplayedTentClimateSnapshot,
  tentClimateChipStale,
  tentEnvironmentTruthStripInput,
  tonightRowsFromQuickLogManualReadings,
} from "@/lib/tentManualEnvironmentSnapshotRules";
import {
  resolveTentDetailVpd,
  tentDetailHeaderRejection,
  tentDetailVpdRowUntrusted,
  tentDetailCaptureClimate,
  tentDetailVpdNeedsOwnProvenance,
} from "@/lib/tentDetailVpdRules";
import {
  selectCurrentStateSourceRows,
  withMetricDeviceIds,
} from "@/lib/dashboardSensorEvidenceRules";

const EMPTY_TENT_PLANTS: never[] = [];

export default function TentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const historyAccess = useCsvHistoryWindow(!!id);
  const [showArchived, setShowArchived] = useState(() =>
    readTentPlantRosterIncludeArchived(id ?? null),
  );
  const [rosterIncludeArchived, setRosterIncludeArchived] = useState<boolean>(() =>
    readTentPlantRosterIncludeArchived(id ?? null),
  );
  useEffect(() => {
    setRosterIncludeArchived(readTentPlantRosterIncludeArchived(id ?? null));
  }, [id]);
  const handleToggleRosterIncludeArchived = (next: boolean) => {
    setShowArchived(next);
    setRosterIncludeArchived(next);
    writeTentPlantRosterIncludeArchived(id ?? null, next);
  };
  const [searchParams, setSearchParams] = useSearchParams();
  const operatorRole = useHasRole("operator");
  const customerSurface = SensorDevToolingAccess.isCustomerSurface({
    requested: searchParams.get("operator") === "1",
    roleStatus: operatorRole.status,
  });
  const [selectedPlantTabId, setSelectedPlantTabIdState] = useState<string | null>(
    () => readTentPlantTabsUrlPlantId(searchParams) ?? readTentPlantTabsSelectedPlantId(id ?? null),
  );
  // Track which tent we've initialized for so re-renders don't clobber state
  // with the URL value mid-session.
  const initializedTentIdRef = useRef<string | null>(id ?? null);
  useEffect(() => {
    if (initializedTentIdRef.current === (id ?? null)) return;
    initializedTentIdRef.current = id ?? null;
    setSelectedPlantTabIdState(
      readTentPlantTabsUrlPlantId(searchParams) ?? readTentPlantTabsSelectedPlantId(id ?? null),
    );
  }, [id, searchParams]);
  const setSelectedPlantTabId = (next: string | null) => {
    setSelectedPlantTabIdState(next);
    writeTentPlantTabsSelectedPlantId(id ?? null, next);
    setSearchParams((current) => applyTentPlantTabsUrlPlantId(current, next), { replace: true });
  };

  const { data: tent, isLoading, isPending, fetchStatus, isError, refetch } = useGrowTent(id);
  const activePlantsQuery = useGrowPlants(id);
  const activePlants = activePlantsQuery.data ?? EMPTY_TENT_PLANTS;
  const activePlantsIsFetching = activePlantsQuery.isFetching;
  const activePlantsIsError = activePlantsQuery.isError;
  // Stage for the environment chips, VPD hint, stage-missing badge and
  // stability card. Resolved like the Sensors page and the scoped Dashboard's
  // single-tent view: the tent's grow row, the tent, and the active plants in
  // it (QA 2026-09-24, BUG-006 follow-up). The stage badge and tent menu still
  // show the tent's own. Until the tent's grow row and the plant rows are
  // known, stage grading is withheld (Codex review on #1683).
  const { grows, archivedGrows = [], loading: growsLoading, error: growsError } = useGrows();
  const envStage = resolveTentEnvironmentStage({
    tentId: tent?.id ?? null,
    tentGrowId: tent?.growId ?? null,
    tentStage: tent?.stage ?? null,
    ...resolveTentGrowStage({
      growId: tent?.growId,
      grows,
      loading: growsLoading,
      error: growsError,
    }),
    // A failed refresh keeps the cached stages (React Query retains data).
    plants: activePlantsQuery.data ?? null,
  });
  const allPlantsQuery = useGrowPlants(id, undefined, { includeArchived: true });
  const plantListRead = buildTentPlantListReadView(allPlantsQuery, activePlantsQuery);
  const allPlants = plantListRead.plants;
  const sensorReadings = useSensorReadings(id);
  const { data: readings = [] } = sensorReadings;
  // Quick Log V2 manual snapshots are grow_events and diary snapshots, never
  // sensor_readings. Read only for the owner-verified tent, not the route id.
  const manualEvents = useTentManualEnvironmentEvents(tent?.id ?? null);
  const manualDiarySnapshots = useTentManualDiarySnapshots(tent?.id ?? null);
  // Every read gates the history: a pending or failed read must not let the
  // list declare an empty or complete history.
  const manualHistoryRead = buildTentManualHistoryRead<ManualSnapshotHistoryReading>({
    sensor: sensorReadings,
    manual: manualEvents,
    diary: manualDiarySnapshots,
  });
  const importedHistory = useImportedSensorHistory(id);
  const series = buildTentSensorChartSeries(readings);
  // Manual history is read only for a tent the owner-scoped tent read
  // returned, never for a bare route id (Codex security review on #2148).
  const quickLogManuals = useSensorsQuickLogManualReadings(tent?.id ?? null);
  const manualHistoryReadState = resolveManualHistoryReadState(quickLogManuals);
  // Stored and manual inputs are built independently so a colliding manual
  // never inherits the stored row's freshness or sibling metrics.
  const sharedVpdSeries = useMemo(
    () => buildSharedVpdStabilityInputs(groupSensorReadingRows(readings), quickLogManuals.data),
    [readings, quickLogManuals.data],
  );
  const nowMs = useNowTick();
  // Simulated, demo and unknown-source rows never stand as this tent's current
  // reading (#3196): the plant page and Dashboard drop them by the same source
  // policy (#3171). Quality-flagged rows stay so the page can label a rejected
  // capture. The chart and history lists keep reading every row.
  const currentStateReadings = useMemo(() => selectCurrentStateSourceRows(readings), [readings]);
  const sensorHeader = buildTentSensorHeaderView(currentStateReadings, nowMs);
  const sensorSnap = sensorHeader.snapshot;
  // Environment chips merge per metric: a strictly newer Quick Log manual
  // temperature or humidity replaces only that metric; CO₂ and every other
  // field stay on the sensor snapshot (#2689). VPD and header truth below
  // keep reading the sensor snapshot.
  const displayedClimate = resolveDisplayedTentClimateSnapshot({
    sensorSnapshot: sensorSnap,
    manuals: quickLogManuals.data,
    tentId: tent?.id ?? null,
    nowMs,
  });
  const snap = displayedClimate.snapshot;
  const climateChipStale = tentClimateChipStale({
    manualMetrics: displayedClimate.manualMetrics,
    manualStale: displayedClimate.manualStale,
    sensorStale: sensorHeader.stale,
  });
  // The header's truth check is realism only and keeps a vpd_kpa row whose own
  // intake quality flag is not ok. The Dashboard selector drops that row, so
  // the tent page withholds it the same way the header withholds a realism
  // rejection: no snapshot value, rejection noted (Codex P1 on #2303 at 307b10f4).
  // The VPD's own source, not the snapshot's aggregate: one manual metric in
  // the cohort makes `sensorSnap.source` manual (Copilot P1 on #2430 at fcd86356).
  // Each header metric's device, so its capture refs never match another
  // device at the same instant (Copilot and Codex on #2451 at 6d0fa53c).
  const snapWithDevices = sensorSnap
    ? withMetricDeviceIds(sensorSnap, currentStateReadings)
    : sensorSnap;
  const storedVpdRowUntrusted = tentDetailVpdRowUntrusted(
    currentStateReadings,
    sensorHeader.capturedAt,
    sensorSnap?.metric_refs?.vpd?.source ?? null,
    snapWithDevices?.metric_device_ids?.vpd ?? null,
  );
  // The Environment section says "Live sensor" only for a capture whose
  // temperature, RH and VPD no check doubts. Its chip and its snapshot strip
  // share this label.
  const environmentFlaggedSourceLabel = tentEnvironmentFlaggedSourceLabel({
    source: sensorSnap?.source ?? null,
    truth: sensorHeader.truth,
    rows: currentStateReadings,
    capturedAt: sensorHeader.capturedAt,
    stale: sensorHeader.stale,
    vpdRowUntrusted: storedVpdRowUntrusted,
  });
  const environmentHeader = CaptureFreshness.environmentHeaderForDisplayedClimate({
    sensorCapturedAt: sensorHeader.capturedAt,
    sensorStale: sensorHeader.stale,
    sensorSourceLabel: environmentFlaggedSourceLabel ?? sensorHeader.sourceLabel,
    manualTemp: displayedClimate.manualMetrics.temp,
    manualRh: displayedClimate.manualMetrics.rh,
    displayedCapturedAt: displayedClimate.snapshot?.ts ?? null,
    displayedSource: displayedClimate.snapshot?.source ?? null,
    nowMs,
  });
  const showEnvironmentHeader = tentEnvironmentHeaderVisible({
    currentHasReadings: sensorHeader.hasReadings,
    anySensorRowsHadReadings: buildTentSensorHeaderView(readings, nowMs).hasReadings,
    headerCapturedAt: environmentHeader.capturedAt,
  });
  const storedVpdObservation = resolveDisplayedVpdObservation({
    snapshotVpd: storedVpdRowUntrusted ? null : sensorSnap?.vpd,
    snapshotVpdRejected:
      (sensorHeader.truth?.invalidFields.includes("vpd") ?? false) || storedVpdRowUntrusted,
    snapshotCapturedAt: sensorHeader.capturedAt,
    snapshotSource: sensorSnap?.source ?? null,
    snapshotStale: sensorHeader.stale,
    fallback: sharedVpdSeries[0] ?? null,
    nowMs,
  });
  // One VPD per tent (#2268, VER-189): the Dashboard Tonight card's choice for
  // this tent, from the same stored rows and diary-inclusive snapshot, so a
  // newer same-capture temperature and RH pair beats an older stored VPD here too.
  const tonightSnapshot = useLatestSensorSnapshot(tent?.growId ?? null, tent ? [tent.id] : []);
  const tonightMetrics = buildTonightTentMetrics({
    rows: [
      ...readings,
      ...tonightRowsFromQuickLogManualReadings(quickLogManuals.data, tent?.id ?? null, nowMs),
    ],
    rowsRead: {
      status: sensorReadings.isError ? "error" : sensorReadings.isPending ? "loading" : "success",
    },
    snapshot: { status: tonightSnapshot.status, snapshot: tonightSnapshot.snapshot },
    now: new Date(nowMs),
  });
  const headerVpdObservation = resolveTentDetailVpd({
    tonight: tonightMetrics.find((metric) => metric.key === "vpd"),
    existing: storedVpdObservation,
    rejectedCapturedAt: sensorHeader.capturedAt,
    // The stored VPD is the snapshot's own exactly when that value was passed in.
    ...tentDetailHeaderRejection(sensorHeader.truth, snapWithDevices, {
      existingIsSnapshotVpd: !storedVpdRowUntrusted && Number.isFinite(sensorSnap?.vpd ?? NaN),
    }),
    // The pair a calculated VPD came from, not the displayed temperature and
    // RH (Codex P2 on #2303 at 3e689090).
    contributors: tonightMetrics.find((metric) => metric.key === "vpd")?.inputs ?? null,
    captureClimate: tentDetailCaptureClimate(
      currentStateReadings,
      tonightSnapshot.status === "ok" ? tonightSnapshot.snapshot : null,
    ),
    nowMs,
  });
  const headerVpd = headerVpdObservation.value;
  // A fallback VPD carries its own provenance on a VPD-specific element. The
  // shared Environment header keeps the stored snapshot's source, time and
  // staleness, because its temperature and RH come from that snapshot.
  const vpdFromFallback = tentDetailVpdNeedsOwnProvenance({
    observation: headerVpdObservation,
    header: {
      vpd: sensorSnap?.vpd,
      source: sensorSnap?.source ?? null,
      capturedAt: sensorHeader.capturedAt,
      stale: sensorHeader.stale,
    },
  });
  const fallbackVpdSourceLabel = vpdFromFallback
    ? (headerVpdObservation.sourceLabel ??
      formatSensorSourceLabel({ source: headerVpdObservation.source }))
    : null;
  const tentMeta = getGrowDataMeta(["grow", "tent", id ?? null], user?.id);
  // The one safe plant target this tent can prove. Null for zero or several
  // plants — we never invent a default selection. Shared by the One-Tent
  // loop card below and the Quick Log FAB's target key.
  //
  // Counted through `resolveVerifiedAssignedPlantCount`, which returns null for
  // EVERY non-current query state, not just the first load. A cached one-plant
  // result rendered while a refetch is in flight can be wrong — a second plant
  // may have been added elsewhere — and `QuickLogV2Fab` freezes whatever key it
  // is given at click time, so a stale inference would survive the refetch and
  // attribute the log to the old plant without the explicit selection a
  // multi-plant tent requires. Unsettled means tent scope, which costs one tap
  // and cannot mis-attribute.
  const verifiedActivePlantCount = resolveVerifiedAssignedPlantCount(activePlantsQuery);
  const safePlantId = verifiedActivePlantCount === 1 ? (activePlants[0]?.id ?? null) : null;
  useTentQuickLogTargetEvidence(tent?.id ?? null, safePlantId);
  // Delete stays blocked only by active plants. Archived rows are counted
  // separately so they can be unassigned, and both counts fail closed while
  // the plant query is not current.
  const assignedPlantCount = resolveVerifiedAssignedPlantCount(allPlantsQuery);
  const archivedAssignedPlantCount = resolveVerifiedAssignedPlantCount(allPlantsQuery, (plant) =>
    countsAsNonBlockingTentPlant(plant),
  );
  const archivedGrowIds = new Set((archivedGrows ?? []).map((grow) => grow.id));
  const visibilityPlants = withGrowArchiveVisibility(allPlants, archivedGrowIds, {
    tentGrowArchived: tent?.growId != null && archivedGrowIds.has(tent.growId),
  });
  const hasArchived = shouldShowArchivedToggle(visibilityPlants);
  const visiblePlants = filterVisiblePlants(visibilityPlants, { showArchived });
  const activeCount = getActivePlantCount(visibilityPlants);
  const rosterActivity = useTentPlantRosterActivity(allPlants);
  // A card without a profile photo shows the plant's newest diary photo, like
  // /plants (#3121) and the Plant Detail hero, from the roster rows above. The
  // rows at the top show the newest diary photo for every plant.
  const plantCardPhotos = usePlantCardPhotoFallback({
    plants: visiblePlants,
    diaryRows: rosterActivity.rows,
  });
  // The compact plant list at the top of the page starts collapsed for each tent.
  const [plantsGlanceExpanded, setPlantsGlanceExpanded] = useState(false);
  useEffect(() => {
    setPlantsGlanceExpanded(false);
  }, [id]);
  // Each row at the top reuses what the page already loaded: the newest diary
  // photo and the last log, both from the roster rows above.
  const glancePlants = filterVisiblePlants(visibilityPlants, { showArchived: false });
  const glancePlantById = new Map(glancePlants.map((p) => [p.id, p]));
  const glanceLastSeen = buildTentPlantLastSeen({
    plantIds: glancePlants.map((p) => p.id),
    diaryRows: rosterActivity.rows,
    readStateByPlantId: rosterActivity.readStateByPlantId,
    nowMs,
  });
  const plantsGlance = buildGlanceNameListView({
    items: glancePlants.map((p) => ({
      id: p.id,
      label: p.name,
      href: plantDetailPath(p.id, { tentId: tent?.id ?? id ?? null }),
    })),
    complete: plantListRead.complete,
    loading: activePlantsQuery.isPending && !activePlantsIsError,
    expanded: plantsGlanceExpanded,
  });
  const sensorStripFreshness = resolveTentSensorStripFreshness({
    displayed: displayedClimate,
    sensorHeader,
    chipStale: climateChipStale,
  });
  // The strip's VPD is the page's own resolved VPD (same-capture rules), with
  // its own provenance: a fallback carries its label, otherwise the header's.
  const sensorStripVpd = resolveTentSensorStripVpd({
    observation: {
      value: headerVpd,
      capturedAt: headerVpdObservation.capturedAt,
      stale: headerVpdObservation.stale,
      calculated: headerVpdObservation.calculated,
    },
    sourceLabel: vpdFromFallback
      ? fallbackVpdSourceLabel
      : (sensorHeader.sourceLabel ?? headerVpdObservation.sourceLabel ?? null),
  });
  const stripTemperature = convertCelsiusForDisplay(snap?.temp);
  // Only the strip waits on this read. A slow or failed one changes the strip's
  // words, never the plants, diary or Quick Log on this page.
  const sensorReadState = resolveTentSensorReadState({
    isPending: sensorReadings.isPending,
    isError: sensorReadings.isError,
    timedOut: useReadTimedOut(
      tentSensorReadWaiting(sensorReadings),
      id ?? "none",
      TENT_SENSOR_STRIP_READ_TIMEOUT_MS,
    ),
  });
  // Hand-typed Quick Log readings are a separate read. The strip says that
  // nothing is there only after both have answered.
  const manualReadState = resolveTentSensorReadState({
    isPending: quickLogManuals.isPending,
    isError: quickLogManuals.isError,
    timedOut: useReadTimedOut(
      tentSensorReadWaiting(quickLogManuals),
      id ?? "none",
      TENT_SENSOR_STRIP_READ_TIMEOUT_MS,
    ),
  });
  const stripPillInput = {
    read: sensorReadState,
    manualRead: manualReadState,
    sensorCapturedAt: sensorHeader.capturedAt,
    hasStoredReadings: readings.length > 0 || quickLogManuals.data.length > 0,
    nowMs,
  };
  const climatePill = buildTentSensorStripPill({
    ...stripPillInput,
    freshness: sensorStripFreshness,
    source: displayedClimate.fromManual ? "manual" : (sensorSnap?.source ?? null),
    quality: tentSensorStripClimateQuality({
      truth: sensorHeader.truth,
      rows: currentStateReadings,
      capturedAt: sensorHeader.capturedAt,
      replacedByManual: displayedClimate.manualMetrics,
    }),
  });
  const sensorStripPills = {
    climate: climatePill,
    // Without a VPD the strip says "VPD unavailable." and the pill still says
    // how the tent's latest reading stands.
    vpd:
      sensorStripVpd.value === null
        ? climatePill
        : buildTentSensorStripPill({
            ...stripPillInput,
            freshness: sensorStripVpd.freshness,
            source: headerVpdObservation.source,
            // The page withholds a VPD its truth checks reject.
            quality: "ok",
          }),
  };

  // Reconcile persisted/URL selected tab against currently visible plants.
  // If the restored plant id no longer exists, or is archived while archived
  // plants are hidden, fall back to "All plants" and clear storage + URL.
  useEffect(() => {
    if (!plantListRead.complete || selectedPlantTabId == null) return;
    if (!Array.isArray(allPlants) || allPlants.length === 0) return;
    const match = allPlants.find((p) => p.id === selectedPlantTabId);
    const isVisible = match ? rosterIncludeArchived || match.isArchived !== true : false;
    if (!isVisible) {
      setSelectedPlantTabIdState(null);
      writeTentPlantTabsSelectedPlantId(id ?? null, null);
      setSearchParams((current) => applyTentPlantTabsUrlPlantId(current, null), { replace: true });
    }
  }, [
    selectedPlantTabId,
    allPlants,
    rosterIncludeArchived,
    id,
    setSearchParams,
    plantListRead.complete,
  ]);

  // A first paused query is pending without being loading/fetching. It has
  // not established absence; already resolved tent rows keep their branch.
  const awaitingFirstTentRead = !tent && (isPending ?? isLoading);
  if (awaitingFirstTentRead && fetchStatus === "paused") {
    return (
      <div data-testid="tent-detail-paused" role="status">
        <EmptyState
          icon={<Box className="h-6 w-6" />}
          title="Waiting for connection"
          description="Tent details have not loaded yet. Loading will resume when your connection returns."
          action={
            <Button asChild variant="ghost" className="min-h-11">
              <Link to={tentsPath()}>
                <ArrowLeft className="h-4 w-4" /> Back to tents
              </Link>
            </Button>
          }
        />
      </div>
    );
  }
  if (isLoading || awaitingFirstTentRead) {
    return (
      <div
        className="glass rounded-2xl h-64 animate-pulse"
        role="status"
        aria-busy="true"
        aria-label="Loading tent"
        data-testid="tent-detail-loading"
      />
    );
  }
  if (isError) {
    return (
      <div data-testid="tent-detail-error" role="alert">
        <Badge variant="destructive" className="mb-4">
          Unavailable
        </Badge>
        <EmptyState
          icon={<Box className="h-6 w-6" />}
          title="Couldn't load this tent"
          description="Something went wrong while loading this tent. Check your connection and try again."
          action={
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  void refetch();
                }}
                data-testid="tent-detail-error-retry"
                className="min-h-11"
              >
                Retry
              </Button>
              <Button asChild variant="ghost" className="min-h-11">
                <Link to={tentsPath()}>
                  <ArrowLeft className="h-4 w-4" /> Back to tents
                </Link>
              </Button>
            </div>
          }
        />
      </div>
    );
  }
  if (!tent || isQueryGrowScopeMismatch(tent, searchParams.get("growId"))) {
    return (
      <div data-testid="tent-detail-not-found">
        <GrowDataSourceDisclosure
          resource="tents"
          hasAnyData={false}
          emptyStateScope="record"
          metas={[tentMeta]}
          testId="tent-detail-data-source-disclosure"
        />
        <EmptyState
          icon={<Box className="h-6 w-6" />}
          title="Tent not found"
          description="This tent isn't in your tracked tents yet."
          action={
            <Button asChild variant="outline">
              <Link to={tentsPath()}>
                <ArrowLeft className="h-4 w-4" /> Back to tents
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  // `header` is the chip's own staleness. The parameter name keeps the locked
  // classify pins (`stale: header.stale`) while each chip receives its own flag.
  const temperatureChip = (header: { stale: boolean }) =>
    snap?.temp !== null && snap?.temp !== undefined ? (
      <MetricChip
        label="T"
        value={(convertCelsiusForDisplay(snap.temp) ?? 0).toFixed(1)}
        unit={getTemperatureUnitSymbol()}
        status={environmentMetricChipStatus(
          classifyTempAgainstStage(snap.temp, { stage: envStage, stale: header.stale }),
        )}
      />
    ) : null;

  const humidityChip = (header: { stale: boolean }) =>
    snap?.rh !== null && snap?.rh !== undefined ? (
      <MetricChip
        label="RH"
        value={snap.rh}
        unit="%"
        status={environmentMetricChipStatus(
          classifyRhAgainstStage(snap.rh, { stage: envStage, stale: header.stale }),
        )}
      />
    ) : null;

  return (
    <div>
      <TimelineGrowVisitRecorder growId={tent.growId} reason="route" />
      {/* A tent with exactly one active plant can prove its plant target, so
          the sheet opens plant-scoped and the grower reaches Better/Same/Worse
          without reselecting. Several plants keep the tent scope and one
          explicit choice — never a guessed default. */}
      <QuickLogV2Fab
        defaultTargetKey={
          tent?.id ? (safePlantId ? `plant:${safePlantId}` : `tent:${tent.id}`) : null
        }
      />
      <Button asChild variant="ghost" size="sm" className="mb-3">
        <Link to={tentsPath()}>
          <ArrowLeft className="h-4 w-4" /> Tents
        </Link>
      </Button>
      <PageHeader
        title={tent.name}
        description={formatTentHeaderDescription(tent.brand, tent.size)}
        icon={<Box className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            <StageBadge stage={tent.stage} />
            {/* Tent-level Quick Log: this tent selected, no plant (Cheek, 2026-11-28). */}
            <TentDetailQuickLogButton key={tent.id} tentId={tent.id} />
          </div>
        }
      />
      <DetailGrowContextLine growId={tent.growId} testId="tent-detail-grow-context" />

      <GrowDataSourceDisclosure
        resource="tent"
        hasAnyData
        metas={[tentMeta]}
        testId="tent-detail-data-source-disclosure"
      />

      {/* Plants first, right under the tent name: compact, tappable plant
          rows (photo, last log, one-tap log), then a compact sensor strip with
          the latest readings and their freshness (Cheek, 2026-11-28 and
          2026-12-25). Detailed metrics follow below. */}
      <GlanceNameList
        view={plantsGlance}
        title="Plants"
        noun={{ singular: "plant", plural: "plants" }}
        emptyText="No plants in this tent yet."
        loadingText="Loading plants…"
        unknownText={plantListRead.message ?? "Plant list not loaded yet."}
        onToggle={() => setPlantsGlanceExpanded((open) => !open)}
        testId="tent-detail-plants-glance"
        renderRow={(item, itemTestId) => (
          <TentPlantGlanceRow
            name={item.label}
            href={item.href}
            status={glanceLastSeen.get(item.id)?.text ?? TENT_PLANT_LAST_SEEN_COPY.unavailable}
            diaryPhotoUrl={plantCardPhotos.newestByPlantId.get(item.id) ?? null}
            profilePhoto={glancePlantById.get(item.id)?.photo ?? null}
            quickLogPrefill={buildPlantQuickLogPrefill({
              plantId: item.id,
              plantName: item.label,
              growId: glancePlantById.get(item.id)?.growId ?? tent.growId ?? null,
              tentId: tent.id,
              tentName: tent.name,
            })}
            testId={itemTestId}
          />
        )}
      />
      <TentSensorStrip
        climateFreshness={sensorStripFreshness}
        temperature={
          stripTemperature === null
            ? null
            : { value: stripTemperature.toFixed(1), unit: getTemperatureUnitSymbol() }
        }
        humidity={snap?.rh !== null && snap?.rh !== undefined ? String(snap.rh) : null}
        vpd={sensorStripVpd}
        vpdDisplay={
          sensorStripVpd.value === null
            ? null
            : formatSensorValue("vpd_kpa", sensorStripVpd.value).replace(/\s*kPa$/, "")
        }
        pills={sensorStripPills}
        emptyCopy={tentSensorStripEmptyCopy([sensorReadState, manualReadState])}
      />

      {/* One-Tent Loop continuity card. Enable "Open plant" only when
          a single safe plant target exists on this tent. With zero or
          multiple plants, keep the calm safe disabled state — we do
          not invent a default selection here. */}
      {(() => {
        return (
          <OneTentLoopNextStepCard
            current="tent"
            ids={{
              growId: tent.growId ?? null,
              tentId: tent.id,
              plantId: safePlantId,
              // null while the active-plant read is not current, so the card
              // falls back to its generic disabled state.
              tentPlantCount: verifiedActivePlantCount,
            }}
            testId="tent-detail-one-tent-loop-next-step-card"
            className="mb-3"
          />
        );
      })()}

      <TentPendingOutcomeNotice growId={tent.growId ?? null} tentId={tent.id} />

      <div className="mb-3 flex items-center gap-2 flex-wrap">
        <TentCardActionsMenu
          tent={{
            id: tent.id,
            name: tent.name,
            brand: tent.brand,
            size: tent.size,
            stage: tent.stage,
            light: tent.light,
          }}
          assignedPlantCount={assignedPlantCount}
          archivedAssignedPlantCount={archivedAssignedPlantCount}
          onRetryAssignments={() => void allPlantsQuery.refetch()}
          variant="row"
          hideView
        />
        {tent.growId ? <StartPhenoHuntButton growId={tent.growId} tentId={tent.id} /> : null}
        {tent.growId ? (
          <Button size="sm" variant="outline" asChild data-testid="tent-detail-manage-targets">
            <Link to={`/grows/${encodeURIComponent(tent.growId)}`}>Manage Targets</Link>
          </Button>
        ) : null}
      </div>

      {/* The full plant roster, tabs, activity and cards. The compact list
          at the top links to each plant; this keeps every detail and the
          add-plant actions above the detailed metrics. */}
      <div className="mb-6" data-testid="tent-detail-plants-section">
        {plantListRead.message && (
          <div
            role={plantListRead.canRetry ? "alert" : "status"}
            className="glass rounded-2xl p-4 mb-4"
            data-testid="tent-plant-list-read-status"
          >
            <p>{plantListRead.message}</p>
            {plantListRead.availableNotice && (
              <p className="text-sm text-muted-foreground">{plantListRead.availableNotice}</p>
            )}
            {plantListRead.canRetry && (
              <Button
                variant="outline"
                className="mt-2"
                onClick={() => {
                  void activePlantsQuery.refetch();
                  void allPlantsQuery.refetch();
                }}
              >
                Retry plant list
              </Button>
            )}
          </div>
        )}
        {(() => {
          if (!plantListRead.showRows) return null;
          const tabsVm = buildTentPlantTabsViewModel({
            plants: visibilityPlants.map((p) => ({
              id: p.id,
              name: p.name,
              isArchived: p.isArchived === true || p.growArchived === true,
            })),
            includeArchived: rosterIncludeArchived,
            selectedPlantId: selectedPlantTabId,
          });
          const rosterPlantSource =
            tabsVm.selectedPlantId == null
              ? visibilityPlants
              : visibilityPlants.filter((p) => p.id === tabsVm.selectedPlantId);
          const scopedRosterKnown =
            plantListRead.complete ||
            rosterPlantSource.some((plant) => rosterIncludeArchived || plant.isArchived !== true);
          return (
            <div className="space-y-3">
              <TentPlantTabs viewModel={tabsVm} onSelect={setSelectedPlantTabId} />
              <p
                className="text-xs text-muted-foreground"
                data-testid="tent-plant-tabs-current-scope"
              >
                {tabsVm.selectedPlantCopy ?? tabsVm.allPlantsCopy}
              </p>
              <p
                className="text-[11px] text-muted-foreground"
                data-testid="tent-plant-tabs-shared-env-reminder"
              >
                {tabsVm.sharedEnvironmentReminderCopy}
              </p>
              <TentPlantRosterPanel
                onToggleIncludeArchived={handleToggleRosterIncludeArchived}
                quickActionContext={{
                  tentId: id ?? null,
                  tentName: tent.name ?? null,
                  growId: tent.growId ?? null,
                }}
                viewModel={{
                  ...buildTentPlantRosterViewModel({
                    tentId: id ?? null,
                    relationshipKnown: scopedRosterKnown,
                    includeArchived: rosterIncludeArchived,
                    plants: rosterPlantSource.map((p) => {
                      const a = rosterActivity.byPlantId[p.id];
                      return {
                        id: p.id,
                        name: p.name,
                        strain: p.strain,
                        stage: p.stage,
                        tentId: p.tentId,
                        isArchived: p.isArchived === true || p.growArchived === true,
                        latestLogAt: a?.latestLogAt ?? null,
                        hasRecentPhoto: a?.hasRecentPhoto ?? false,
                        harvestWatchPublicState: a?.harvestWatchPublicState ?? null,
                      };
                    }),
                    tentSensorContextLabel: sensorHeader.sourceLabel ?? null,
                  }),
                  ...(plantListRead.countNotice
                    ? { headerCountsCopy: plantListRead.countNotice }
                    : {}),
                }}
              />
              {scopedRosterKnown && (
                <TentPlantActivityPanels
                  isLoading={rosterActivity.isLoading}
                  viewModel={buildTentPlantActivityPanelsViewModel({
                    plants: visibilityPlants.map((p) => ({
                      id: p.id,
                      name: p.name,
                      strain: p.strain,
                      stage: p.stage,
                      isArchived: p.isArchived === true || p.growArchived === true,
                    })),
                    activityByPlantId: rosterActivity.byPlantId,
                    includeArchived: rosterIncludeArchived,
                    selectedPlantId: tabsVm.selectedPlantId,
                    tentId: id ?? null,
                    tentName: tent.name ?? null,
                    growId: tent.growId ?? null,
                  })}
                  viewer={{ currentUserId: user?.id ?? null }}
                  tentId={id ?? null}
                  growId={tent.growId ?? null}
                />
              )}
            </div>
          );
        })()}

        <div className="glass rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
            <h2 className="font-display font-semibold">
              Plants in this tent
              {plantListRead.complete && (
                <>
                  {" "}
                  ({activeCount}
                  {hasArchived && allPlants.length > activeCount
                    ? ` active · ${allPlants.length - activeCount} archived`
                    : ""}
                  )
                </>
              )}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {hasArchived && (
                <ArchivedPlantsToggle
                  pressed={showArchived}
                  onPressedChange={handleToggleRosterIncludeArchived}
                  testId="tent-detail-show-archived-toggle"
                />
              )}
              <AddExistingPlantDialog tentId={id ?? ""} growId={tent.growId ?? null} />
              <CreatePlantDialog
                defaultTentId={id}
                defaultGrowId={tent.growId ?? undefined}
                trigger={
                  <Button size="sm" className="gradient-leaf text-primary-foreground gap-1">
                    <Plus className="h-4 w-4" /> Add Plant to This Tent
                  </Button>
                }
              />
            </div>
          </div>
          {visiblePlants.length === 0 ? (
            plantListRead.complete ? (
              <div
                className="flex flex-col items-start gap-3 py-4"
                data-testid="tent-detail-plants-empty"
              >
                <p className="text-sm text-muted-foreground">
                  {activeCount === 0 && hasArchived
                    ? "No active plants in this tent."
                    : "No plants in this tent yet."}
                </p>
                <p
                  className="text-xs text-muted-foreground"
                  data-testid="tent-detail-plants-empty-one-tent-loop-copy"
                >
                  Add or open a plant to continue the One-Tent Loop.
                </p>
                <div className="flex flex-wrap gap-2">
                  <AddExistingPlantDialog
                    tentId={id ?? ""}
                    growId={tent.growId ?? null}
                    trigger={
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1"
                        data-testid="tent-detail-empty-add-existing-plant"
                      >
                        Add Existing Plant
                      </Button>
                    }
                  />
                  <CreatePlantDialog
                    defaultTentId={id}
                    defaultGrowId={tent.growId ?? undefined}
                    trigger={
                      <Button
                        size="sm"
                        className="gradient-leaf text-primary-foreground gap-1"
                        data-testid="tent-detail-empty-add-plant"
                      >
                        <Plus className="h-4 w-4" /> Add Plant to This Tent
                      </Button>
                    }
                  />
                </div>
              </div>
            ) : null
          ) : (
            <div
              className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3"
              data-testid="tent-detail-plants-grid"
            >
              {visiblePlants.map((p) => {
                const archivedLabel = getArchivedPlantLabel(p);
                const isInactive = archivedLabel.kind !== "active";
                return (
                  <div
                    key={p.id}
                    className={cn(
                      "rounded-xl border border-border/40 overflow-hidden hover:border-primary/50 transition relative",
                      isInactive && "opacity-70",
                    )}
                    data-testid="tent-detail-plant-card"
                    data-archived={isInactive ? "true" : "false"}
                    data-archived-kind={archivedLabel.kind}
                  >
                    <Link to={plantDetailPath(p.id, { tentId: tent.id })} className="block">
                      <PlantPhoto
                        src={p.photo}
                        fallbackSrc={plantCardPhotos.fallbackByPlantId.get(p.id) ?? null}
                        onProfileUnavailable={plantCardPhotos.noteProfileUnavailable}
                        alt={p.name}
                        className="aspect-video"
                        caption="No plant photo yet"
                      />
                      <div className="p-3">
                        <div className="flex items-center justify-between gap-2 pr-8">
                          <span
                            className="font-medium text-sm"
                            data-testid="tent-detail-plant-name"
                          >
                            {p.name}
                          </span>
                          <StageBadge stage={p.stage} />
                        </div>
                        <p
                          className="text-xs text-muted-foreground mt-0.5"
                          data-testid="tent-detail-plant-strain"
                        >
                          {p.strain}
                        </p>
                        {isInactive && (
                          <Badge
                            variant="outline"
                            data-testid="tent-detail-plant-archived-badge"
                            data-archived-kind={archivedLabel.kind}
                            className="mt-1 text-[10px] gap-1 border-amber-500/40 text-amber-300"
                          >
                            {archivedLabel.kind === "merged" ? (
                              <GitMerge className="h-3 w-3" />
                            ) : (
                              <Archive className="h-3 w-3" />
                            )}
                            {archivedLabel.kind === "merged" ? "Merged / Archived" : "Archived"}
                          </Badge>
                        )}
                      </div>
                    </Link>
                    <div className="absolute top-2 right-2">
                      <PlantCardActionsMenu
                        plant={{
                          id: p.id,
                          name: p.name,
                          strain: p.strain,
                          stage: p.stage ?? "",
                          health: p.health,
                          startedAt: p.startedAt,
                          tentId: p.tentId ?? tent.id,
                          growId: p.growId ?? tent.growId ?? null,
                          lastNote: p.lastNote,
                          isArchived: p.isArchived ?? false,
                          photo: p.photo ?? null,
                          plantType: p.plantType ?? null,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-5" data-testid="tent-detail-metric-chips">
        {temperatureChip({ stale: climateChipStale.temp })}
        {humidityChip({ stale: climateChipStale.rh })}
        {headerVpd !== null &&
          headerVpd !== undefined &&
          (() => {
            const vpd = classifyVpdAgainstStage({
              value: headerVpd,
              stage: envStage,
              stale: headerVpdObservation.stale,
            });
            // #21: route VPD chip through the canonical sensor formatter so
            // header precision matches Recent manual snapshots (2-decimal cap).
            return (
              <MetricChip
                label="VPD"
                value={formatSensorValue("vpd_kpa", headerVpd).replace(/\s*kPa$/, "")}
                unit=" kPa"
                status={vpdMetricChipStatus(vpd)}
              />
            );
          })()}
        {snap?.co2 !== null && snap?.co2 !== undefined && (
          <MetricChip label="CO₂" value={snap.co2} unit=" ppm" />
        )}
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Lightbulb
            className={`h-3.5 w-3.5 ${tent.light.on ? "text-[hsl(var(--warning))]" : ""}`}
          />
          {formatTentLightLine(tent.light.schedule, tent.light.wattage)}
        </span>
      </div>
      {headerVpd !== null &&
        headerVpd !== undefined &&
        (() => {
          const vpd = classifyVpdAgainstStage({
            value: headerVpd,
            stage: envStage,
            stale: headerVpdObservation.stale,
          });
          return (
            <p
              className="text-[11px] text-muted-foreground -mt-3 mb-4"
              data-testid="tent-detail-vpd-stage-hint"
            >
              {vpd.label}. {VPD_STAGE_HELPER_TEXT}
            </p>
          );
        })()}
      {(headerVpd === null || headerVpd === undefined) &&
        (storedVpdRowUntrusted || headerVpdObservation.rejected) && (
          // A rejected VPD (quality flag, realism or capture gate) is labelled,
          // never silently dropped
          // (Codex P1 on #2437 at 9ddaa0ae).
          <p
            className="text-[11px] text-destructive -mt-3 mb-4"
            data-testid="tent-detail-vpd-rejected"
          >
            VPD invalid — the latest VPD reading did not pass a sensor check.
          </p>
        )}
      {vpdFromFallback && (
        <p
          className="text-[11px] text-muted-foreground -mt-3 mb-4 flex flex-wrap items-center gap-2"
          data-testid="tent-detail-vpd-provenance"
        >
          <span>
            {headerVpdObservation.calculated ? TONIGHT_TENT_HOME_COPY.calculatedVpd : "VPD reading"}
          </span>
          {fallbackVpdSourceLabel && (
            <span className="rounded-md border px-1.5 py-0.5" data-testid="tent-detail-vpd-source">
              {fallbackVpdSourceLabel}
            </span>
          )}
          {headerVpdObservation.capturedAt && (
            <span data-testid="tent-detail-vpd-captured">
              Captured{" "}
              {formatDistanceToNow(new Date(headerVpdObservation.capturedAt), { addSuffix: true })}
            </span>
          )}
          {headerVpdObservation.stale && (
            <span
              className="rounded-md border border-[hsl(var(--warning))] px-1.5 py-0.5 text-[hsl(var(--warning))]"
              data-testid="tent-detail-vpd-stale"
            >
              Stale
            </span>
          )}
        </p>
      )}
      {headerVpd !== null &&
        headerVpd !== undefined &&
        normalizeVpdStage(envStage) === "unknown" && (
          <VpdStageMissingBadge testId="tent-detail-vpd-stage-missing-badge" className="mb-4" />
        )}

      <QuickLogManualHistoryNotice
        state={manualHistoryReadState}
        onRetry={() => {
          void quickLogManuals.refetch();
        }}
        testIdPrefix="tent-detail-manual-history"
        className="mb-2"
      />
      <EnvironmentStabilityCard
        testId="tent-detail-environment-stability"
        className="mb-4"
        result={computeEnvironmentStability(sharedVpdSeries, { stage: envStage })}
      />
      <WateringCadenceHistoryStrip
        tentId={id ?? null}
        growId={tent.growId ?? null}
        scopeLabel={tent.name ?? "Tent"}
      />
      <DrybackMonitoringStrip
        tentId={id ?? null}
        growId={tent.growId ?? null}
        scopeLabel={tent.name ?? "Tent"}
        className="mb-4"
      />

      <div className="glass rounded-2xl p-4 mb-6">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <h2 className="font-display font-semibold">Environment</h2>
          {showEnvironmentHeader && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {environmentHeader.capturedAt && (
                <span data-testid="tent-detail-sensor-captured">
                  Captured{" "}
                  {formatDistanceToNow(new Date(environmentHeader.capturedAt), { addSuffix: true })}
                </span>
              )}
              {environmentHeader.sourceLabel && (
                <span
                  className="rounded-md border px-1.5 py-0.5"
                  data-testid="tent-detail-sensor-source"
                >
                  {environmentHeader.sourceLabel}
                </span>
              )}
              {environmentHeader.stale && (
                <span
                  className="rounded-md border border-[hsl(var(--warning))] px-1.5 py-0.5 text-[hsl(var(--warning))]"
                  data-testid="tent-detail-sensor-stale"
                >
                  Stale
                </span>
              )}
            </div>
          )}
        </div>
        <SensorSnapshotTruthStrip
          model={buildSensorSnapshotReadModel({
            ...tentEnvironmentTruthStripInput({
              displayed: displayedClimate,
              sensorSnapshot: sensorHeader.snapshot,
              sensorTruth: sensorHeader.truth,
              nowMs,
            }),
            flaggedLiveLabel: environmentFlaggedSourceLabel,
          })}
          className="mb-3"
          testId="tent-detail-sensor-snapshot-truth"
        />
        <TentManualSnapshotChangeContext tentId={id ?? null} readings={readings} />
        {series.length === 0 ? (
          <p
            className="text-sm text-muted-foreground py-6 text-center"
            data-testid="tent-detail-sensor-empty"
          >
            No sensor readings yet.
          </p>
        ) : (
          <SensorChart
            data={series as unknown as Parameters<typeof SensorChart>[0]["data"]}
            metric="temp"
            height={200}
          />
        )}
      </div>

      <section
        className="glass rounded-2xl p-4 mb-6"
        aria-label="EcoWitt tent sensor snapshot"
        data-testid="tent-detail-ecowitt-section"
      >
        <EcowittTentSnapshotV0Card tentId={id ?? null} manualReadings={quickLogManuals.data} />
      </section>

      <TentManualSnapshotHistoryList
        tentId={id ?? null}
        readings={manualHistoryRead.readings}
        readStatus={manualHistoryRead.readStatus}
        isFetching={manualHistoryRead.isFetching}
        onRetry={manualHistoryRead.onRetry}
      />

      <ManualSnapshotTimelineSection scope="tent" tentId={id ?? null} />

      <TimelineMemoryFilterProvider>
        <QuickLogGroupedTimelineSection scope="tent" tentId={id ?? null} />
        <TimelineMemorySection scope="tent" tentId={id ?? null} />
      </TimelineMemoryFilterProvider>

      <ImportedSensorHistoryPanel
        tentId={id ?? null}
        historyWindow={historyAccess.window}
        onRetryHistoryWindow={() => {
          void historyAccess.refetch();
        }}
        queryLimit={IMPORTED_SENSOR_HISTORY_QUERY_LIMIT}
        readings={importedHistory.data ?? []}
        plants={activePlants}
        plantReadStatus={resolveImportedHistoryHandoffReadStatus({
          isError: activePlantsIsError,
          isFetching: activePlantsIsFetching,
          isPending: activePlantsQuery.isPending,
          isPaused: activePlantsQuery.isPaused,
          hasRows: activePlants.length > 0,
        })}
        readStatus={resolveImportedSensorHistoryReadStatus({
          isError: importedHistory.isError,
          isFetching: importedHistory.isFetching,
          isPending: importedHistory.isPending,
          isPaused: importedHistory.isPaused,
          hasRows: (importedHistory.data?.length ?? 0) > 0,
        })}
        onRetry={() => {
          void importedHistory.refetch();
        }}
      />

      {id && !customerSurface && <TentSensorWebhookSettingsCard tentId={id} />}
      {id && !customerSurface && <TentBridgeTokensCard tentId={id} />}
      {id && <TentSensorSourceHealthCard tentId={id} />}

      <TentAiDoctorSessionsPanel tentId={id ?? null} />

      {activeCount > 0 &&
        id &&
        (() => {
          const primary = activePlants[0];
          const prefill = buildPlantQuickLogPrefill({
            plantId: primary?.id ?? null,
            plantName: primary?.name ?? null,
            growId: tent.growId ?? null,
            tentId: id,
            tentName: tent.name ?? null,
          });
          return (
            <FirstPlantMemoryCta prefill={prefill} testId="tent-detail-first-plant-memory-cta" />
          );
        })()}
    </div>
  );
}
