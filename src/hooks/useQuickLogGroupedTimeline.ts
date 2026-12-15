/**
 * useQuickLogGroupedTimeline — read-only fetch of QuickLog v2 manual events
 * for a plant or tent scope, grouped via the pure
 * `groupQuickLogTimelineEntries` view-model.
 *
 * Safety contract:
 *  - SELECT only. No insert/update/upsert/delete/rpc.
 *  - No functions.invoke. No service_role. No client-trusted user_id.
 *  - RLS enforces ownership on grow_events / watering_events /
 *    environment_events.
 *  - No alerts / action_queue / ai_doctor_sessions writes.
 *  - No device control. No live/synced/connected/imported labels.
 *  - Grouping/pairing logic stays in the pure view-model.
 */
import { useQuery } from "@tanstack/react-query";
import { TentMemoryQuery } from "@/lib/tentMemoryQueryRules";
import { supabase } from "@/integrations/supabase/client";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";
import {
  groupQuickLogTimelineEntries,
  type QuickLogTimelineEntry,
} from "@/lib/quickLogTimelineGroupingViewModel";
import type { QuickLogV2SnapshotScope } from "@/lib/quickLogV2ManualSnapshotAdapter";
import {
  partitionQuickLogRows,
  type RawGrowEventRow,
} from "@/lib/quickLogGroupedTimelineRowAdapter";
import {
  attachAiDoctorPhase1EvidenceToActionEvents,
  buildAiDoctorPhase1EvidenceIndex,
  type RawDiaryEntryRow,
} from "@/lib/quickLogTimelineDiaryDetailsMerge";
import { AI_DOCTOR_PHASE1_TIMELINE_KIND } from "@/lib/aiDoctorPhase1TimelineDraft";
import {
  attachPhenoEvidenceReceiptsToActionEvents,
  buildPhenoEvidenceReceiptIndex,
} from "@/lib/phenoEvidenceTimelineMerge";
import {
  PHENO_EVIDENCE_RECEIPT_KIND,
  type RawPhenoEvidenceDiaryRow,
} from "@/lib/phenoEvidenceCaptureRules";
import {
  attachQuickLogCompanionSnapshots,
  type QuickLogCompanionSnapshotDiaryRow,
} from "@/lib/quickLogCompanionSnapshotReadModel";
import { attachQuickLogMemoryPhotos } from "@/lib/quickLogMemoryPhotoRules";

export const QUICK_LOG_GROUPED_TIMELINE_DEFAULT_LIMIT = 200;

export type QuickLogGroupedTimelineScope =
  { kind: "plant"; plantId: string; tentId: string | null } | { kind: "tent"; tentId: string };

export function buildQuickLogGroupedTimelineQueryKey(
  scope: QuickLogGroupedTimelineScope | null,
  limit: number = QUICK_LOG_GROUPED_TIMELINE_DEFAULT_LIMIT,
) {
  return [
    "quick_log_grouped_timeline",
    scope?.kind ?? "none",
    scope?.kind === "plant" ? scope.plantId : null,
    scope?.kind === "plant" ? scope.tentId : null,
    scope?.kind === "tent" ? scope.tentId : null,
    limit,
  ] as const;
}

const SELECT =
  "id, plant_id, tent_id, occurred_at, event_type, source, note, is_deleted, watering_events ( volume_ml ), environment_events ( temperature_c, humidity_pct, vpd_kpa )";

const DIARY_SELECT = "id, plant_id, tent_id, grow_id, entry_at, photo_url, details";
type TimelineDiaryRow = RawDiaryEntryRow & RawPhenoEvidenceDiaryRow;

async function fetchRows(
  scope: QuickLogGroupedTimelineScope,
  limit: number,
): Promise<RawGrowEventRow[]> {
  let q = supabase
    .from("grow_events")
    .select(SELECT)
    .eq("source", "manual")
    .eq("is_deleted", false)
    .in("event_type", ["watering", "observation", "environment"]);

  if (scope.kind === "plant") {
    if (scope.tentId && scope.tentId.length > 0) {
      // plant-owned rows OR tent-level environment rows in this plant's tent.
      q = q.or(
        `plant_id.eq.${scope.plantId},and(plant_id.is.null,tent_id.eq.${scope.tentId},event_type.eq.environment)`,
      );
    } else {
      q = q.eq("plant_id", scope.plantId);
    }
  } else {
    q = q.eq("tent_id", scope.tentId);
  }

  const { data, error } = await q.order("occurred_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as RawGrowEventRow[];
}

/**
 * Read-only fetch of supported timeline receipt rows from `diary_entries`.
 * RLS enforces user ownership. A single bounded query covers AI Doctor and
 * Pheno receipts so adding enrichment does not add another timeline round trip.
 */
async function fetchTimelineDiaryRows(
  scope: QuickLogGroupedTimelineScope,
  limit: number,
): Promise<TimelineDiaryRow[]> {
  const { data, error } = await selectWithRetractionCompat((withRetractionFilter) => {
    let q = supabase
      .from("diary_entries")
      .select(DIARY_SELECT)
      .in(
        "details->>kind" as never,
        [AI_DOCTOR_PHASE1_TIMELINE_KIND, PHENO_EVIDENCE_RECEIPT_KIND] as never,
      );
    if (withRetractionFilter) q = q.is("retracted_at", null);
    if (scope.kind === "plant") {
      q = q.eq("plant_id", scope.plantId);
    } else {
      q = q.eq("tent_id", scope.tentId);
    }
    return q.order("entry_at", { ascending: false }).limit(limit);
  });
  if (error) {
    // Enrichment failure must never break the timeline. Return empty.
    return [];
  }
  return (data ?? []) as unknown as TimelineDiaryRow[];
}

/**
 * Read the Quick Log companion rows that can carry an exactly-linked manual
 * sensor snapshot. This remains a separate best-effort query so receipt
 * enrichment and the primary grow-event timeline keep their existing limits
 * and failure behavior.
 */
async function fetchQuickLogCompanionRows(
  scope: QuickLogGroupedTimelineScope,
  limit: number,
): Promise<QuickLogCompanionSnapshotDiaryRow[]> {
  const { data, error } = await selectWithRetractionCompat((withRetractionFilter) => {
    let q = supabase
      .from("diary_entries")
      .select(DIARY_SELECT)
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
  if (error) return [];
  return (data ?? []) as unknown as QuickLogCompanionSnapshotDiaryRow[];
}

async function fetchQuickLogCompanionParentRows(
  scope: QuickLogGroupedTimelineScope,
  limit: number,
): Promise<RawGrowEventRow[]> {
  let q = supabase
    .from("grow_events")
    .select("id, plant_id, tent_id, occurred_at, event_type, source, note, is_deleted")
    .eq("source", "manual")
    .eq("is_deleted", false)
    .in("event_type", ["watering", "observation"]);
  if (scope.kind === "plant") {
    q =
      scope.tentId && scope.tentId.length > 0
        ? q.or(`plant_id.eq.${scope.plantId},and(plant_id.is.null,tent_id.eq.${scope.tentId})`)
        : q.eq("plant_id", scope.plantId);
  } else {
    q = q.eq("tent_id", scope.tentId);
  }
  const { data, error } = await q.order("occurred_at", { ascending: false }).limit(limit);
  if (error) return [];
  return (data ?? []) as unknown as RawGrowEventRow[];
}

export interface UseQuickLogGroupedTimelineResult {
  entries: QuickLogTimelineEntry[];
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
}

export function buildQuickLogGroupedTimelineQueryOptions(
  scope: QuickLogGroupedTimelineScope | null,
  limit: number = QUICK_LOG_GROUPED_TIMELINE_DEFAULT_LIMIT,
) {
  return {
    queryKey: buildQuickLogGroupedTimelineQueryKey(scope, limit),
    enabled: scope !== null,
    queryFn: async (): Promise<QuickLogTimelineEntry[]> => {
      if (!scope) return [];
      // Fetch the action spine and its exactly-linked companion rows together
      // under the established timeline query key. A save invalidation then
      // refreshes both atomically, avoiding a transient false "No snapshot".
      const [rows, companionRows, companionParentRows] = await Promise.all([
        fetchRows(scope, limit),
        fetchQuickLogCompanionRows(scope, limit),
        fetchQuickLogCompanionParentRows(scope, limit),
      ]);
      const { actions, environmentRows } = partitionQuickLogRows(rows);
      const { actions: companionParentActions } = partitionQuickLogRows(companionParentRows);
      const vmScope =
        scope.kind === "plant"
          ? ({
              kind: "plant",
              plantId: scope.plantId,
              tentId: scope.tentId,
            } as QuickLogV2SnapshotScope)
          : ({ kind: "tent", tentId: scope.tentId } as QuickLogV2SnapshotScope);
      const groupedEntries = groupQuickLogTimelineEntries({
        actions,
        environmentRows,
        scope: vmScope,
      });
      const withSnapshots = attachQuickLogCompanionSnapshots(
        groupedEntries,
        companionRows,
        vmScope,
        companionParentActions,
      ).entries;
      // The same companion rows name the photo saved with a Water or Note.
      // Attaching the stored reference here adds no request; the presenter
      // resolves it to a display URL through the owner-checked signing hook.
      return TentMemoryQuery.stampCompanionDiaryIds(
        attachQuickLogMemoryPhotos(withSnapshots, companionRows),
        companionRows,
      );
    },
  };
}

export function useQuickLogGroupedTimeline(
  scope: QuickLogGroupedTimelineScope | null,
  limit: number = QUICK_LOG_GROUPED_TIMELINE_DEFAULT_LIMIT,
): UseQuickLogGroupedTimelineResult {
  const query = useQuery(buildQuickLogGroupedTimelineQueryOptions(scope, limit));
  // Same key Timeline memory writes. Read-only: this does not fetch. When
  // that list already contains the Quick Log diary row, this section drops
  // its twin so the tent page shows the save once.
  const memoryList = useQuery({
    queryKey: TentMemoryQuery.memoryListQueryKey(
      scope?.kind === "tent" ? scope.tentId : null,
    ),
    enabled: false,
    queryFn: async () => null as { displayItems?: { key: string }[] } | null,
  });

  // Read-only diary evidence enrichment runs as a separate query so that:
  //  - the primary timeline still renders if diary enrichment fails;
  //  - existing tests that mock only the `grow_events` fetch path keep
  //    working without modification.
  const diaryQuery = useQuery<TimelineDiaryRow[]>({
    queryKey: [
      "quick_log_grouped_timeline__diary_evidence",
      scope?.kind ?? "none",
      scope?.kind === "plant" ? scope.plantId : null,
      scope?.kind === "tent" ? scope.tentId : null,
      limit,
    ],
    enabled: scope !== null,
    queryFn: async () => (scope ? fetchTimelineDiaryRows(scope, limit) : []),
  });

  const baseEntries = query.data ?? [];
  const diaryRows = diaryQuery.data ?? [];
  const evidenceIndex = buildAiDoctorPhase1EvidenceIndex(diaryRows);
  const aiEnrichedEntries =
    evidenceIndex.size === 0
      ? baseEntries
      : baseEntries.map((entry) => {
          if (entry.kind === "environment") return entry;
          const enriched = attachAiDoctorPhase1EvidenceToActionEvents(
            [entry.action],
            evidenceIndex,
          )[0];
          if (enriched === entry.action) return entry;
          return { ...entry, action: enriched };
        });
  const phenoIndex = buildPhenoEvidenceReceiptIndex(diaryRows);
  const entries =
    phenoIndex.size === 0
      ? aiEnrichedEntries
      : aiEnrichedEntries.map((entry) => {
          if (entry.kind === "environment") return entry;
          const enriched = attachPhenoEvidenceReceiptsToActionEvents([entry.action], phenoIndex)[0];
          return enriched === entry.action ? entry : { ...entry, action: enriched };
        });

  const memoryKeys = new Set(
    (memoryList.data?.displayItems ?? []).map((item) => item.key),
  );
  const visibleEntries =
    scope?.kind === "tent"
      ? TentMemoryQuery.withoutMemoryCards(entries, memoryKeys)
      : entries;

  return {
    entries: visibleEntries,
    isLoading: query.isLoading,
    // The visible updating indicator tracks the primary grouped timeline
    // refetch only. Best-effort enrichment queries must not keep the section
    // looking busy after its action rows are ready.
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
  };
}
