import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import DashboardRedesignSurface, {
  type DashboardRedesignSaveRequest,
} from "@/components/DashboardRedesignSurface";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import { useQuickLogV2Save } from "@/hooks/useQuickLogV2Save";
import { useGrowPlants, useGrowTents } from "@/hooks/useGrowData";
import { useTentPlantRosterActivity } from "@/hooks/useTentPlantRosterActivity";
import { buildPlantRecentActivity } from "@/lib/plantRecentActivityRules";
import { useGrows } from "@/store/grows";
import { buildQuickLogV2SavePayload } from "@/lib/quickLogV2SavePayload";
import { dispatchQuickLogV2EntryCreated } from "@/lib/quickLogV2EntryCreatedEvent";
import { applyQuickLogV2Refresh } from "@/lib/quickLogV2RefreshRules";
import {
  buildQuickLogV2FeedOpenIntent,
  QUICK_LOG_V2_FEED_OPEN_EVENT,
} from "@/lib/quickLogV2FeedOpenIntent";
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";
import { QUICK_LOG_V2_ENTRY_CREATED_EVENT } from "@/lib/quickLogV2EntryCreatedEvent";
import { buildFieldNotebookTentAgeLabels } from "@/lib/fieldNotebookTentAgeRules";
import {
  dashboardAlertContext,
  dashboardRecentDetail,
  newDashboardIdempotencyKey,
  selectDashboardTent,
  type DashboardPlantChoice,
  type DashboardTentChoice,
} from "@/lib/dashboardRedesignRules";
import type { GrowTargets } from "@/lib/environmentTargetComparison";
import type { ReadingSlot } from "@/lib/fieldNotebookViewModel";
import type { Plant, Tent } from "@/mock";
import type { RecentItem } from "@/lib/growStatus";
import * as dashboardScopedData from "@/hooks/useDashboardScopedData";
import type { PendingAction, PendingState } from "@/hooks/useDashboardScopedData";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import type { AlertRow } from "@/lib/alerts";
import { actionsPath, alertsPath, sensorsPath, timelinePath, withGrowId } from "@/lib/routes";

export interface DashboardRedesignMountProps {
  growId: string | null;
  growName: string | null;
  tents: Tent[];
  plants: Plant[];
  readingsByTent: Record<string, ReadingSlot[]>;
  recentItems: RecentItem[];
  pendingItems: PendingAction[];
  alerts: AlertRow[];
  reloadRecent?: () => Promise<void>;
  /** The open-alert read finished for its scope. */
  alertsKnown?: boolean;
  /** Grow the alert read was scoped to. Null means every grow. */
  alertsGrowId?: string | null;
  /** The pending-suggestion read for `pendingGrowId` finished. */
  pendingKnown?: boolean;
  pendingGrowId?: string | null;
  onChangeGrow?: (growId: string) => void;
  onEditTargets?: () => void;
  /** Grow of the tent on screen, so the page can load that grow's targets. */
  onShownTentGrowChange?: (growId: string | null) => void;
  /** The grower's own targets and the grow they belong to. Null until loaded. */
  targets?: { growId: string; targets: GrowTargets | null } | null;
  /** Stage each tent's readings are judged against, as the alerts resolve it. */
  stageByTentId?: Readonly<Record<string, string | null>>;
}

const SELECTED_TENT_KEY = "dashboard-redesign-selected-tent";

function readSelectedTentId(): string | null {
  try {
    return sessionStorage.getItem(SELECTED_TENT_KEY);
  } catch {
    return null;
  }
}

function eventTypeForActivity(activityId: string): "watering" | "feeding" | "observation" {
  if (activityId === "watering") return "watering";
  if (activityId === "feeding") return "feeding";
  return "observation";
}

function saveFingerprint(request: DashboardRedesignSaveRequest): string {
  return [
    request.action,
    request.tentId,
    request.plantId ?? "",
    request.note,
    request.volumeMl,
  ].join("\u0001");
}

function tentChoice(tent: Tent, growNameById: Map<string, string>): DashboardTentChoice {
  return {
    id: tent.id,
    name: tent.name,
    growId: tent.growId ?? null,
    growName: tent.growId ? (growNameById.get(tent.growId) ?? null) : null,
    stage: tent.stage,
  };
}

export default function DashboardRedesignMount({
  growId,
  growName,
  tents,
  plants,
  readingsByTent,
  recentItems,
  pendingItems,
  alerts,
  reloadRecent,
  alertsKnown = true,
  alertsGrowId = null,
  pendingKnown = true,
  pendingGrowId = growId,
  onChangeGrow,
  onEditTargets,
  onShownTentGrowChange,
  targets = null,
  stageByTentId = {},
}: DashboardRedesignMountProps) {
  const queryClient = useQueryClient();
  const { save } = useQuickLogV2Save();
  const growsState = useGrows();
  const allTentsQuery = useGrowTents();
  const allPlantsQuery = useGrowPlants();
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [loadedRecent, setLoadedRecent] = useState<RecentItem[] | null>(null);
  const [loadedPending, setLoadedPending] = useState<{
    growId: string;
    state: PendingState;
  } | null>(null);
  const temperatureUnit = useTemperatureUnitPreference();
  const [activeGrowId, setActiveGrowId] = useState<string | null>(growId);
  const [preferredTentId, setPreferredTentId] = useState<string | null>(readSelectedTentId);
  const pendingSaveRef = useRef<{ fingerprint: string; key: string } | null>(null);
  const recentKey = recentItems.map((item) => item.id).join("\n");

  async function refreshLoadedRecent(nextGrowId: string | null) {
    if (!nextGrowId) {
      setLoadedRecent(null);
      return;
    }
    try {
      // Locked dashboard tests mock this module without readDashboardRecent.
      // A missing export must fall back to the recent items the page already passed.
      // A static namespace import stays on the test mock; a dynamic import can
      // resolve to the real reader and wait on the network.
      const reader = dashboardScopedData.readDashboardRecent;
      if (typeof reader !== "function") {
        setLoadedRecent(null);
        return;
      }
      const state = await reader(nextGrowId);
      if (state.status === "ok") setLoadedRecent(state.items);
    } catch {
      setLoadedRecent(null);
    }
  }

  useEffect(() => {
    setActiveGrowId(growId);
  }, [growId]);

  useEffect(() => {
    void refreshLoadedRecent(activeGrowId);
  }, [activeGrowId]);

  useEffect(() => {
    if (activeGrowId === growId) setLoadedRecent(null);
  }, [recentKey, activeGrowId, growId]);

  // The page reads suggestions for its URL scope. When the tent on screen is in
  // another grow, read that grow's suggestions so Needs attention matches it.
  useEffect(() => {
    if (!activeGrowId || activeGrowId === pendingGrowId) {
      setLoadedPending(null);
      return;
    }
    let reader: typeof dashboardScopedData.readDashboardPending | undefined;
    try {
      // Same fallback as readDashboardRecent: a test mock may omit the export.
      reader = dashboardScopedData.readDashboardPending;
    } catch {
      reader = undefined;
    }
    if (typeof reader !== "function") {
      setLoadedPending({ growId: activeGrowId, state: { status: "unavailable" } });
      return;
    }
    let cancelled = false;
    setLoadedPending({ growId: activeGrowId, state: { status: "loading" } });
    reader(activeGrowId).then(
      (state) => {
        if (!cancelled) setLoadedPending({ growId: activeGrowId, state });
      },
      () => {
        if (!cancelled) {
          setLoadedPending({ growId: activeGrowId, state: { status: "unavailable" } });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [activeGrowId, pendingGrowId]);

  useEffect(() => {
    function onEntryCreated() {
      if (activeGrowId) void refreshLoadedRecent(activeGrowId);
    }
    window.addEventListener(QUICK_LOG_V2_ENTRY_CREATED_EVENT, onEntryCreated);
    return () => window.removeEventListener(QUICK_LOG_V2_ENTRY_CREATED_EVENT, onEntryCreated);
  }, [activeGrowId]);
  const grows = useMemo(
    () => (Array.isArray(growsState?.grows) ? growsState.grows : []),
    [growsState?.grows],
  );
  const growNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const grow of grows) {
      if (grow?.id && grow?.name) map.set(grow.id, grow.name);
    }
    return map;
  }, [grows]);

  const pageTents = tents.map((tent) => tentChoice(tent, growNameById));
  const shownTentGrowId = selectDashboardTent(pageTents, preferredTentId)?.growId ?? null;
  useEffect(() => {
    onShownTentGrowChange?.(shownTentGrowId);
  }, [onShownTentGrowChange, shownTentGrowId]);
  const changeSource =
    Array.isArray(allTentsQuery.data) && allTentsQuery.data.length > 0 ? allTentsQuery.data : tents;
  const changeTents = changeSource.map((tent) => tentChoice(tent, growNameById));
  const plantSource =
    Array.isArray(allPlantsQuery.data) && allPlantsQuery.data.length > 0
      ? allPlantsQuery.data
      : plants;
  const activityTentIds = new Set(
    (activeGrowId
      ? changeSource.filter((tent) => !tent.growId || tent.growId === activeGrowId)
      : tents
    ).map((tent) => tent.id),
  );
  const activityPlants = plantSource.filter((plant) => activityTentIds.has(plant.tentId));
  const plantActivity = useTentPlantRosterActivity(activityPlants);
  const plantChoices: DashboardPlantChoice[] = plantSource.map((plant) => {
    const readState = plantActivity.readStateByPlantId[plant.id];
    const lastLogKnown = readState === "ready";
    const latest = lastLogKnown
      ? buildPlantRecentActivity(plantActivity.rows, { plantId: plant.id, limit: 10 })[0]
      : undefined;
    const latestText = (latest?.notePreview || latest?.displayLabel || "").trim();
    return {
      id: plant.id,
      name: plant.name,
      tentId: plant.tentId,
      lastNote: latestText,
      lastLogKnown,
      stage: plant.stage,
    };
  });

  const startedAt =
    activeGrowId && grows.length > 0
      ? (grows.find((grow) => grow.id === activeGrowId)?.started_at ?? null)
      : null;
  const weekLabel = buildFieldNotebookTentAgeLabels({
    startedAt,
    nowMs: Date.now(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }).weekLabel;

  async function onSave(request: DashboardRedesignSaveRequest): Promise<boolean> {
    if (!request.growId) {
      setConfirmation(DASHBOARD_REDESIGN_COPY.missingGrow);
      return false;
    }
    const fingerprint = saveFingerprint(request);
    const pending = pendingSaveRef.current;
    const idempotencyKey =
      pending && pending.fingerprint === fingerprint
        ? pending.key
        : newDashboardIdempotencyKey(Date.now(), Math.random().toString(36).slice(2, 10));
    pendingSaveRef.current = { fingerprint, key: idempotencyKey };
    const built = buildQuickLogV2SavePayload({
      resolved: {
        ok: true,
        targetType: request.plantId ? "plant" : "tent",
        targetId: request.plantId ?? request.tentId,
        tentId: request.tentId,
        plantId: request.plantId,
        growId: request.growId,
      },
      action: request.action,
      volumeMl: request.action === "water" ? request.volumeMl : "",
      note: request.note,
      temperatureC: "",
      humidityPct: "",
      vpdKpa: "",
      idempotencyKey,
    });
    if (!built.ok) {
      pendingSaveRef.current = null;
      setConfirmation(DASHBOARD_REDESIGN_COPY.saveFailed);
      return false;
    }
    const result = await save(built.payload, {
      telemetryIntent: request.action,
      verifyPersistedNote: request.action === "note",
    });
    if (!result.ok) {
      if (result.definitiveRejected) {
        pendingSaveRef.current = null;
        setConfirmation(DASHBOARD_REDESIGN_COPY.saveFailed);
      } else {
        setConfirmation(DASHBOARD_REDESIGN_COPY.saveUncertain);
      }
      return false;
    }
    pendingSaveRef.current = null;
    dispatchQuickLogV2EntryCreated({
      createdAt: new Date().toISOString(),
      growEventId: result.growEventId ?? null,
      source: request.action === "water" ? "quick_log_v2_water" : "quick_log_v2",
      activityId: request.action === "water" ? "watering" : "note",
    });
    applyQuickLogV2Refresh(queryClient, {
      targetType: request.plantId ? "plant" : "tent",
      targetId: request.plantId ?? request.tentId,
      tentId: request.tentId,
    });
    if (reloadRecent) await reloadRecent();
    await refreshLoadedRecent(request.growId);
    const destination = request.plantName ?? request.tentName;
    setConfirmation(
      request.action === "water"
        ? DASHBOARD_REDESIGN_COPY.savedWater(destination)
        : DASHBOARD_REDESIGN_COPY.savedNote(destination),
    );
    return true;
  }

  const pendingFromLoad =
    loadedPending && loadedPending.growId === activeGrowId ? loadedPending : null;
  const shownPending = pendingFromLoad
    ? pendingFromLoad.state.status === "ok"
      ? pendingFromLoad.state.items
      : []
    : pendingItems;
  const shownPendingGrowId = pendingFromLoad ? pendingFromLoad.growId : (pendingGrowId ?? null);
  const shownPendingKnown = pendingFromLoad ? pendingFromLoad.state.status === "ok" : pendingKnown;

  if (pageTents.length === 0) return null;

  return (
    <DashboardRedesignSurface
      tents={pageTents}
      changeTents={changeTents}
      plants={plantChoices}
      readingsByTent={readingsByTent}
      verdictContext={
        targets
          ? {
              targetsGrowId: targets.growId,
              targets: targets.targets,
              stageByTentId,
              temperatureUnit,
            }
          : null
      }
      recent={(loadedRecent ?? recentItems).map((item) => ({
        id: item.id,
        title: item.title,
        detail: dashboardRecentDetail(item),
      }))}
      alerts={alerts.map((alert) => {
        const context = dashboardAlertContext(
          { firstSeenAt: alert.first_seen_at, reason: alert.reason },
          undefined,
          temperatureUnit,
        );
        return {
          id: alert.id,
          title: alert.title,
          tentId: alert.tent_id,
          growId: alert.grow_id ?? null,
          firstSeen: context.firstSeen,
          range: context.range,
        };
      })}
      pending={shownPending.map((item) => ({
        id: item.id,
        suggestedChange: item.suggested_change,
        tentId: item.tent_id,
        growId: shownPendingGrowId,
      }))}
      weekLabel={weekLabel}
      growName={
        (activeGrowId ? grows.find((grow) => grow.id === activeGrowId)?.name : null) ?? growName
      }
      timelineHref={timelinePath(activeGrowId ?? undefined)}
      sensorsHref={sensorsPath(activeGrowId ?? undefined)}
      manualHref={withGrowId("/sensors#manual-reading", activeGrowId ?? undefined)}
      csvHref={withGrowId("/sensors#csv-import", activeGrowId ?? undefined)}
      alertsHref={alertsPath()}
      actionsHref={actionsPath()}
      doctorHref="/doctor"
      dailyCheckHref={withGrowId("/daily-check", activeGrowId ?? undefined)}
      growId={activeGrowId}
      attentionReads={{
        alertsKnown,
        alertsGrowId,
        pendingKnown: shownPendingKnown,
        pendingGrowId: shownPendingGrowId,
      }}
      preferredTentId={preferredTentId}
      confirmation={confirmation}
      onDismissConfirmation={() => setConfirmation(null)}
      onEditTargets={onEditTargets}
      onSelectTent={(tent) => {
        setActiveGrowId(tent.growId);
        setPreferredTentId(tent.id);
        try {
          sessionStorage.setItem(SELECTED_TENT_KEY, tent.id);
        } catch {
          // Selection still applies for this render when storage is unavailable.
        }
        if (tent.growId && tent.growId !== growId) onChangeGrow?.(tent.growId);
      }}
      onSave={onSave}
      onOpenFeed={(target) => {
        const intent = buildQuickLogV2FeedOpenIntent({
          plantId: target.plantId,
          tentId: target.tentId,
        });
        if (!intent) return;
        window.dispatchEvent(new CustomEvent(QUICK_LOG_V2_FEED_OPEN_EVENT, { detail: intent }));
      }}
      onOpenExistingLog={(target) => {
        window.dispatchEvent(
          new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
            detail: {
              plantId: target.plantId,
              tentId: target.tentId,
              growId: target.growId,
              activityId: target.activityId,
              eventType: eventTypeForActivity(target.activityId),
            },
          }),
        );
      }}
    />
  );
}
