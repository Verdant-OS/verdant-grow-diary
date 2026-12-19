import VpdStageMissingBadge from "@/components/VpdStageMissingBadge";
import OneTentLoopNextStepCard from "@/components/OneTentLoopNextStepCard";
import EnvironmentStabilityCard from "@/components/EnvironmentStabilityCard";
import { computeEnvironmentStability } from "@/lib/environmentStabilityRules";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/store/auth";
import { useNowTick } from "@/hooks/useNowTick";
import { refreshSensorReadingsStatus } from "@/lib/growAdapters";
import {
  retainDisplayedVpdEvidence,
  selectSensorVpdDisplayEvidence,
} from "@/lib/sensorVpdDisplayEvidenceRules";
import { useSensorsPageSession } from "@/hooks/useSensorsPageSession";
import { decodeManualCorrectionHash } from "@/lib/manualSensorCorrectionContext";
import { Activity } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import SensorChart from "@/components/SensorChart";
import GrowDataSourceBadge from "@/components/GrowDataSourceBadge";
import ManualSensorReadingCard from "@/components/ManualSensorReadingCard";
import ManualSensorTrendChart from "@/components/ManualSensorTrendChart";
import { useSensorReadings } from "@/hooks/use-sensor-readings";
import SensorBridgeHealthCard from "@/components/SensorBridgeHealthCard";
import FirstTentSetupEmptyState from "@/components/FirstTentSetupEmptyState";
import EnvironmentCsvImportLauncher from "@/components/EnvironmentCsvImportLauncher";
import { Button } from "@/components/ui/button";
import SensorsTestbenchPanel from "@/components/SensorsTestbenchPanel";
import { useGrowTents, useGrowSensorReadings } from "@/hooks/useGrowData";
import { usePlants } from "@/hooks/use-plants";
import { useGrows } from "@/store/grows";
import { resolveTentEnvironmentStage, resolveTentGrowStage } from "@/lib/tentEnvironmentStageRules";
import { useSensorsQuickLogManualReadings } from "@/hooks/useSensorsQuickLogManualReadings";
import { mergeSensorsSeriesWithQuickLogManuals } from "@/lib/sensorsQuickLogManualSeriesRules";
import GrowDataLoadError, { GrowDataLoadingState } from "@/components/GrowDataLoadError";
import { useSoilMoistureCalibrations } from "@/hooks/useSoilMoistureCalibrations";
import SoilMoistureCalibrationCaptureCard from "@/components/SoilMoistureCalibrationCaptureCard";
import { classifyGrowDataSource } from "@/lib/growDataSourceLabelRules";
import { VPD_STAGE_HELPER_TEXT, normalizeVpdStage } from "@/lib/vpdStageTargetRules";
import {
  classifyTempAgainstStage,
  classifyRhAgainstStage,
  environmentMetricChipStatus,
} from "@/lib/environmentStageTargetRules";
import { cn } from "@/lib/utils";
import SensorSourceSummaryWidget from "@/components/SensorSourceSummaryWidget";
import SensorSourceLegendTooltip from "@/components/SensorSourceLegendTooltip";
import SensorSourceInlineLegend from "@/components/SensorSourceInlineLegend";
import { useLocation, useSearchParams } from "@/lib/react-router-compat";
import { useSensorCsvImportEntry } from "@/hooks/useSensorCsvImportEntry";
import { isSensorHashAnchorMounted } from "@/lib/sensorHashAnchorRules";
import { readSensorsPlantRouteIntent } from "@/lib/sensorRoutePlantIntentRules";
import { SENSOR_SOURCES_PARAM, parseSensorSourcesParam } from "@/lib/sensorSourceUrlRules";
import { classifySensorMetricState, type SensorMetricKey } from "@/lib/sensorMetricStateRules";
import { formatVpdKpa, VPD_DERIVED_NOTE, VPD_ROUNDING_NOTE } from "@/lib/vpdCalculationRules";
import SensorSourceLegendCompact from "@/components/SensorSourceLegendCompact";
import { buildSoilMoistureReadingViewModel } from "@/lib/soilMoistureReadingViewModel";
import EcowittBridgeTroubleshootingPanel from "@/components/EcowittBridgeTroubleshootingPanel";
import SensorIngestAuditReport from "@/components/SensorIngestAuditReport";
import { mapReadingsToOperatorAuditRows } from "@/lib/sensorsOperatorDiagnosticsViewModel";
import { EcowittLiveProofPanel } from "@/components/EcowittLiveProofPanel";
import type { EcowittProofRow } from "@/lib/ecowittLiveProofRules";
import { EcowittIngestAuditProofPanel } from "@/components/EcowittIngestAuditProofPanel";
import { useEcowittIngestAuditProofRows } from "@/hooks/useEcowittIngestAuditProofRows";
import { isUsableGrowSensorReading } from "@/lib/growSensorEvidenceRules";
import { useHasRole } from "@/hooks/useHasRole";
import { useLiveSensorServerGate } from "@/hooks/useLiveSensorServerGate";
import { SensorDevToolingAccess } from "@/lib/sensorDevToolingAccess";
import {
  buildSensorsRequiredTentGate,
  buildSensorsTentRouteIntentKey,
  readSensorsTentRouteIntent,
  resolveSensorsTentRouteSelection,
} from "@/lib/sensorRouteTentIntentRules";
import { LatestVpdReadingSelection } from "@/lib/latestVpdReadingSelection";
import {
  classifySensorReadingTrust,
  indexSensorReadingsByObservedMetric,
  readObservedSensorMetric,
  type LatestTrustedVpdInputs,
  sortSensorReadingsNewestFirst,
} from "@/lib/sensorReadingSelectionRules";

const METRICS = [
  { key: "temp", label: "Temperature" },
  { key: "rh", label: "Humidity" },
  { key: "vpd", label: "VPD" },
  { key: "co2", label: "CO₂" },
  { key: "soil", label: "Soil moisture" },
  { key: "ppfd", label: "PPFD" },
] as const;

const subscribeWithoutSession = () => () => {};
const readWithoutSession = () => null;

export default function Sensors() {
  const nowMs = useNowTick();
  const location = useLocation();
  const { user } = useAuth();
  const session = useSensorsPageSession(user?.id);
  const sessionState = useSyncExternalStore(
    session?.subscribe ?? subscribeWithoutSession,
    session?.getSnapshot ?? readWithoutSession,
    readWithoutSession,
  );
  const tentsQuery = useGrowTents();
  const { data: tents = [] } = tentsQuery;
  const [searchParams, setSearchParams] = useSearchParams();
  const sensorsTentRouteIntent = useMemo(
    () => readSensorsTentRouteIntent(searchParams),
    [searchParams],
  );
  // D-B6 handoff. Sensors carries this plant onward WITHOUT resolving it:
  // the page holds no plant rows, so it can neither check ownership nor name
  // the plant honestly, and a raw UUID must never reach the screen. The
  // consuming AI Doctor page revalidates it against the grower's own rows.
  const carriedPlantIntentId = useMemo(
    () => readSensorsPlantRouteIntent(searchParams),
    [searchParams],
  );
  const sensorsTentRouteIntentKey = useMemo(
    () => buildSensorsTentRouteIntentKey(sensorsTentRouteIntent, location.key),
    [location.key, sensorsTentRouteIntent],
  );
  const [localTentId, setTentId] = useState<string | null>(null);
  const [localAppliedIntentKey, setAppliedTentRouteIntentKey] = useState<string | null>(null);
  const [localGrowerSelection, setGrowerTentSelection] = useState<{
    intentKey: string;
    tentId: string;
  } | null>(null);
  const tentId = session ? (sessionState?.selection.tentId ?? null) : localTentId;
  const appliedTentRouteIntentKey = session
    ? (sessionState?.selection.appliedIntentKey ?? null)
    : localAppliedIntentKey;
  const growerTentSelection = session
    ? (sessionState?.selection.explicitSelection ?? null)
    : localGrowerSelection;
  const focusedSensorAnchorHashRef = useRef<string | null>(null);
  const explicitTentId =
    growerTentSelection?.intentKey === sensorsTentRouteIntentKey
      ? growerTentSelection.tentId
      : null;
  const requiredTentGate = buildSensorsRequiredTentGate({
    intent: sensorsTentRouteIntent,
    intentKey: sensorsTentRouteIntentKey,
    appliedIntentKey: appliedTentRouteIntentKey,
    currentTentId: tentId,
    explicitTentId,
    tents,
    tentsLoaded: tentsQuery.isSuccess,
  });
  // An exact-target handoff fails closed across every tent-scoped reader and
  // writer until the route is resolved or the grower consciously reselects.
  const activeTentId =
    requiredTentGate.resolutionPending || requiredTentGate.reselectionRequired ? null : tentId;
  // Do not fetch the all-tents aggregate into the Sensors browser cache.
  // `null` is an explicit no-scope sentinel until a persisted tent is chosen.
  const readingsQuery = useGrowSensorReadings(activeTentId);
  const quickLogManualQuery = useSensorsQuickLogManualReadings(activeTentId);
  const { data: tentReadings = [] } = readingsQuery;
  const clockedTentReadings = useMemo(
    () => refreshSensorReadingsStatus(tentReadings, new Date(nowMs)),
    [tentReadings, nowMs],
  );
  const readings = useMemo(
    () =>
      mergeSensorsSeriesWithQuickLogManuals(clockedTentReadings, quickLogManualQuery.data ?? []),
    [quickLogManualQuery.data, clockedTentReadings],
  );
  const operatorRole = useHasRole("operator");
  const liveSensorGate = useLiveSensorServerGate("live_sensor_stream", {
    tentId: activeTentId ?? null,
  });

  // Reconcile only after the authenticated tent query succeeds. A failed
  // first attempt must not consume the URL intent: its retry can still prove
  // whether the requested tent belongs to this grower. Exact-match intents
  // remain active across tent-list refreshes until a grower explicitly picks
  // another owned tent. Ordinary intents preserve the prior safe fallback.
  // Depend on tent *ids* (not array identity) so a referentially-new tents
  // array from a render-scoped mock cannot re-fire this effect forever.
  const tentsSyncKey = useMemo(() => tents.map((tent) => tent.id).join("\0"), [tents]);
  useEffect(() => {
    if (!tentsQuery.isSuccess) return;
    if (session) {
      session.reconcileSelection({
        intent: sensorsTentRouteIntent,
        intentKey: sensorsTentRouteIntentKey,
        tents,
        tentsLoaded: true,
      });
      return;
    }

    const intentChanged = appliedTentRouteIntentKey !== sensorsTentRouteIntentKey;
    setTentId((currentTentId) =>
      resolveSensorsTentRouteSelection({
        intent:
          sensorsTentRouteIntent.requireExactMatch === true
            ? {
                tentId: explicitTentId ?? sensorsTentRouteIntent.tentId,
                requireExactMatch: true,
                growId: explicitTentId ? null : sensorsTentRouteIntent.growId,
              }
            : intentChanged
              ? sensorsTentRouteIntent
              : !explicitTentId && sensorsTentRouteIntent.growId
                ? { tentId: null, growId: sensorsTentRouteIntent.growId }
                : null,
        currentTentId,
        tents,
      }),
    );
    setAppliedTentRouteIntentKey(sensorsTentRouteIntentKey);
    // tents is read inside; tentsSyncKey gates re-runs on content.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- content key
  }, [
    appliedTentRouteIntentKey,
    explicitTentId,
    sensorsTentRouteIntent,
    sensorsTentRouteIntentKey,
    tentsSyncKey,
    tentsQuery.isSuccess,
    session,
  ]);

  const selectedTent = tents.find((t) => t.id === activeTentId) ?? null;
  const selectedGrowId = selectedTent?.growId ?? null;
  // Loading and error shells omit #csv-import. The hash effect has to
  // subscribe to that mount or a fast tent response focuses nothing.
  const sensorHashAnchorMounted = isSensorHashAnchorMounted({
    tentsQueryError: tentsQuery.isError,
    readingsQueryError: readingsQuery.isError,
    tentsQueryLoading: tentsQuery.isLoading,
    readingsQueryLoading: readingsQuery.isLoading,
    resolutionPending: requiredTentGate.resolutionPending,
    reselectionRequired: requiredTentGate.reselectionRequired,
    tentCount: tents.length,
    selectedTentPresent: selectedTent !== null,
  });

  // React Router updates hashes without a full browser navigation, so make
  // the supported manual-reading and CSV-import deep links deterministic.
  // This only moves viewport/focus; it never opens a picker or starts import.
  useEffect(() => {
    const anchorId = location.hash.startsWith("#manual-reading")
      ? "manual-reading"
      : location.hash === "#csv-import"
        ? "csv-import"
        : null;
    if (!anchorId) {
      focusedSensorAnchorHashRef.current = null;
      return;
    }
    if (focusedSensorAnchorHashRef.current === location.hash) return;
    // CSV import is tent-scoped. Wait for the existing owner-validated tent
    // route selection before moving focus, so the grower lands on a usable
    // importer rather than a transient empty shell.
    if (anchorId === "csv-import" && (!tentsQuery.isSuccess || !activeTentId)) return;
    if (!sensorHashAnchorMounted) return;
    const target = document.getElementById(anchorId);
    if (!target) return;
    target.scrollIntoView?.({ behavior: "smooth", block: "start" });
    target.focus?.({ preventScroll: true });
    focusedSensorAnchorHashRef.current = location.hash;
  }, [
    activeTentId,
    appliedTentRouteIntentKey,
    location.hash,
    sensorHashAnchorMounted,
    tentsQuery.isSuccess,
  ]);
  const correctionCtx = useMemo(() => decodeManualCorrectionHash(location.hash), [location.hash]);
  const urlSensorSources = parseSensorSourcesParam(searchParams.get(SENSOR_SOURCES_PARAM));
  const filtered = useMemo(
    () =>
      sortSensorReadingsNewestFirst(readings.filter((reading) => reading.tentId === activeTentId)),
    [activeTentId, readings],
  );
  const latest = filtered[0] ?? null;
  const readingsByMetric = useMemo(() => indexSensorReadingsByObservedMetric(filtered), [filtered]);
  const recentSoilValues = useMemo(
    () =>
      readingsByMetric.soil
        .map((reading) => readObservedSensorMetric(reading, "soil"))
        .filter((value): value is number => value !== null)
        .slice(0, 3),
    [readingsByMetric],
  );
  const vpdStabilityReadings = readingsByMetric.vpd;
  const soilMoistureCalibrationsQuery = useSoilMoistureCalibrations({
    growId: selectedGrowId,
    tentId: activeTentId,
  });
  const { data: soilMoistureCalibrations = [] } = soilMoistureCalibrationsQuery;
  const soilMoistureCalibrationSchemaUnavailable =
    soilMoistureCalibrationsQuery.availability === "schema_unavailable";
  const soilMoistureCalibrationUnavailable =
    soilMoistureCalibrationSchemaUnavailable || soilMoistureCalibrationsQuery.isError;
  // Stage for the stage chips, VPD stability and the stage-missing badge. It
  // is resolved like the scoped Dashboard's single-tent view and the Alerts
  // page: this tent's grow row, the tent, and the active plants in it (QA
  // 2026-09-24, BUG-006 follow-up). Until this tent's grow row and the plant
  // rows are known, stage grading is withheld (Codex review on #1683).
  const { grows, loading: growsLoading, error: growsError } = useGrows();
  const plantsQuery = usePlants();
  const selectedTentStage = resolveTentEnvironmentStage({
    tentId: selectedTent?.id ?? null,
    tentGrowId: selectedGrowId,
    tentStage: selectedTent?.stage ?? null,
    ...resolveTentGrowStage({
      growId: selectedGrowId,
      grows,
      loading: growsLoading,
      error: growsError,
    }),
    // A failed refresh keeps the cached stages (React Query retains data).
    plants: plantsQuery.data ?? null,
  });
  const [previousVpdInputs, setPreviousVpdInputs] = useState<LatestTrustedVpdInputs | null>(null);
  const latestTrustedVpdInputs = useMemo(
    () => selectSensorVpdDisplayEvidence(filtered, previousVpdInputs),
    [filtered, previousVpdInputs],
  );
  const storedVpdReading = vpdStabilityReadings[0] ?? null;
  const storedVpdKpa = readObservedSensorMetric(storedVpdReading, "vpd");
  const storedCapturedAtMs = Date.parse(storedVpdReading?.capturedAt || storedVpdReading?.ts || "");
  const pairTempC = latestTrustedVpdInputs?.temperatureC ?? null;
  const pairRh = latestTrustedVpdInputs?.humidityPct ?? null;
  const pairCapturedAtMs = latestTrustedVpdInputs
    ? Date.parse(latestTrustedVpdInputs.reading.capturedAt || latestTrustedVpdInputs.reading.ts)
    : null;
  const vpdChoice = useMemo(
    () =>
      LatestVpdReadingSelection.choose({
        storedVpdKpa,
        storedCapturedAtMs,
        pairTempC,
        pairRh,
        pairCapturedAtMs,
      }),
    [storedVpdKpa, storedCapturedAtMs, pairTempC, pairRh, pairCapturedAtMs],
  );
  const latestObservedVpd = readObservedSensorMetric(vpdStabilityReadings[0] ?? null, "vpd");
  const derivedVpdKpa = vpdChoice.kind === "derived" ? vpdChoice.vpdKpa : null;
  // Remember inputs only while their derived estimate is on screen; an
  // observed VPD must never seed a later stale derivation.
  useEffect(() => {
    setPreviousVpdInputs(retainDisplayedVpdEvidence(latestTrustedVpdInputs, derivedVpdKpa));
  }, [latestTrustedVpdInputs, derivedVpdKpa]);
  const displayedVpdKpa = latestObservedVpd ?? derivedVpdKpa;
  const vpdStageMissing =
    displayedVpdKpa !== null && normalizeVpdStage(selectedTentStage) === "unknown";
  // Stability deliberately consumes only directly measured VPD readings —
  // the derived point estimate below is never fed into stability tracking.
  // Computed once here so the card and the derived-VPD reconciliation note
  // stay in sync over the same result.
  const vpdStability = useMemo(
    () =>
      computeEnvironmentStability(vpdStabilityReadings, {
        stage: selectedTentStage,
      }),
    [vpdStabilityReadings, selectedTentStage],
  );

  // AUD-003 fix: classify based on the actual latest reading. If a reading
  // exists but is older than the freshness window, label it "Stale" and
  // still render the chart instead of hiding it as "Unavailable". Only the
  // truly-empty case should render the empty state.
  // Sensor Truth P0: `useGrowSensorReadings` no longer falls back to demo
  // rows when Supabase returns empty — an empty slice honestly classifies
  // as Unavailable. When a real row is present, we trust its persisted
  // `source` column (`live | manual | csv | demo | stale | invalid`) and
  // never re-label it as demo just because it exists.
  const latestSourceRaw = (latest as unknown as { source?: string | null } | null)?.source ?? null;
  const latestSource =
    typeof latestSourceRaw === "string" && latestSourceRaw.length > 0 ? latestSourceRaw : null;
  const classification = classifyGrowDataSource(
    latest
      ? { source: latestSource, value: latest.temp, timestamp: latest.ts }
      : { source: null, value: null, timestamp: null },
    { now: nowMs },
  );

  const hasReadings = filtered.length > 0;
  const manualHistoryPending = Boolean(activeTentId) && quickLogManualQuery.isPending;
  const manualHistoryUnavailable = Boolean(activeTentId) && quickLogManualQuery.isError;
  const manualHistoryIncomplete = manualHistoryPending || manualHistoryUnavailable;
  const manualHistoryStateLabel = manualHistoryUnavailable
    ? "Unavailable"
    : quickLogManualQuery.fetchStatus === "paused"
      ? "Waiting for connection"
      : "Checking readings";
  const manualHistoryMessage = manualHistoryUnavailable
    ? "Quick Log manual history could not be fully checked. Try the read again."
    : quickLogManualQuery.fetchStatus === "paused"
      ? "Waiting for connection to check Quick Log manual history."
      : "Checking Quick Log manual history…";

  const manualTents = tents.map((t) => {
    const tentGrowId = t.growId ?? null;
    return {
      id: t.id as string,
      name: t.name as string,
      // Same Sensors/Alerts stage as the chips: grow row, tent, and active plants.
      stage: resolveTentEnvironmentStage({
        tentId: t.id,
        tentGrowId,
        tentStage: t.stage ?? null,
        ...resolveTentGrowStage({
          growId: tentGrowId,
          grows,
          loading: growsLoading,
          error: growsError,
        }),
        plants: plantsQuery.data ?? null,
      }),
    };
  });
  const selectTentByGrower = (nextTentId: string) => {
    if (session) {
      session.selectTent(nextTentId, sensorsTentRouteIntentKey, tents);
      return;
    }
    setGrowerTentSelection({ intentKey: sensorsTentRouteIntentKey, tentId: nextTentId });
    setTentId(nextTentId);
  };
  // Only auto-default when the chip-selected tent exists as a real DB tent;
  // otherwise leave it undefined so the user must consciously pick from the
  // tent dropdown rather than silently writing to manualTents[0].
  const defaultManualTentId = manualTents.find((t) => t.id === activeTentId)?.id;

  // Read-only recent readings for the PPFD-vs-environment trend chart.
  // Uses the existing tent-scoped sensor_readings hook (no new query,
  // no writes). Bound to the same tent the manual reading form targets
  // so PPFD + temperature/humidity/VPD lines up.
  const trendReadingsQuery = useSensorReadings(defaultManualTentId ?? null, 60);
  const trendReadings = trendReadingsQuery.data ?? [];
  const trendReadingsStatus = trendReadingsQuery.isLoading
    ? "loading"
    : trendReadingsQuery.isError
      ? "error"
      : "success";

  const operatorRequested = searchParams.get("operator") === "1";
  const operatorMode = SensorDevToolingAccess.canShow({
    requested: operatorRequested,
    roleStatus: operatorRole.status,
  });
  const canShowTestbench = SensorDevToolingAccess.canShowTestbench({
    requested: operatorRequested,
    roleStatus: operatorRole.status,
    serverGateState: liveSensorGate.state,
    evaluatedTentId: liveSensorGate.evaluatedTentId,
    activeTentId,
  });
  const ecowittIngestAuditProof = useEcowittIngestAuditProofRows({
    tentId: defaultManualTentId ?? null,
    enabled: operatorMode && Boolean(defaultManualTentId),
  });

  if (tentsQuery.isError || readingsQuery.isError) {
    return (
      <div>
        <PageHeader
          title="Sensor Data"
          description="Environmental telemetry across tents."
          icon={<Activity className="h-5 w-5" />}
        />
        <GrowDataLoadError
          resource="Sensor data"
          testId="sensors-grow-data-error"
          onRetry={() => {
            void Promise.all([tentsQuery.refetch(), readingsQuery.refetch()]);
          }}
        />
      </div>
    );
  }

  if (!sensorHashAnchorMounted) {
    return (
      <div>
        <PageHeader
          title="Sensor Data"
          description="Environmental telemetry across tents."
          icon={<Activity className="h-5 w-5" />}
        />
        <GrowDataLoadingState resource="Sensor data" testId="sensors-grow-data-loading" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Sensor Data"
        description="Environmental telemetry across tents."
        icon={<Activity className="h-5 w-5" />}
      />
      <SensorsCsvImportEntry />
      <OneTentLoopNextStepCard
        current="sensor-snapshot"
        ids={{
          growId: selectedGrowId ?? null,
          tentId: activeTentId,
          plantId: carriedPlantIntentId,
        }}
        testId="sensors-one-tent-loop-next-step-card"
        className="mb-3"
      />
      <div className="flex flex-wrap items-center gap-1.5 mb-4">
        {tents.map((t) => (
          <button
            key={t.id}
            onClick={() => selectTentByGrower(t.id)}
            className={cn(
              "text-xs px-2.5 py-1 rounded-full border transition",
              activeTentId === t.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-secondary/50 border-border/50 hover:bg-secondary",
            )}
          >
            {t.name}
          </button>
        ))}
        <GrowDataSourceBadge classification={classification} className="ml-2" />
      </div>
      {manualHistoryUnavailable ? (
        <div className="mb-4">
          <GrowDataLoadError
            resource="Quick Log manual history"
            testId="sensors-manual-history-error"
            message="Some Quick Log manual readings could not be checked. Available readings remain visible; previously loaded readings may be out of date."
            onRetry={() => {
              void quickLogManualQuery.refetch();
            }}
          />
        </div>
      ) : manualHistoryPending ? (
        <p
          role="status"
          className="mb-4 text-sm text-muted-foreground"
          data-testid="sensors-manual-history-pending"
        >
          {manualHistoryMessage}
        </p>
      ) : null}
      {(!manualHistoryIncomplete || vpdStabilityReadings.length > 0) && (
        <EnvironmentStabilityCard
          testId="sensors-environment-stability"
          className="mb-4"
          result={vpdStability}
        />
      )}
      {/* Presenter-only reconciliation: a derived VPD estimate can exist on
          the VPD card while stability is unavailable (no directly measured
          VPD series). Name both facts so they cannot read as contradictory. */}
      {derivedVpdKpa !== null && vpdStability.status === "unavailable" && (
        <p
          className="text-xs text-muted-foreground -mt-2 mb-4"
          data-testid="sensors-derived-vpd-stability-note"
        >
          A derived VPD estimate is available below; stability tracking requires directly recorded
          VPD readings.
        </p>
      )}
      <div className="grid lg:grid-cols-2 gap-4">
        {METRICS.map((m) => {
          // Resolve each metric from its own latest actual observation. A
          // newer sparse temperature snapshot must not erase or relabel an
          // older soil observation, and compatibility zeroes are never read.
          const metricReadings =
            m.key === "vpd"
              ? LatestVpdReadingSelection.historyForChart(readingsByMetric.vpd, filtered)
              : readingsByMetric[m.key];
          const recordedLatest = readingsByMetric[m.key][0] ?? null;
          const latestMetricReading =
            m.key === "vpd" && vpdChoice.kind === "derived"
              ? (latestTrustedVpdInputs?.reading ?? recordedLatest)
              : recordedLatest;
          const rawValue = readObservedSensorMetric(latestMetricReading, m.key);
          const chosenVpd = vpdChoice.kind === "none" ? null : vpdChoice.vpdKpa;
          const metricEvidenceReading =
            latestMetricReading ??
            (m.key === "vpd" ? (latestTrustedVpdInputs?.reading ?? null) : null);
          const metricTrust = classifySensorReadingTrust(metricEvidenceReading);
          const metricSource = metricEvidenceReading?.source ?? null;
          const metricClassification = classifyGrowDataSource(
            metricEvidenceReading
              ? {
                  source: metricSource,
                  value: m.key === "vpd" ? chosenVpd : rawValue,
                  timestamp: metricEvidenceReading.ts,
                }
              : { source: null, value: null, timestamp: null },
            { now: nowMs },
          );
          const value: number | null | undefined = m.key === "vpd" ? chosenVpd : rawValue;
          const isDerived = m.key === "vpd" && vpdChoice.kind === "derived";
          // Recent values for soil stuck-at-bound detection (newest 3).
          const recentValues = m.key === "soil" ? recentSoilValues : undefined;
          const state = classifySensorMetricState({
            metric: m.key as SensorMetricKey,
            value: value ?? null,
            source: metricSource,
            hasAnyReading: hasReadings,
            isStale: metricTrust.isStale || metricClassification.label === "Stale",
            isInvalid: metricTrust.isInvalid,
            isDerived,
            recentValues,
          });
          const unresolvedManualMetric =
            manualHistoryIncomplete &&
            (m.key === "temp" || m.key === "rh" || m.key === "vpd") &&
            value == null;
          const soilMoistureView =
            m.key === "soil" &&
            latestMetricReading &&
            rawValue !== null &&
            !soilMoistureCalibrationsQuery.isLoading &&
            !soilMoistureCalibrationUnavailable
              ? buildSoilMoistureReadingViewModel({
                  rawSoilMoisture: rawValue,
                  rawSource: metricSource,
                  context: {
                    growId: selectedGrowId,
                    tentId: activeTentId,
                    plantId: null,
                    deviceId: null,
                  },
                  calibrations: soilMoistureCalibrations,
                })
              : null;

          // Stage-aware status pill for Temperature/Humidity using the
          // latest reading + the selected tent's stage. Stale or missing
          // stage never reads as ok. Pure presenter; no writes.
          let envStatus: "ok" | "warn" | "bad" | null = null;
          let envLabel: string | null = null;
          if (
            m.key === "temp" &&
            latestMetricReading &&
            isUsableGrowSensorReading(latestMetricReading) &&
            state.kind !== "stale"
          ) {
            const r = classifyTempAgainstStage(rawValue, {
              stage: selectedTentStage,
            });
            envStatus = environmentMetricChipStatus(r);
            envLabel = r.label;
          } else if (
            m.key === "rh" &&
            latestMetricReading &&
            isUsableGrowSensorReading(latestMetricReading) &&
            state.kind !== "stale"
          ) {
            const r = classifyRhAgainstStage(rawValue, {
              stage: selectedTentStage,
            });
            envStatus = environmentMetricChipStatus(r);
            envLabel = r.label;
          }
          const envToneClass =
            envStatus === "ok"
              ? "border-[hsl(var(--success))]/60 text-[hsl(var(--success))]"
              : envStatus === "warn"
                ? "border-[hsl(var(--warning))] text-[hsl(var(--warning))]"
                : "border-destructive/60 text-destructive";

          const stateToneClass =
            state.tone === "caution"
              ? "border-[hsl(var(--warning))] text-[hsl(var(--warning))]"
              : "border-border/60 text-muted-foreground";

          const soilBadgeToneClass =
            m.key === "soil" && soilMoistureView
              ? soilMoistureView.calibrationBadgeTone === "ok"
                ? "border-[hsl(var(--success))]/60 text-[hsl(var(--success))]"
                : soilMoistureView.calibrationBadgeTone === "caution"
                  ? "border-[hsl(var(--warning))] text-[hsl(var(--warning))]"
                  : "border-border/60 text-muted-foreground"
              : null;

          return (
            <div key={m.key} className="glass rounded-2xl p-4">
              <div className="flex items-center justify-between mb-2 gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-semibold">{m.label}</h3>
                  {envStatus && envLabel && (
                    <span
                      data-testid={`sensors-stage-status-${m.key}`}
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] ${envToneClass}`}
                      title={envLabel}
                    >
                      {envLabel}
                    </span>
                  )}
                  <span
                    data-testid={`sensors-metric-state-${m.key}`}
                    data-kind={unresolvedManualMetric ? "unresolved" : state.kind}
                    data-tone={state.tone}
                    className={cn(
                      "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px]",
                      stateToneClass,
                    )}
                    title={unresolvedManualMetric ? manualHistoryMessage : state.message}
                  >
                    {unresolvedManualMetric ? manualHistoryStateLabel : state.label}
                  </span>
                  {m.key === "soil" && soilMoistureView && soilBadgeToneClass && (
                    <span
                      data-testid="sensors-soil-moisture-calibration-badge"
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] ${soilBadgeToneClass}`}
                      title={soilMoistureView.calibrationBadgeLabel}
                    >
                      {soilMoistureView.calibrationBadgeLabel}
                    </span>
                  )}
                  {m.key === "soil" && soilMoistureCalibrationsQuery.isLoading && (
                    <span
                      data-testid="sensors-soil-moisture-calibration-loading-badge"
                      className="inline-flex items-center rounded-full border border-border/60 px-2 py-0.5 text-[10px] text-muted-foreground"
                    >
                      Checking calibration…
                    </span>
                  )}
                  {m.key === "soil" && soilMoistureCalibrationUnavailable && (
                    <span
                      data-testid="sensors-soil-moisture-calibration-error-badge"
                      className="inline-flex items-center rounded-full border border-destructive/60 px-2 py-0.5 text-[10px] text-destructive"
                    >
                      Calibration unavailable
                    </span>
                  )}
                </div>
                {state.tone === "caution" && (
                  <GrowDataSourceBadge classification={metricClassification} />
                )}
              </div>
              {state.showChart && metricReadings.length > 0 ? (
                <SensorChart data={metricReadings} metric={m.key} height={200} />
              ) : (
                <p
                  className="text-xs text-muted-foreground py-6 text-center"
                  data-testid={`sensors-empty-${m.key}`}
                >
                  {unresolvedManualMetric || (isDerived && manualHistoryIncomplete)
                    ? manualHistoryMessage
                    : isDerived && state.tone !== "caution"
                      ? "No recorded VPD history to chart yet. The value below is calculated from temperature and humidity."
                      : state.message}
                </p>
              )}
              {m.key === "vpd" && isDerived && (
                <>
                  <p
                    className="text-[11px] text-muted-foreground mt-2"
                    data-testid="sensors-vpd-derived-value"
                  >
                    {formatVpdKpa(value as number)}
                  </p>
                  <p
                    className="text-[11px] text-muted-foreground mt-1"
                    data-testid="sensors-vpd-derived-note"
                  >
                    {VPD_DERIVED_NOTE}
                  </p>
                  <p
                    className="text-[10px] text-muted-foreground mt-0.5"
                    data-testid="sensors-vpd-rounding-note"
                  >
                    {VPD_ROUNDING_NOTE}
                  </p>
                </>
              )}
              {m.key === "soil" && soilMoistureView && (
                <div
                  className="mt-2 space-y-1"
                  data-testid="sensors-soil-moisture-calibration-display"
                >
                  <p
                    className="text-[12px] text-foreground font-medium"
                    data-testid="sensors-soil-moisture-primary"
                  >
                    {soilMoistureView.primaryLine}
                  </p>
                  {soilMoistureView.rawLine && (
                    <p
                      className="text-[11px] text-muted-foreground"
                      data-testid="sensors-soil-moisture-raw"
                    >
                      {soilMoistureView.rawLine}
                    </p>
                  )}
                  <p
                    className="text-[11px] text-muted-foreground"
                    data-testid="sensors-soil-moisture-calibration"
                  >
                    {soilMoistureView.calibrationLine}
                  </p>
                  <p
                    className="text-[11px] text-muted-foreground"
                    data-testid="sensors-soil-moisture-raw-source"
                  >
                    {soilMoistureView.rawSourceLine}
                  </p>
                  {soilMoistureView.calibrationSourceLine && (
                    <p
                      className="text-[11px] text-muted-foreground"
                      data-testid="sensors-soil-moisture-calibration-source"
                    >
                      {soilMoistureView.calibrationSourceLine}
                    </p>
                  )}
                </div>
              )}
              {m.key === "soil" && soilMoistureCalibrationsQuery.isLoading && (
                <p
                  className="mt-2 text-[11px] text-muted-foreground"
                  data-testid="sensors-soil-moisture-calibration-loading"
                >
                  Checking calibration records before labeling this reading.
                </p>
              )}
              {m.key === "soil" && soilMoistureCalibrationUnavailable && (
                <div
                  className="mt-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-[11px] text-muted-foreground"
                  role="alert"
                  data-testid="sensors-soil-moisture-calibration-error"
                >
                  <p>
                    {soilMoistureCalibrationSchemaUnavailable
                      ? "Calibration records aren't available on this deployment. Raw sensor history remains visible, but Verdant will not infer calibration status."
                      : "Calibration records couldn't be loaded. Raw sensor history remains visible, but Verdant will not infer calibration status from a failed read."}
                  </p>
                  {soilMoistureCalibrationsQuery.isError && (
                    <button
                      type="button"
                      className="mt-1 font-medium text-foreground underline underline-offset-2"
                      onClick={() => {
                        void soilMoistureCalibrationsQuery.refetch();
                      }}
                    >
                      Try calibration again
                    </button>
                  )}
                </div>
              )}
              {m.key === "vpd" && (
                <p
                  className="text-[11px] text-muted-foreground mt-2"
                  data-testid="sensors-vpd-stage-hint"
                >
                  {VPD_STAGE_HELPER_TEXT}
                </p>
              )}
              {m.key === "vpd" && vpdStageMissing && (
                <VpdStageMissingBadge testId="sensors-vpd-stage-missing-badge" className="mt-2" />
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4 max-w-xl" data-testid="sensors-soil-calibration-capture-anchor">
        {soilMoistureCalibrationSchemaUnavailable ? (
          <div
            className="rounded-xl border border-border/60 bg-secondary/20 p-4 text-sm text-muted-foreground"
            role="status"
            data-testid="sensors-soil-calibration-capture-unavailable"
          >
            Calibration capture is unavailable on this deployment. Raw sensor logging remains
            available.
          </div>
        ) : (
          <SoilMoistureCalibrationCaptureCard
            growId={selectedGrowId}
            tentId={activeTentId}
            tentName={selectedTent?.name ?? null}
            latestRawSoilMoisture={recentSoilValues[0] ?? null}
            calibrations={soilMoistureCalibrations}
          />
        )}
      </div>
      <div
        id="manual-reading"
        tabIndex={-1}
        className="mt-4 max-w-xl scroll-mt-24"
        data-testid="sensors-manual-reading-anchor"
      >
        {manualTents.length === 0 ? (
          <FirstTentSetupEmptyState surface="sensor_pairing" testId="sensors-first-tent-setup" />
        ) : requiredTentGate.reselectionRequired ? (
          <div
            className="glass rounded-xl border border-amber-500/30 p-4 space-y-3"
            data-testid="sensors-required-tent-unavailable"
            role="status"
          >
            <div className="space-y-1">
              <p className="text-sm font-medium">That snapshot target is no longer available.</p>
              <p className="text-xs text-muted-foreground">
                Verdant did not switch tents. Choose the tent you want before entering or saving a
                manual snapshot.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {manualTents.map((tent) => (
                <button
                  key={tent.id}
                  type="button"
                  className="rounded-md border border-border bg-secondary/50 px-3 py-1.5 text-xs hover:bg-secondary"
                  onClick={() => selectTentByGrower(tent.id)}
                >
                  Choose {tent.name}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ManualSensorReadingCard
            tents={manualTents}
            defaultTentId={defaultManualTentId}
            correction={correctionCtx}
            session={session ?? undefined}
          />
        )}
      </div>
      {manualTents.length > 0 && defaultManualTentId && (
        <div className="mt-4 max-w-xl">
          <ManualSensorTrendChart readings={trendReadings} />
        </div>
      )}
      <div
        id="csv-import"
        tabIndex={-1}
        className="mt-4 max-w-xl scroll-mt-24 rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus-visible:ring-2"
        data-testid="sensors-csv-import-anchor"
      >
        {requiredTentGate.reselectionRequired ? (
          <div
            className="rounded-md border border-dashed border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground"
            data-testid="sensors-csv-import-target-unavailable"
          >
            Choose a tent above before importing historical sensor data.
          </div>
        ) : (
          <EnvironmentCsvImportLauncher
            growId={selectedGrowId}
            tentId={activeTentId}
            testIdPrefix="sensors-csv-import"
          />
        )}
      </div>
      <div
        className="mt-4 max-w-xl rounded-lg border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground"
        data-testid="sensors-source-explainer"
      >
        <div className="mb-1 flex items-center justify-between gap-2 flex-wrap">
          <p className="font-semibold text-foreground">Sensor sources</p>
          <SensorSourceLegendTooltip testIdSuffix="sensors" />
        </div>
        <p>
          Verdant can show live ingest readings, grower-entered manual readings, explicitly labeled
          csv history, or demo data in demo mode. Stale or invalid telemetry is flagged and should
          not be treated as healthy current data.
        </p>
        <div className="mt-2">
          <SensorSourceInlineLegend
            testId="sensors-source-inline-legend"
            highlight={urlSensorSources}
          />
        </div>
      </div>
      <SensorSourceLegendCompact className="mt-4 max-w-xl" testId="sensors-source-legend-compact" />
      {(hasReadings || !manualHistoryIncomplete) && (
        <SensorSourceSummaryWidget
          className="mt-4 max-w-xl"
          readings={filtered.map((r) => ({
            source: (r as unknown as { source?: string | null }).source ?? null,
            captured_at: (r as unknown as { captured_at?: string | null }).captured_at ?? null,
            ts: r.ts,
          }))}
        />
      )}
      <div className="mt-4 max-w-xl">
        <SensorBridgeHealthCard
          sensorReadings={defaultManualTentId ? trendReadings : []}
          sensorReadingsStatus={defaultManualTentId ? trendReadingsStatus : "success"}
        />
      </div>
      {canShowTestbench && activeTentId && (
        <div className="mt-4 max-w-2xl">
          <SensorsTestbenchPanel tentId={activeTentId} tentName={selectedTent?.name ?? null} />
        </div>
      )}
      {operatorMode && (
        <section
          data-testid="sensors-operator-diagnostics"
          className="mt-6 max-w-3xl flex flex-col gap-3"
        >
          <header>
            <h2 className="text-sm font-semibold">Operator diagnostics — read-only</h2>
            <p className="text-[11px] text-muted-foreground">
              Use this panel after dry-run and one ingest probe. It does not start the bridge or
              verify the local message broker by itself.
            </p>
          </header>
          <EcowittBridgeTroubleshootingPanel
            input={{
              env: {
                tentIdConfigured: undefined,
                bridgeTokenStatus: "unknown",
                channelMapJsonValid: undefined,
              },
              lastReading: latest
                ? {
                    capturedAt:
                      (latest as unknown as { captured_at?: string | null }).captured_at ??
                      (latest as unknown as { ts?: string | null }).ts ??
                      null,
                    source: latestSource,
                    provider: null,
                    transport: null,
                    humidityPct: readObservedSensorMetric(latest, "rh"),
                    soilMoisturePct: readObservedSensorMetric(latest, "soil"),
                    airTempC: readObservedSensorMetric(latest, "temp"),
                    vpdKpa: readObservedSensorMetric(latest, "vpd"),
                  }
                : null,
            }}
          />
          <SensorIngestAuditReport
            operatorMode
            urlBinding={{
              searchParams,
              onSearchParamsChange: (next) => setSearchParams(next, { replace: true }),
            }}
            input={{
              rows: mapReadingsToOperatorAuditRows(
                filtered.map((r) => ({
                  id: (r as unknown as { id?: string }).id,
                  ts: r.ts,
                  captured_at:
                    (r as unknown as { captured_at?: string | null }).captured_at ?? null,
                  source: (r as unknown as { source?: string | null }).source ?? null,
                })),
                activeTentId,
              ),
            }}
          />
          <div data-testid="sensors-ecowitt-live-proof-wiring" className="flex flex-col gap-2">
            <p className="text-[11px] text-muted-foreground">
              Read-only EcoWitt proof from currently loaded sensor rows.
            </p>
            <EcowittLiveProofPanel
              tentId={defaultManualTentId ?? null}
              rows={
                defaultManualTentId ? (trendReadings as unknown as readonly EcowittProofRow[]) : []
              }
            />
            <EcowittIngestAuditProofPanel
              tentId={defaultManualTentId ?? null}
              status={ecowittIngestAuditProof.status}
              rows={ecowittIngestAuditProof.rows}
            />

            {!defaultManualTentId && (
              <p
                className="text-[11px] text-muted-foreground"
                data-testid="sensors-ecowitt-live-proof-unavailable"
              >
                Proof unavailable from currently loaded rows for this tent.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function SensorsCsvImportEntry() {
  const entry = useSensorCsvImportEntry();
  return (
    <Button
      type="button"
      variant="outline"
      className="mb-3"
      data-testid="sensors-csv-import-entry"
      onClick={entry.open}
    >
      {entry.label}
    </Button>
  );
}
