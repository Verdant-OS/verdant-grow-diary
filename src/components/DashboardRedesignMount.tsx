import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import DashboardRedesignSurface, {
  type DashboardRedesignSaveRequest,
} from "@/components/DashboardRedesignSurface";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import { useQuickLogV2Save } from "@/hooks/useQuickLogV2Save";
import { useGrowPlants, useGrowTents } from "@/hooks/useGrowData";
import { useGrows } from "@/store/grows";
import { buildQuickLogV2SavePayload } from "@/lib/quickLogV2SavePayload";
import { dispatchQuickLogV2EntryCreated } from "@/lib/quickLogV2EntryCreatedEvent";
import { applyQuickLogV2Refresh } from "@/lib/quickLogV2RefreshRules";
import {
  buildQuickLogV2FeedOpenIntent,
  QUICK_LOG_V2_FEED_OPEN_EVENT,
} from "@/lib/quickLogV2FeedOpenIntent";
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";
import { buildFieldNotebookTentAgeLabels } from "@/lib/fieldNotebookTentAgeRules";
import {
  newDashboardIdempotencyKey,
  type DashboardPlantChoice,
  type DashboardTentChoice,
} from "@/lib/dashboardRedesignRules";
import type { ReadingSlot } from "@/lib/fieldNotebookViewModel";
import type { Plant, Tent } from "@/mock";
import type { RecentItem } from "@/lib/growStatus";
import type { PendingAction } from "@/hooks/useDashboardScopedData";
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
}: DashboardRedesignMountProps) {
  const queryClient = useQueryClient();
  const { save } = useQuickLogV2Save();
  const growsState = useGrows();
  const allTentsQuery = useGrowTents();
  const allPlantsQuery = useGrowPlants();
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [loadedRecent, setLoadedRecent] = useState<RecentItem[] | null>(null);
  const [activeGrowId, setActiveGrowId] = useState<string | null>(growId);

  async function refreshLoadedRecent(nextGrowId: string | null) {
    if (!nextGrowId) {
      setLoadedRecent(null);
      return;
    }
    try {
      // Locked dashboard tests mock this module without readDashboardRecent.
      // A missing export must fall back to the recent items the page already passed.
      const scoped = await import("@/hooks/useDashboardScopedData");
      if (typeof scoped.readDashboardRecent !== "function") {
        setLoadedRecent(null);
        return;
      }
      const state = await scoped.readDashboardRecent(nextGrowId);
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
  const changeSource =
    Array.isArray(allTentsQuery.data) && allTentsQuery.data.length > 0 ? allTentsQuery.data : tents;
  const changeTents = changeSource.map((tent) => tentChoice(tent, growNameById));
  const plantSource =
    Array.isArray(allPlantsQuery.data) && allPlantsQuery.data.length > 0
      ? allPlantsQuery.data
      : plants;
  const plantChoices: DashboardPlantChoice[] = plantSource.map((plant) => ({
    id: plant.id,
    name: plant.name,
    tentId: plant.tentId,
    lastNote: plant.lastNote ?? "",
    stage: plant.stage,
  }));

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
      idempotencyKey: newDashboardIdempotencyKey(
        Date.now(),
        Math.random().toString(36).slice(2, 10),
      ),
    });
    if (!built.ok) {
      setConfirmation(DASHBOARD_REDESIGN_COPY.saveFailed);
      return false;
    }
    const result = await save(built.payload, {
      verifyPersistedNote: request.action === "note",
    });
    if (!result.ok) {
      setConfirmation(DASHBOARD_REDESIGN_COPY.saveFailed);
      return false;
    }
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

  if (pageTents.length === 0) return null;

  return (
    <DashboardRedesignSurface
      tents={pageTents}
      changeTents={changeTents}
      plants={plantChoices}
      readingsByTent={readingsByTent}
      recent={(loadedRecent ?? recentItems).map((item) => ({
        id: item.id,
        title: item.title,
        detail: item.detail,
      }))}
      alerts={alerts.map((alert) => ({
        id: alert.id,
        title: alert.title,
        tentId: alert.tent_id,
      }))}
      pending={pendingItems.map((item) => ({
        id: item.id,
        suggestedChange: item.suggested_change,
        tentId: item.tent_id,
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
      confirmation={confirmation}
      onSelectTent={(tent) => {
        setActiveGrowId(tent.growId);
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
              eventType: "observation",
            },
          }),
        );
      }}
    />
  );
}
