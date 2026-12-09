import { Link, useNavigate, useSearchParams } from "@/lib/react-router-compat";
import {
  Sprout,
  Filter,
  Archive,
  GitMerge,
  Search,
  CheckCircle2,
  Circle,
  ArrowRight,
  Sparkles,
  Gauge,
  AlertTriangle,
  LoaderCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import StageBadge from "@/components/StageBadge";
import EmptyState from "@/components/EmptyState";
import CreatePlantDialog from "@/components/CreatePlantDialog";
import ScopedGrowBanner from "@/components/ScopedGrowBanner";
import GrowBreadcrumbs from "@/components/GrowBreadcrumbs";
import GrowDataSourceDisclosure from "@/components/GrowDataSourceDisclosure";
import GrowDataLoadError, { GrowDataLoadingState } from "@/components/GrowDataLoadError";
import PlantPhoto from "@/components/PlantPhoto";
import PlantCardActionsMenu from "@/components/PlantCardActionsMenu";
import InfoPopover, { HELP_COPY } from "@/components/InfoPopover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGrowPlants, useGrowTents, getGrowDataMeta } from "@/hooks/useGrowData";
import { useAuth } from "@/store/auth";
import { useScopedGrow } from "@/hooks/useScopedGrow";
import { useGrows } from "@/store/grows";
import { useDiaryEntries } from "@/hooks/use-diary-entries";
import {
  useDiaryPhotoDisplayRows,
  type DiaryPhotoDisplayRow,
} from "@/hooks/useDiaryPhotoDisplayRows";
import {
  plantListPhotoFallbackUrls,
  selectPlantListPhotoFallbackRows,
} from "@/lib/plantListPhotoFallbackRules";
import { PlantCardPhotoPresentation } from "@/lib/plantCardPhotoPresentationRules";
import { useSensorReadings } from "@/hooks/use-sensor-readings";
import { dashboardPath, plantDetailPath, plantsPath } from "@/lib/routes";
import { cn } from "@/lib/utils";
import {
  plantHealthStatusLabel,
  plantHealthTone,
  type PlantHealthTone,
} from "@/lib/plantHealthRules";
import {
  filterVisiblePlants,
  getArchivedPlantLabel,
  shouldShowArchivedToggle,
  isActivePlant,
  withGrowArchiveVisibility,
} from "@/lib/archivedPlantVisibilityRules";
import { buildTentGrowIndex } from "@/lib/growAttributionRules";
import {
  buildGrowFilterOptions,
  filterPlantsByGrow,
  filterPlantsBySearch,
  summarizePlantsPageFilters,
  formatPlantsPageFilterSummary,
  plantsPageEmptyStateCopy,
  UNASSIGNED_GROW_FILTER_ID,
  UNASSIGNED_GROW_OPTION_NAME,
} from "@/lib/plantsPageFilterRules";
import {
  buildPlantsTentFilterChips,
  filterPlantsByTentChip,
} from "@/lib/plantsTentFilterChipsRules";
import { buildDashboardDailyGrowCheckPanel } from "@/lib/dashboardDailyGrowCheckPanelRules";
import { buildDailyCheckEntryHref } from "@/lib/dailyCheckPostSubmitRules";
import {
  classifyPlantsScopeState,
  classifyPlantsPageAsyncState,
  PLANTS_SUPPLEMENTAL_QUERY_LABELS,
  resolvePlantsTentFilter,
  selectCurrentPlantsQueryData,
  snapshotPlantsQuery,
  type PlantsSupplementalQueryKey,
} from "@/lib/plantsPageAsyncStateRules";
import { isOneTentActivationIntent } from "@/lib/connectedOneTentActivationRules";
import { readFastAddParam, fastAddPickerBannerCopy } from "@/lib/fastAddActionRules";
import {
  buildPlantQuickLogPrefill,
  PLANT_QUICKLOG_PREFILL_EVENT,
} from "@/lib/plantQuickLogPrefillRules";

// Stable fail-closed fallback for unset/placeholder query data. Keeping this
// outside render prevents false dependency changes in the derived view models.
const EMPTY_QUERY_ROWS: never[] = [];

const HEALTH_DOT_CLASSES: Readonly<Record<PlantHealthTone, string>> = {
  success: "bg-[hsl(var(--success))]",
  warning: "bg-[hsl(var(--warning))]",
  destructive: "bg-destructive",
  neutral: "bg-muted-foreground",
};

function formatPlantHealthLabel(health: string | null | undefined): string {
  return `Plant health: ${plantHealthStatusLabel(health)}`;
}

function formatPlantHealthAriaLabel(health: string | null | undefined): string {
  return `Plant health status: ${plantHealthStatusLabel(health)}. Sensor status is shown separately.`;
}

export default function Plants() {
  const [searchParams] = useSearchParams();
  const pendingFastAdd = readFastAddParam(searchParams.toString());
  const { user } = useAuth();
  const { urlGrowId, scopedGrowName, isValidScopedGrow, backHref } = useScopedGrow();
  const navigate = useNavigate();
  const {
    grows,
    archivedGrows = [],
    loading: growsLoading = false,
    error: growsError = null,
    refresh: refreshGrows,
  } = useGrows();
  const validGrowId = isValidScopedGrow ? (urlGrowId ?? undefined) : undefined;
  const scopeState = classifyPlantsScopeState({
    hasRequestedGrow: !!urlGrowId,
    isLoading: growsLoading,
    hasError: !!growsError,
    isValid: isValidScopedGrow,
  });
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");
  const activePlantsQuery = useGrowPlants(undefined, urlGrowId ?? undefined);
  const allPlantsQuery = useGrowPlants(undefined, urlGrowId ?? undefined, {
    includeArchived: true,
  });
  // Cross-grow plant list (for grow-filter option counts). Scoped to active
  // (non-archived/merged) plants — the grow filter intentionally only counts
  // plants growers normally work with.
  const workspacePlantsQuery = useGrowPlants(undefined, undefined);
  const tentsQuery = useGrowTents(urlGrowId ?? undefined);
  const diaryQuery = useDiaryEntries();
  // Sensor evidence is read per tent in scope, never as one unscoped
  // all-tents read (that read hit the Postgres statement timeout). Scope is
  // unresolved (pending) until both the plants and tents reads have data.
  const scopePlants = selectCurrentPlantsQueryData(allPlantsQuery);
  const scopeTents = selectCurrentPlantsQueryData(tentsQuery);
  const sensorReadingsQuery = useSensorReadings(
    {
      tentIds:
        scopePlants && scopeTents
          ? [...scopePlants.map((plant) => plant.tentId), ...scopeTents.map((tent) => tent.id)]
          : null,
      scopeError: allPlantsQuery.isError || tentsQuery.isError,
      retryScope: () => Promise.all([allPlantsQuery.refetch(), tentsQuery.refetch()]),
    },
    500,
  );
  const activePlants = selectCurrentPlantsQueryData(activePlantsQuery) ?? EMPTY_QUERY_ROWS;
  const allPlants = selectCurrentPlantsQueryData(allPlantsQuery) ?? EMPTY_QUERY_ROWS;
  const allGrowsActivePlants =
    selectCurrentPlantsQueryData(workspacePlantsQuery) ?? EMPTY_QUERY_ROWS;
  const tents = selectCurrentPlantsQueryData(tentsQuery) ?? EMPTY_QUERY_ROWS;
  const rawDiary = selectCurrentPlantsQueryData(diaryQuery) ?? EMPTY_QUERY_ROWS;
  const rawReadings = selectCurrentPlantsQueryData(sensorReadingsQuery) ?? EMPTY_QUERY_ROWS;
  // One-tent onboarding activation handoff (feat #367): when arriving with the
  // activation intent and a tent that resolves inside the scoped grow, the
  // create dialog opens pre-scoped to that tent.
  const requestedActivationTentId = searchParams.get("tentId");
  const activationTent =
    validGrowId && isOneTentActivationIntent(searchParams.get("intent"))
      ? (tents.find(
          (tent) => tent.id === requestedActivationTentId && tent.growId === validGrowId,
        ) ?? null)
      : null;
  const activationIntent = !!activationTent;
  const plantsAsyncState = classifyPlantsPageAsyncState({
    primary: snapshotPlantsQuery(allPlantsQuery),
    supplemental: [
      { key: "active", query: snapshotPlantsQuery(activePlantsQuery) },
      { key: "workspace", query: snapshotPlantsQuery(workspacePlantsQuery) },
      { key: "tents", query: snapshotPlantsQuery(tentsQuery) },
      { key: "diary", query: snapshotPlantsQuery(diaryQuery) },
      { key: "sensors", query: snapshotPlantsQuery(sensorReadingsQuery) },
    ],
  });
  // Daily-check evidence stays fail-closed (sensor-truth hardening): when the
  // diary or sensor reads error or are still loading, daily-check status is
  // withheld rather than assumed empty.
  const dailyCheckEvidenceError = diaryQuery.isError || sensorReadingsQuery.isError;
  const dailyCheckEvidenceLoading = diaryQuery.isLoading || sensorReadingsQuery.isLoading;
  const dailyCheckEvidenceReady = !dailyCheckEvidenceError && !dailyCheckEvidenceLoading;
  const plantsMeta = getGrowDataMeta(["grow", "plants", "all", urlGrowId ?? "all"], user?.id);
  const tentsMeta = getGrowDataMeta(["grow", "tents", urlGrowId ?? "all"], user?.id);
  const [tentFilter, setTentFilter] = useState<string>("all");
  // Unassigned grow bucket: plants.grow_id is nullable, and there is no real
  // grow id to route to, so the sentinel selection lives in component state
  // while the URL stays unscoped (all-grows query).
  const [showUnassignedOnly, setShowUnassignedOnly] = useState(false);

  // The state reset keeps the visible selection canonical after navigation;
  // effectiveTentFilter already fails closed during the first new-scope render.
  useEffect(() => {
    setTentFilter("all");
    // A real grow scope always clears the display-side unassigned bucket.
    if (urlGrowId) setShowUnassignedOnly(false);
  }, [urlGrowId]);

  // Daily Grow Check: derive checked-today per plant using the same rules
  // module Dashboard and Plant Detail use. Read-only; never invents state.
  const dailyCheckByPlant = useMemo(() => {
    if (!dailyCheckEvidenceReady) {
      return new Map<string, { checkedToday: boolean; methodLabel: string | null }>();
    }
    const panel = buildDashboardDailyGrowCheckPanel({
      now: new Date(),
      scopedGrowId: urlGrowId ?? null,
      plants: allPlants.map((p) => ({
        id: p.id,
        name: p.name,
        tentId: p.tentId,
        growId: (p as { growId?: string | null }).growId ?? null,
        isArchived: p.isArchived,
        lastNote: p.lastNote,
      })),
      tents: tents.map((t) => ({ id: t.id, name: t.name })),
      manualReadings: rawReadings
        .filter((r) => r.source === "manual")
        .map((r) => ({
          ts: r.ts,
          created_at: r.created_at,
          id: r.id,
          tent_id: r.tent_id,
        })),
      diaryEntries: rawDiary.map((e) => ({
        entry_at: e.entry_at,
        created_at: e.created_at,
        id: e.id,
        plant_id: e.plant_id,
        tent_id: e.tent_id,
      })),
    });
    const map = new Map<string, { checkedToday: boolean; methodLabel: string | null }>();
    for (const row of panel.rows)
      map.set(row.plantId, { checkedToday: row.checkedToday, methodLabel: row.methodLabel });
    return map;
  }, [allPlants, tents, rawReadings, rawDiary, urlGrowId, dailyCheckEvidenceReady]);

  // Tent → grow rollup index (BUG-A): resolves a plant's grow through its
  // tent when the plant's own grow_id is null, so tent-owned plants count
  // under their grow instead of "Unassigned". Built from the tents the page
  // already loads for chips.
  const tentGrowById = useMemo(
    () => buildTentGrowIndex(tents.map((t) => ({ id: t.id, growId: t.growId ?? null }))),
    [tents],
  );

  // Grow filter — sourced from the workspace grows list + active plants.
  // Until the grows list has loaded it is empty, so the "in archived grows"
  // count would name every assigned plant.
  const growsListResolved = !growsLoading && !growsError;
  const growFilterOptions = useMemo(
    () => buildGrowFilterOptions(grows, allGrowsActivePlants, tentGrowById, { growsListResolved }),
    [grows, allGrowsActivePlants, tentGrowById, growsListResolved],
  );

  // Grow scope: real grows are scoped server-side via urlGrowId; the
  // unassigned bucket is display-side only, so it is applied here before
  // every consumer (chips, grid, summary) reads the list.
  const growScopedPlants = showUnassignedOnly
    ? filterPlantsByGrow(allPlants, UNASSIGNED_GROW_FILTER_ID, tentGrowById)
    : allPlants;

  const archivedGrowIds = new Set((archivedGrows ?? []).map((grow) => grow.id));
  const plantsForList = withGrowArchiveVisibility(growScopedPlants, archivedGrowIds);
  const hasArchived = shouldShowArchivedToggle(plantsForList);
  const archivedCount = plantsForList.filter((p) => !isActivePlant(p)).length;

  // Filter chips — counts MUST match what the grid will render under the
  // currently-applied archived + search filters (AUD-005). Tent buckets
  // are derived from the same post-archive + post-search set the grid
  // uses, so chip totals and visible card counts always agree. Built
  // before the tent selection is reconciled so the "No tent" sentinel
  // chip is a valid selection exactly while it is rendered.
  const filterEntries = buildPlantsTentFilterChips(plantsForList, tents, {
    showArchived,
    search,
  });
  const effectiveTentFilter = resolvePlantsTentFilter(
    tentFilter,
    filterEntries.filter((chip) => chip.id !== "all").map((chip) => chip.id),
  );

  // Pipeline: archived visibility → grow scope (query or unassigned bucket,
  // already applied above) → tent chip → plant search. Each step is
  // independent and labeled in the UI.
  const visibleAfterArchive = filterVisiblePlants(plantsForList, { showArchived });
  const visibleAfterTent = filterPlantsByTentChip(visibleAfterArchive, effectiveTentFilter);
  const filtered = filterPlantsBySearch(visibleAfterTent, search, tents);

  const [unavailableProfilePhotoKeys, setUnavailableProfilePhotoKeys] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const noteUnavailableProfilePhoto = useCallback(
    (source: string) => {
      const key = JSON.stringify([user?.id ?? null, source]);
      setUnavailableProfilePhotoKeys((previous) =>
        previous.has(key) ? previous : new Set([...previous, key]),
      );
    },
    [user?.id],
  );
  const unavailableProfilePhotoPlantIds = useMemo(
    () =>
      new Set(
        filtered
          .filter((plant) =>
            unavailableProfilePhotoKeys.has(JSON.stringify([user?.id ?? null, plant.photo])),
          )
          .map((plant) => plant.id),
      ),
    [filtered, unavailableProfilePhotoKeys, user?.id],
  );

  // Cards without a profile photo, or whose profile failed, show their newest diary photo, like
  // the Plant Detail hero (#2257). The diary is already loaded for this page;
  // the visible cards' photos are signed in one capped batch.
  const photoFallbackRows = useMemo(
    () =>
      selectPlantListPhotoFallbackRows({
        plants: filtered,
        diaryRows: rawDiary,
        viewerUserId: user?.id,
        unavailableProfilePhotoPlantIds,
      }),
    [filtered, rawDiary, user?.id, unavailableProfilePhotoPlantIds],
  );
  const photoFallbackDisplay = useDiaryPhotoDisplayRows(
    photoFallbackRows as ReadonlyArray<DiaryPhotoDisplayRow>,
  );
  const photoFallbackByPlant = useMemo(
    () => plantListPhotoFallbackUrls(photoFallbackDisplay.rows),
    [photoFallbackDisplay.rows],
  );
  const photoFallbackPlantIds = useMemo(() => {
    const ids = new Set<string>();
    for (const row of photoFallbackRows) {
      const plantId = PlantCardPhotoPresentation.plantIdFromDiaryRow(row);
      if (plantId) ids.add(plantId);
    }
    return ids;
  }, [photoFallbackRows]);
  const diaryPhotoPending = diaryQuery.isLoading || diaryQuery.isPending;
  const diaryPhotoFailed =
    diaryQuery.isError && selectCurrentPlantsQueryData(diaryQuery) == null;
  const fallbackSigningPending =
    photoFallbackDisplay.isResolvingPrivatePhotos || photoFallbackDisplay.isPrivatePhotoReadPaused;
  const fallbackBatchFailed = photoFallbackDisplay.hasPrivatePhotoBatchError;

  // Filter summary — counts only active plants under the current grow scope.
  // Uses plantsForList, the same list the grid, chips and archived toggle use,
  // so a plant in an archived grow is counted as archived everywhere.
  const summary = summarizePlantsPageFilters(plantsForList, {
    selectedGrowId: showUnassignedOnly ? UNASSIGNED_GROW_FILTER_ID : urlGrowId,
    selectedGrowName: showUnassignedOnly ? UNASSIGNED_GROW_OPTION_NAME : scopedGrowName,
    search,
  });
  const summaryLine = formatPlantsPageFilterSummary(summary);

  const emptyCopy = plantsPageEmptyStateCopy(filtered.length, {
    selectedGrowId: showUnassignedOnly ? UNASSIGNED_GROW_FILTER_ID : urlGrowId,
    selectedGrowName: showUnassignedOnly ? UNASSIGNED_GROW_OPTION_NAME : scopedGrowName,
    search,
  });

  const handleGrowFilterChange = (value: string) => {
    // Sentinel → display-side unassigned bucket; there is no grow id to
    // route to, so the URL clears to the unscoped (all-grows) query.
    setShowUnassignedOnly(value === UNASSIGNED_GROW_FILTER_ID);
    // Every grow-scope change restarts the tent selection at "all" — the
    // URL effect only covers changes that actually move urlGrowId.
    setTentFilter("all");
    // "" → All grows (clear scope).
    navigate(value && value !== UNASSIGNED_GROW_FILTER_ID ? plantsPath(value) : plantsPath());
  };

  const pageLead = (
    <>
      <GrowBreadcrumbs
        growId={urlGrowId}
        growName={scopedGrowName}
        current="Plants"
        section="plants"
      />
      <PageHeader
        title="Plants"
        description="Every plant you're tracking, across every tent."
        icon={<Sprout className="h-5 w-5" />}
        actions={
          scopeState === "unscoped" || scopeState === "valid" ? (
            <CreatePlantDialog
              key={activationIntent ? "one-tent-activation" : "standard-create"}
              defaultGrowId={validGrowId}
              defaultTentId={activationTent?.id}
              requireTent={activationIntent}
              initiallyOpen={activationIntent}
              onCreated={
                activationIntent && validGrowId && activationTent
                  ? (plant) => {
                      const prefill = buildPlantQuickLogPrefill({
                        plantId: plant.id,
                        plantName: plant.name,
                        growId: validGrowId,
                        tentId: activationTent.id,
                        tentName: activationTent.name,
                      });
                      navigate(dashboardPath(validGrowId));
                      if (prefill && typeof window !== "undefined") {
                        window.dispatchEvent(
                          new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
                            detail: prefill,
                          }),
                        );
                      }
                    }
                  : undefined
              }
            />
          ) : null
        }
      />
      {pendingFastAdd ? (
        <p
          role="status"
          data-testid="fast-add-picker-banner"
          className="mb-4 rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
        >
          {fastAddPickerBannerCopy("plant", pendingFastAdd)}
        </p>
      ) : null}
    </>
  );

  const renderLoading = (reason: "scope" | "plants") => (
    <div>
      {pageLead}
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        data-testid="plants-loading"
        data-loading-reason={reason}
        className="glass rounded-2xl min-h-48 p-6 flex items-center justify-center text-center"
      >
        <div className="space-y-2">
          <LoaderCircle className="h-6 w-6 animate-spin text-primary mx-auto" aria-hidden="true" />
          <p className="font-medium">Loading plants…</p>
          <p className="text-sm text-muted-foreground">
            {reason === "scope"
              ? "Confirming the selected grow before enabling plant actions."
              : "Confirming the selected grow before showing plant records."}
          </p>
        </div>
      </div>
    </div>
  );

  if (scopeState === "loading") return renderLoading("scope");

  if (scopeState === "error") {
    return (
      <div>
        {pageLead}
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title="Grow scope unavailable"
          description="We couldn't verify the selected grow. Plant actions stay disabled until that grow is confirmed."
          action={
            typeof refreshGrows === "function" ? (
              <Button
                type="button"
                variant="outline"
                data-testid="plants-retry-scope"
                onClick={() => void refreshGrows()}
              >
                Retry grow scope
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  if (scopeState === "invalid") {
    return (
      <div>
        {pageLead}
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title="Grow unavailable"
          description="This grow could not be found in your account. No other grow was selected in its place."
          action={
            <Button asChild variant="outline">
              <Link to={plantsPath()}>View all plants</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (plantsAsyncState.kind === "loading") return renderLoading("plants");

  if (plantsAsyncState.kind === "error") {
    return (
      <div>
        {pageLead}
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title="Plants unavailable"
          description="We couldn't confirm your plant records. Nothing has been changed; try this plant-list request again."
          action={
            <Button
              type="button"
              variant="outline"
              data-testid="plants-retry-primary"
              aria-label="Retry plant list"
              onClick={() => void allPlantsQuery.refetch()}
            >
              Retry plant list
            </Button>
          }
        />
      </div>
    );
  }

  const supplementalRefetch: Record<PlantsSupplementalQueryKey, () => unknown> = {
    active: activePlantsQuery.refetch,
    workspace: workspacePlantsQuery.refetch,
    tents: tentsQuery.refetch,
    diary: diaryQuery.refetch,
    sensors: sensorReadingsQuery.refetch,
  };

  return (
    <div>
      {pageLead}

      {/* Grow filter + plant search row — the two controls are deliberately
          labeled separately so the grow filter is not mistaken for a plant
          picker. */}
      <div className="mb-3 grid gap-3 sm:grid-cols-2" data-testid="plants-filter-controls">
        <div data-testid="plants-grow-filter">
          <label
            htmlFor="plants-grow-filter-select"
            className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground mb-1"
          >
            Filter by grow
            <InfoPopover
              title="Filter by grow"
              body="Use this to filter plants by grow. Choose 'All grows' to show every plant you can see."
              testKey="plants-grow-filter"
            />
          </label>
          <select
            id="plants-grow-filter-select"
            data-testid="plants-grow-filter-select"
            aria-label="Filter plants by grow"
            value={showUnassignedOnly ? UNASSIGNED_GROW_FILTER_ID : (urlGrowId ?? "")}
            onChange={(e) => handleGrowFilterChange(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring"
          >
            {growFilterOptions.map((o) => (
              <option
                key={o.id || "__all__"}
                value={o.id}
                data-testid={`plants-grow-filter-option-${o.id || "all"}`}
                data-plant-count={o.plantCount}
              >
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div data-testid="plants-search">
          <label
            htmlFor="plants-search-input"
            className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground mb-1"
          >
            Search plants
            <InfoPopover
              title="Search plants"
              body="Search visible plants by name, strain, or tent. This does not change which grow is selected."
              testKey="plants-search"
            />
          </label>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              id="plants-search-input"
              data-testid="plants-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plants by name, strain, or tent…"
              className="h-9 pl-8 text-sm"
              aria-label="Search plants by name, strain, or tent"
            />
          </div>
        </div>
      </div>

      {/* Current grow context strip — explains exactly what is shown. */}
      <div
        className="mb-3 flex items-center gap-2 text-xs text-muted-foreground flex-wrap"
        data-testid="plants-current-grow-strip"
      >
        <span data-testid="plants-filter-summary">{summaryLine}</span>
        {summary.archivedHiddenCount > 0 && !showArchived && (
          <span className="text-muted-foreground/80" data-testid="plants-archived-hidden-note">
            · {summary.archivedHiddenCount} archived/merged hidden
          </span>
        )}
        <InfoPopover
          title="Current grow data"
          body={HELP_COPY.currentGrowData}
          testKey="plants-current-grow-data"
        />
      </div>

      {urlGrowId && (
        <ScopedGrowBanner
          growId={urlGrowId}
          growName={scopedGrowName}
          label="plants"
          clearHref={plantsPath()}
          backHref={backHref}
        />
      )}

      <GrowDataSourceDisclosure
        resource="plants"
        hasAnyData={activePlants.length > 0 || allPlants.length > 0}
        metas={[plantsMeta, tentsMeta]}
        testId="plants-data-source-disclosure"
      />

      {plantsAsyncState.kind === "limited" && (
        <section
          role="status"
          data-testid="plants-limited-data"
          className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-medium">Some plant details are limited</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Confirmed plant cards stay visible. Missing tent or check details are not inferred.
              </p>
              <ul className="mt-2 space-y-1.5 text-xs">
                {plantsAsyncState.primaryRefreshFailed && (
                  <li
                    data-testid="plants-primary-refresh-error"
                    aria-live="polite"
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>Plant list refresh unavailable.</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      data-testid="plants-retry-primary"
                      aria-label="Retry plant list refresh"
                      onClick={() => void allPlantsQuery.refetch()}
                    >
                      Retry
                    </Button>
                  </li>
                )}
                {plantsAsyncState.failedSupplementalKeys.map((key) => (
                  <li
                    key={key}
                    data-testid={`plants-supplemental-error-${key}`}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>{PLANTS_SUPPLEMENTAL_QUERY_LABELS[key]} unavailable.</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      data-testid={`plants-retry-${key}`}
                      aria-label={`Retry ${PLANTS_SUPPLEMENTAL_QUERY_LABELS[key].toLowerCase()}`}
                      onClick={() => void supplementalRefetch[key]()}
                    >
                      Retry
                    </Button>
                  </li>
                ))}
                {plantsAsyncState.staleSupplementalKeys.map((key) => (
                  <li
                    key={key}
                    data-testid={`plants-supplemental-stale-${key}`}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>
                      {PLANTS_SUPPLEMENTAL_QUERY_LABELS[key]} refresh failed; showing last loaded
                      data.
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      data-testid={`plants-retry-${key}`}
                      aria-label={`Retry ${PLANTS_SUPPLEMENTAL_QUERY_LABELS[key].toLowerCase()}`}
                      onClick={() => void supplementalRefetch[key]()}
                    >
                      Retry
                    </Button>
                  </li>
                ))}
                {plantsAsyncState.pendingSupplementalKeys.map((key) => (
                  <li
                    key={key}
                    data-testid={`plants-supplemental-pending-${key}`}
                    className="text-muted-foreground"
                  >
                    {PLANTS_SUPPLEMENTAL_QUERY_LABELS[key]} still loading.
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {dailyCheckEvidenceError ? (
        <GrowDataLoadError
          resource="Daily check evidence"
          testId="plants-daily-check-evidence-error"
          message="Verdant could not load recent observations, so daily check status is unavailable rather than assumed empty."
          onRetry={() => {
            void Promise.all([diaryQuery.refetch(), sensorReadingsQuery.refetch()]);
          }}
        />
      ) : dailyCheckEvidenceLoading ? (
        <GrowDataLoadingState
          resource="Daily check evidence"
          testId="plants-daily-check-evidence-loading"
        />
      ) : null}

      {/* Contextual help cluster — click/tap popovers, never hover-only. */}
      <div
        className="mb-4 flex items-center gap-1.5 text-[11px] text-muted-foreground flex-wrap"
        data-testid="plants-help-cluster"
      >
        <span className="uppercase tracking-wider">What do these labels mean?</span>
        <InfoPopover
          title="Manual snapshot"
          body={HELP_COPY.manualSnapshot}
          testKey="plants-manual-snapshot"
        />
        <InfoPopover
          title="Live sensor data"
          body={HELP_COPY.liveSensorData}
          testKey="plants-live-sensor-data"
        />
        <InfoPopover
          title="Simulated data"
          body={HELP_COPY.simulatedData}
          testKey="plants-simulated-data"
        />
        <InfoPopover title="Stale data" body={HELP_COPY.staleData} testKey="plants-stale-data" />
        <InfoPopover title="Mixed data" body={HELP_COPY.mixedData} testKey="plants-mixed-data" />
        <InfoPopover
          title="Archived / merged plants"
          body={HELP_COPY.archivedMergedPlants}
          testKey="plants-archived-merged"
        />
      </div>

      <div className="flex items-center gap-1.5 mb-4 flex-wrap">
        <Filter className="h-3.5 w-3.5 text-muted-foreground mr-1" />
        {filterEntries.map((t) => (
          <button
            key={t.id}
            onClick={() => setTentFilter(t.id)}
            data-testid={`plants-tent-filter-${t.id}`}
            data-count={t.count}
            className={cn(
              "text-xs px-2.5 py-1 rounded-full border transition",
              effectiveTentFilter === t.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-secondary/50 border-border/50 hover:bg-secondary",
            )}
          >
            {t.name} ({t.count})
          </button>
        ))}
        {hasArchived && archivedCount > 0 && (
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            data-testid="plants-show-archived-toggle"
            data-archived-count={archivedCount}
            aria-pressed={showArchived}
            className={cn(
              "ml-auto text-xs px-2.5 py-1 rounded-full border transition inline-flex items-center gap-1",
              showArchived
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-secondary/50 border-border/50 hover:bg-secondary",
            )}
          >
            <Archive className="h-3 w-3" />
            {showArchived ? `Hide archived (${archivedCount})` : `Show archived (${archivedCount})`}
          </button>
        )}
      </div>

      {filtered.length === 0 &&
      allPlants.length === 0 &&
      plantsAsyncState.kind === "limited" &&
      plantsAsyncState.primaryRefreshFailed ? (
        <p
          role="status"
          data-testid="plants-empty-unconfirmed"
          className="rounded-xl border border-border/60 bg-card/40 p-4 text-sm text-muted-foreground"
        >
          Verdant cannot confirm whether this grow has plants while the plant list refresh is
          unavailable. Retry the plant list above.
        </p>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Sprout className="h-6 w-6" />}
          title={emptyCopy ?? "No plants yet"}
          description={
            search.trim()
              ? "Try a different name, strain, or tent."
              : urlGrowId
                ? "Add your first plant to this grow."
                : "Add your first plant and assign it to a tent."
          }
        />
      ) : (
        <div
          className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          data-testid="plants-grid"
          data-visible-count={filtered.length}
        >
          {filtered.map((p) => {
            const tent = tents.find((t) => t.id === p.tentId);
            const dot = HEALTH_DOT_CLASSES[plantHealthTone(p.health)];
            const archivedLabel = getArchivedPlantLabel(p);
            const isInactive = archivedLabel.kind !== "active";
            const dailyCheckEntry = dailyCheckByPlant.get(p.id);
            const checkedToday = !isInactive && dailyCheckEntry?.checkedToday === true;
            const showDailyCheckBadge =
              !isInactive && dailyCheckEvidenceReady && dailyCheckByPlant.has(p.id);
            const methodLabel = checkedToday ? (dailyCheckEntry?.methodLabel ?? null) : null;
            return (
              <div key={p.id} className="relative animate-fade-in">
                <Link
                  to={plantDetailPath(p.id)}
                  data-testid="plant-card"
                  data-archived={isInactive ? "true" : "false"}
                  data-archived-kind={archivedLabel.kind}
                  className={cn(
                    "glass rounded-2xl overflow-hidden hover:border-primary/50 transition block",
                    isInactive && "opacity-70",
                  )}
                >
                  <PlantPhoto
                    src={p.photo}
                    fallbackSrc={photoFallbackByPlant.get(p.id) ?? null}
                    fallbackPending={
                      diaryPhotoPending ||
                      (photoFallbackPlantIds.has(p.id) &&
                        !photoFallbackByPlant.has(p.id) &&
                        fallbackSigningPending)
                    }
                    fallbackKnown={
                      unavailableProfilePhotoPlantIds.has(p.id) ||
                      !(typeof p.photo === "string" && p.photo.trim().startsWith("storage://"))
                    }
                    fallbackFailed={
                      diaryPhotoFailed ||
                      (photoFallbackPlantIds.has(p.id) &&
                        !photoFallbackByPlant.has(p.id) &&
                        fallbackBatchFailed)
                    }
                    onProfileUnavailable={noteUnavailableProfilePhoto}
                    alt={p.name}
                    className="aspect-[4/3]"
                    caption="No plant photo yet"
                    ctaLabel="Add photo"
                  />
                  <div className="p-3">
                    <div className="flex items-center justify-between mb-1 gap-1 pr-8">
                      <span className="font-medium text-sm truncate">{p.name}</span>
                      <StageBadge stage={p.stage} />
                    </div>
                    <p className="text-xs text-muted-foreground">{p.strain}</p>
                    {isInactive && (
                      <Badge
                        variant="outline"
                        data-testid="plant-card-archived-badge"
                        data-archived-kind={archivedLabel.kind}
                        className="mt-1.5 text-[10px] gap-1 border-amber-500/40 text-amber-300"
                      >
                        {archivedLabel.kind === "merged" ? (
                          <GitMerge className="h-3 w-3" />
                        ) : (
                          <Archive className="h-3 w-3" />
                        )}
                        {archivedLabel.kind === "merged" ? "Merged / Archived" : "Archived"}
                      </Badge>
                    )}
                    <div
                      className="flex items-center gap-2 mt-2 text-[11px] text-muted-foreground"
                      data-testid="plant-card-health-chip"
                      aria-label={formatPlantHealthAriaLabel(p.health)}
                      title="Plant health only — sensor status is shown separately."
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", dot)} aria-hidden="true" />
                      <span>{formatPlantHealthLabel(p.health)}</span>
                      {tent && <span>· {tent.name}</span>}
                    </div>
                    {showDailyCheckBadge && (
                      <div
                        className="mt-2 flex items-center justify-between gap-2"
                        data-testid="plant-card-daily-check-row"
                        data-plant-id={p.id}
                        data-checked-today={checkedToday ? "1" : "0"}
                      >
                        <Badge
                          variant="outline"
                          data-testid="plant-card-daily-check-badge"
                          data-state={checkedToday ? "checked" : "needs"}
                          className={cn(
                            "text-[10px] gap-1",
                            checkedToday
                              ? "border-emerald-500/40 text-emerald-300"
                              : "border-amber-500/40 text-amber-300",
                          )}
                        >
                          {checkedToday ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Circle className="h-3 w-3" aria-hidden="true" />
                          )}
                          {checkedToday ? "Checked today" : "Needs check"}
                        </Badge>
                        {checkedToday && methodLabel && (
                          <span
                            className="text-[10px] text-muted-foreground truncate"
                            data-testid="plant-card-daily-check-method"
                          >
                            {methodLabel}
                          </span>
                        )}
                      </div>
                    )}
                    {showDailyCheckBadge && !checkedToday && (
                      <div
                        className="mt-2 flex flex-wrap items-center gap-1.5 pr-28"
                        data-testid="plant-card-daily-check-actions"
                        data-plant-id={p.id}
                      >
                        <button
                          type="button"
                          data-testid="plant-card-daily-check-action-note"
                          data-method="note"
                          aria-label={`Add note for ${p.name}`}
                          data-href={buildDailyCheckEntryHref({
                            plantId: p.id,
                            source: "plants",
                            method: "note",
                          })}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            navigate(
                              buildDailyCheckEntryHref({
                                plantId: p.id,
                                source: "plants",
                                method: "note",
                              }),
                            );
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background/40 text-[10px] px-2 py-1 hover:bg-accent transition"
                        >
                          <Sparkles className="h-3 w-3" aria-hidden="true" /> Add note
                        </button>
                        <button
                          type="button"
                          data-testid="plant-card-daily-check-action-sensor"
                          data-method="sensor"
                          aria-label={`Add sensor snapshot for ${p.name}`}
                          data-href={buildDailyCheckEntryHref({
                            plantId: p.id,
                            source: "plants",
                            method: "sensor",
                          })}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            navigate(
                              buildDailyCheckEntryHref({
                                plantId: p.id,
                                source: "plants",
                                method: "sensor",
                              }),
                            );
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background/40 text-[10px] px-2 py-1 hover:bg-accent transition"
                        >
                          <Gauge className="h-3 w-3" aria-hidden="true" /> Add sensor snapshot
                        </button>
                      </div>
                    )}
                  </div>
                </Link>
                {/* Always-visible Manage menu — never hover-only. */}
                <div
                  className="absolute top-2 right-2 z-10"
                  onClick={(e) => e.stopPropagation()}
                  data-testid="plant-card-manage-slot"
                >
                  <PlantCardActionsMenu
                    plant={{
                      id: p.id,
                      name: p.name,
                      strain: p.strain ?? null,
                      stage: p.stage ?? "",
                      health: p.health,
                      startedAt: p.startedAt ?? null,
                      tentId: p.tentId ?? null,
                      growId: p.growId ?? null,
                      lastNote: p.lastNote ?? null,
                      isArchived: p.isArchived ?? false,
                      photo: p.photo ?? null,
                      plantType: p.plantType ?? null,
                    }}
                  />
                </div>
                {showDailyCheckBadge && !checkedToday && (
                  <Link
                    to={`/daily-check?plantId=${p.id}&from=plants`}
                    data-testid="plant-card-daily-check-cta"
                    data-plant-id={p.id}
                    aria-label={`Start today's check for ${p.name}`}
                    className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground text-[11px] px-2.5 py-1 hover:bg-primary/90 transition"
                  >
                    Start check <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
