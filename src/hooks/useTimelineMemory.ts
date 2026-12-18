/**
 * useTimelineMemory — read-only fetch of diary rows for a plant or tent
 * scope, projected into classified `TimelineMemoryItem`s (diary + manual
 * sensor snapshot cards).
 *
 * Safety contract:
 *  - SELECT only. No insert / update / upsert / delete / rpc.
 *  - No functions.invoke. No service_role.
 *  - No writes to action_queue, alerts, ai_doctor_sessions, sensor_readings.
 *  - Never trusts client-provided user_id; RLS enforces ownership.
 *  - Manual snapshot classification uses the shared pure helpers; no
 *    metric/validation tables are duplicated here.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";
import {
  diaryRowToManualSnapshotRecord,
  type ManualSnapshotDiaryRow,
} from "@/lib/manualSnapshotDiaryAdapter";
import {
  buildManualSnapshotTimelineCard,
  type ManualSnapshotTimelineCard,
} from "@/lib/manualSensorSnapshotViewModel";
import type {
  TimelineAiDoctorEvidenceItem,
  TimelineDiaryItem,
  TimelineManualSnapshotItem,
  TimelineMemoryItem,
} from "@/lib/timelineFilterRules";
import { deriveSensorEvidenceMode } from "@/lib/aiDoctorSessionPersistence";
import { isQuickLogCompanionDiaryRow } from "@/lib/quick-log/quickLogDiaryCompanionRules";
import { quickLogCompanionPhotoEvidence } from "@/lib/aiDoctorReadinessEffectiveSensorRules";
import { buildEarlyStageTimelineViewModel } from "@/lib/earlyStageTimelineViewModel";
import {
  attachQuickLogCompanionSnapshots,
  buildTimelineMemoryDisplayItems,
  selectQuickLogCompanionLinkedGrowEventIds,
  type QuickLogCompanionSnapshotDiaryRow,
} from "@/lib/quickLogCompanionSnapshotReadModel";
import {
  partitionQuickLogRows,
  type RawGrowEventRow,
} from "@/lib/quickLogGroupedTimelineRowAdapter";
import {
  groupQuickLogTimelineEntries,
  type QuickLogTimelineEntry,
} from "@/lib/quickLogTimelineGroupingViewModel";
import {
  buildQuickLogGroupedTimelineQueryOptions,
  QUICK_LOG_GROUPED_TIMELINE_DEFAULT_LIMIT,
  type QuickLogGroupedTimelineScope,
} from "@/hooks/useQuickLogGroupedTimeline";
import { resolveTimelineDiaryEntryStage } from "@/lib/growDiaryTimelineRules";
import {
  contextEvidenceReadStatus,
  type ContextEvidenceReadStatus,
} from "@/lib/aiDoctorContextReadStateRules";
import { TentMemoryQuery } from "@/lib/tentMemoryQueryRules";

export const TIMELINE_MEMORY_DEFAULT_LIMIT = 100;

export type TimelineMemoryScope =
  { kind: "plant"; plantId: string; tentId?: string | null } | { kind: "tent"; tentId: string };

function readEventType(details: unknown): string | null {
  if (!details || typeof details !== "object") return null;
  const v = (details as { event_type?: unknown }).event_type;
  return typeof v === "string" ? v : null;
}

function readStage(stage: unknown, details: unknown): string | null {
  const canonicalStage = resolveTimelineDiaryEntryStage({ stage });
  if (canonicalStage) return canonicalStage;
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const detailsRecord = details as Record<string, unknown>;
  return resolveTimelineDiaryEntryStage({ stage: detailsRecord.stage, details });
}

function readSensorSnapshot(details: unknown): unknown {
  if (!details || typeof details !== "object") return undefined;
  const d = details as Record<string, unknown>;
  // Prefer explicit `sensor` payload from Quick Log enrichments. The
  // dedicated `manual_sensor_snapshot` payload is already routed to its
  // own item kind upstream, so we never double-render it here.
  if (d.sensor && typeof d.sensor === "object") return d.sensor;
  return undefined;
}

function readPhotosArray(details: unknown): unknown {
  if (!details || typeof details !== "object") return undefined;
  const d = details as Record<string, unknown>;
  if (Array.isArray(d.photos)) return d.photos;
  return undefined;
}

function withOwningPlant(item: TimelineDiaryItem, plantId: string | null): TimelineDiaryItem {
  return Object.assign(item, { plantId });
}

function diaryRowToDiaryItem(row: RawRow): TimelineDiaryItem {
  return withOwningPlant(
    {
      kind: "diary",
      key: row.id,
      occurredAt: row.entry_at,
      eventType: readEventType(row.details),
      hasPhoto: !!row.photo_url,
      note: row.note,
      sensorSnapshot: readSensorSnapshot(row.details),
      photoUrl: row.photo_url ?? null,
      photos: readPhotosArray(row.details),
      stage: readStage(row.stage, row.details),
      earlyStage: buildEarlyStageTimelineViewModel(row.details),
    },
    typeof row.plant_id === "string" && row.plant_id.length > 0 ? row.plant_id : null,
  );
}

function groupedParentToDiaryItem(entry: QuickLogTimelineEntry): TimelineDiaryItem | null {
  if (entry.kind !== "grouped" && entry.kind !== "action") return null;
  const action = entry.action;
  if (typeof action.id !== "string" || action.id.length === 0) return null;
  if (typeof action.occurredAt !== "string" || action.occurredAt.length === 0) return null;
  if (action.kind !== "water" && action.kind !== "note") return null;
  return {
    kind: "diary",
    key: `quicklog-parent-${action.id}`,
    occurredAt: action.occurredAt,
    eventType: action.kind === "water" ? "watering" : "observation",
    hasPhoto: false,
    note: action.noteText ?? null,
  };
}

function mergeTimelineMemoryItems(values: readonly TimelineMemoryItem[]): TimelineMemoryItem[] {
  const byKey = new Map<string, TimelineMemoryItem>();
  for (const item of values) {
    if (!byKey.has(item.key)) byKey.set(item.key, item);
  }
  return [...byKey.values()].sort((a, b) => {
    if (a.occurredAt > b.occurredAt) return -1;
    if (a.occurredAt < b.occurredAt) return 1;
    if (a.kind !== b.kind) return a.kind < b.kind ? -1 : 1;
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  });
}

function rowToManualSnapshotItem(row: ManualSnapshotDiaryRow): TimelineManualSnapshotItem | null {
  const rec = diaryRowToManualSnapshotRecord(row);
  if (!rec) return null;
  const card: ManualSnapshotTimelineCard = buildManualSnapshotTimelineCard(rec);
  return {
    kind: "manual_sensor_snapshot",
    key: card.id,
    occurredAt: card.capturedAt,
    card,
  };
}

interface RawRow extends ManualSnapshotDiaryRow {
  photo_url: string | null;
  stage?: unknown;
}

async function fetchRows(scope: TimelineMemoryScope, limit: number): Promise<RawRow[]> {
  // Page-critical (feeds every AI Doctor context surface): falls back to an
  // unfiltered read pre-migration instead of failing.
  const { data, error } = await selectWithRetractionCompat((withRetractionFilter) => {
    let q = supabase
      .from("diary_entries")
      .select("id, plant_id, tent_id, entry_at, note, photo_url, stage, details");
    if (withRetractionFilter) q = q.is("retracted_at", null);
    if (scope.kind === "plant") {
      q = q.eq("plant_id", scope.plantId);
    } else {
      // Tent page only. Companion mirrors are a second capped read. Leaving
      // them in this page lets a hidden mirror evict a visible card.
      q = q.eq("tent_id", scope.tentId).is("details->>linked_grow_event_id" as never, null);
    }
    return q.order("entry_at", { ascending: false }).limit(limit);
  });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error("Timeline context is unavailable.");
  return data as RawRow[];
}

async function fetchQuickLogCompanionRows(
  scope: TimelineMemoryScope,
  limit: number,
): Promise<{ rows: QuickLogCompanionSnapshotDiaryRow[]; unavailable: boolean }> {
  try {
    const { data, error } = await selectWithRetractionCompat((withRetractionFilter) => {
      let q = supabase
        .from("diary_entries")
        .select("id, plant_id, tent_id, entry_at, note, photo_url, details")
        .not("details->>linked_grow_event_id" as never, "is", null);
      if (withRetractionFilter) q = q.is("retracted_at", null);
      if (scope.kind === "plant") {
        q =
          scope.tentId && scope.tentId.length > 0
            ? q.or(`plant_id.eq.${scope.plantId},and(plant_id.is.null,tent_id.eq.${scope.tentId})`)
            : q.eq("plant_id", scope.plantId);
      } else {
        q = q.eq("tent_id", scope.tentId);
      }
      return q.order("entry_at", { ascending: false }).limit(limit);
    });
    if (error || !Array.isArray(data)) return { rows: [], unavailable: true };
    return {
      rows: data as unknown as QuickLogCompanionSnapshotDiaryRow[],
      unavailable: false,
    };
  } catch {
    return { rows: [], unavailable: true };
  }
}

async function fetchQuickLogParentRows(
  scope: TimelineMemoryScope,
  linkedGrowEventIds: ReadonlyArray<string>,
): Promise<{ rows: RawGrowEventRow[]; unavailable: boolean }> {
  if (linkedGrowEventIds.length === 0) return { rows: [], unavailable: false };
  try {
    let q = supabase
      .from("grow_events")
      .select("id, plant_id, tent_id, occurred_at, event_type, source, note, is_deleted")
      .eq("source", "manual")
      .eq("is_deleted", false)
      .in("event_type", ["watering", "observation"])
      .in("id", [...linkedGrowEventIds]);
    if (scope.kind === "plant") {
      q =
        scope.tentId && scope.tentId.length > 0
          ? q.or(`plant_id.eq.${scope.plantId},and(plant_id.is.null,tent_id.eq.${scope.tentId})`)
          : q.eq("plant_id", scope.plantId);
    } else {
      q = q.eq("tent_id", scope.tentId);
    }
    const { data, error } = await q
      .order("occurred_at", { ascending: false })
      .limit(linkedGrowEventIds.length);
    if (error || !Array.isArray(data)) return { rows: [], unavailable: true };
    return {
      rows: data as unknown as RawGrowEventRow[],
      unavailable: false,
    };
  } catch {
    return { rows: [], unavailable: true };
  }
}

interface AiDoctorAuditRow {
  id: string;
  created_at: string;
  sensor_snapshot_status: "usable" | "stale" | "invalid" | "needs_review" | "no_data" | null;
  sensor_snapshot_reason_code: string | null;
  counts_as_healthy_evidence: boolean | null;
  sensor_evidence_mode: "healthy" | "cautionary" | "unsafe" | "missing" | null;
  sensor_evidence_evaluated_at: string | null;
}

async function fetchAiDoctorAuditRows(
  scope: TimelineMemoryScope,
  limit: number,
): Promise<{ rows: AiDoctorAuditRow[]; unavailable: boolean }> {
  try {
    let q = supabase
      .from("ai_doctor_sessions" as never)
      .select(
        "id,created_at,sensor_snapshot_status,sensor_snapshot_reason_code,counts_as_healthy_evidence,sensor_evidence_mode,sensor_evidence_evaluated_at",
      );
    q = scope.kind === "plant" ? q.eq("plant_id", scope.plantId) : q.eq("tent_id", scope.tentId);
    q = q.not("sensor_snapshot_status", "is", null);
    const { data, error } = await q.order("created_at", { ascending: false }).limit(limit);
    if (error || !Array.isArray(data)) return { rows: [], unavailable: true };
    return { rows: data as unknown as AiDoctorAuditRow[], unavailable: false };
  } catch {
    return { rows: [], unavailable: true };
  }
}

function auditRowToTimelineItem(row: AiDoctorAuditRow): TimelineAiDoctorEvidenceItem | null {
  const status = row.sensor_snapshot_status;
  if (!status) return null;
  const mode = row.sensor_evidence_mode ?? deriveSensorEvidenceMode(status);
  return {
    kind: "ai_doctor_sensor_evidence_audit",
    key: row.id,
    occurredAt: row.sensor_evidence_evaluated_at ?? row.created_at,
    status,
    reasonCode: row.sensor_snapshot_reason_code,
    countsAsHealthyEvidence: row.counts_as_healthy_evidence === true,
    mode,
  };
}

export interface UseTimelineMemoryResult {
  /** Complete evidence/readiness input, including exact-linked companions. */
  items: TimelineMemoryItem[];
  /**
   * Visible Timeline Memory rows. Exact-linked companions are removed only
   * while QuickLogGroupedTimelineSection owns their canonical visible card.
   * Optional only so older test doubles remain source-compatible.
   */
  displayItems?: TimelineMemoryItem[];
  /**
   * Rows the chips count. On a tent this adds the grouped Quick Log card.
   * That card is rendered by the grouped section, which uses the same chip.
   */
  filterItems?: TimelineMemoryItem[];
  /** Exact-linked manual companions, exposed for ownership-aware presenters. */
  companionItems?: TimelineManualSnapshotItem[];
  /** A linked row existed, but its companion/parent verification read failed. */
  companionEvidenceUnavailable?: boolean;
  auditEvidenceUnavailable?: boolean;
  /** Optional for existing consumers/test doubles; real reads always supply it. */
  readStatus?: ContextEvidenceReadStatus;
  hasData?: boolean;
  isFetching?: boolean;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
}

export function useTimelineMemory(
  scope: TimelineMemoryScope | null,
  limit: number = TIMELINE_MEMORY_DEFAULT_LIMIT,
): UseTimelineMemoryResult {
  const groupedScope: QuickLogGroupedTimelineScope | null =
    scope?.kind === "plant"
      ? { kind: "plant", plantId: scope.plantId, tentId: scope.tentId ?? null }
      : scope?.kind === "tent"
        ? { kind: "tent", tentId: scope.tentId }
        : null;
  // Observe the canonical grouped-timeline cache without starting another
  // request. When the sibling grouped section owns a companion card, hide the
  // duplicate here. When that reader fails or is absent, keep the manual card
  // visible so valid evidence never disappears between independent reads.
  const groupedTimeline = useQuery<QuickLogTimelineEntry[]>({
    ...buildQuickLogGroupedTimelineQueryOptions(
      groupedScope,
      QUICK_LOG_GROUPED_TIMELINE_DEFAULT_LIMIT,
    ),
    enabled: false,
  });
  const query = useQuery({
    queryKey:
      scope?.kind === "tent"
        ? TentMemoryQuery.memoryListQueryKey(scope.tentId, limit)
        : [
            "timeline_memory",
            scope?.kind ?? "none",
            scope?.kind === "plant" ? scope.plantId : null,
            scope?.kind === "plant" ? (scope.tentId ?? null) : null,
            null,
            limit,
          ],
    enabled: scope !== null,
    queryFn: async (): Promise<{
      items: TimelineMemoryItem[];
      displayItems: TimelineMemoryItem[];
      companionItems: TimelineManualSnapshotItem[];
      companionEvidenceUnavailable: boolean;
      auditEvidenceUnavailable: boolean;
    }> => {
      if (!scope) {
        return {
          items: [],
          displayItems: [],
          companionItems: [],
          companionEvidenceUnavailable: false,
          auditEvidenceUnavailable: false,
        };
      }
      const [rows, auditResult, companionResult] = await Promise.all([
        fetchRows(scope, limit),
        fetchAiDoctorAuditRows(scope, limit),
        fetchQuickLogCompanionRows(scope, limit),
      ]);
      const linkedGrowEventIds = [
        ...new Set([
          ...selectQuickLogCompanionLinkedGrowEventIds(companionResult.rows),
          ...quickLogCompanionPhotoEvidence(companionResult.rows)
            .map((photo) => photo.linkedGrowEventId)
            .filter((id): id is string => typeof id === "string" && id.length > 0),
        ]),
      ];
      const parentResult = companionResult.unavailable
        ? { rows: [] as RawGrowEventRow[], unavailable: false }
        : await fetchQuickLogParentRows(scope, linkedGrowEventIds);
      const displayItems: TimelineMemoryItem[] = [];
      for (const row of rows) {
        // The grouped section owns the Quick Log card, including its photo,
        // volume, snapshot, and edit controls. Memory does not render the mirror.
        if (isQuickLogCompanionDiaryRow(row)) continue;
        const photo = TentMemoryQuery.scopePhotoUrl(row, scope.kind);
        const displayRow = photo === row.photo_url ? row : { ...row, photo_url: photo };
        const snap = rowToManualSnapshotItem(displayRow);
        if (snap) {
          displayItems.push(snap);
        } else {
          displayItems.push(diaryRowToDiaryItem(displayRow));
        }
      }

      for (const row of auditResult.rows) {
        const item = auditRowToTimelineItem(row);
        if (item) displayItems.push(item);
      }

      const { actions } = partitionQuickLogRows(parentResult.rows);
      const quickLogScope =
        scope.kind === "plant"
          ? ({ kind: "plant", plantId: scope.plantId, tentId: scope.tentId ?? null } as const)
          : ({ kind: "tent", tentId: scope.tentId } as const);
      const actionEntries = groupQuickLogTimelineEntries({
        actions,
        environmentRows: [],
        scope: quickLogScope,
      });
      const { companionItems, verifiedLinkedGrowEventIds } = attachQuickLogCompanionSnapshots(
        actionEntries,
        companionResult.rows,
        quickLogScope,
        actions,
      );
      const verifiedParentIds = new Set(verifiedLinkedGrowEventIds);
      const companionEvidenceUnavailable =
        companionResult.unavailable ||
        parentResult.unavailable ||
        linkedGrowEventIds.some((id) => !verifiedParentIds.has(id));

      const sortItems = (values: TimelineMemoryItem[]): TimelineMemoryItem[] =>
        values.sort((a, b) => {
          if (a.occurredAt > b.occurredAt) return -1;
          if (a.occurredAt < b.occurredAt) return 1;
          if (a.kind !== b.kind) return a.kind < b.kind ? -1 : 1;
          return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
        });

      const parentActionIds = new Set(
        actionEntries
          .map((entry) => (entry.kind === "environment" ? null : entry.action.id))
          .filter((id): id is string => typeof id === "string" && id.length > 0),
      );
      const photoByParent = new Map<string, string | null>();
      for (const photo of quickLogCompanionPhotoEvidence(companionResult.rows)) {
        const parentId = photo.linkedGrowEventId;
        if (!parentId || !parentActionIds.has(parentId)) continue;
        if (!photoByParent.has(parentId)) photoByParent.set(parentId, photo.plantId);
      }
      const groupedParentItems: TimelineDiaryItem[] = [];
      for (const entry of actionEntries) {
        const parentItem = groupedParentToDiaryItem(entry);
        if (!parentItem) continue;
        const actionId = entry.kind === "environment" ? null : entry.action.id;
        const owner = actionId ? photoByParent.get(actionId) : undefined;
        groupedParentItems.push(
          withOwningPlant(
            owner === undefined ? parentItem : { ...parentItem, hasPhoto: true },
            owner === undefined ? null : owner,
          ),
        );
      }

      sortItems(displayItems);
      return {
        items: sortItems([...displayItems, ...companionItems, ...groupedParentItems]),
        displayItems,
        companionItems,
        companionEvidenceUnavailable,
        auditEvidenceUnavailable: auditResult.unavailable,
      };
    },
  });
  const baseDisplayItems = query.data?.displayItems ?? [];
  const companionItems = query.data?.companionItems ?? [];
  const groupedParentItems: TimelineDiaryItem[] = [];
  if (groupedTimeline.status === "success" && Array.isArray(groupedTimeline.data)) {
    for (const entry of groupedTimeline.data) {
      const parentItem = groupedParentToDiaryItem(entry);
      if (parentItem) groupedParentItems.push(parentItem);
    }
  }
  const displayItems = buildTimelineMemoryDisplayItems(
    baseDisplayItems,
    companionItems,
    groupedTimeline.data ?? [],
  );
  return {
    items: mergeTimelineMemoryItems([...(query.data?.items ?? []), ...groupedParentItems]),
    displayItems,
    filterItems:
      scope?.kind === "tent"
        ? [...displayItems, ...TentMemoryQuery.chipItems(groupedTimeline.data ?? [])]
        : undefined,
    companionItems,
    companionEvidenceUnavailable: query.data?.companionEvidenceUnavailable ?? false,
    auditEvidenceUnavailable: query.data?.auditEvidenceUnavailable ?? false,
    readStatus: contextEvidenceReadStatus(query.status, query.fetchStatus),
    hasData: query.data !== undefined,
    isFetching: query.isFetching,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: () => {
      void query.refetch();
    },
  };
}
