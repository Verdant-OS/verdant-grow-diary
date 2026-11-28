/**
 * useGrowDetailData — read-only Supabase loader for /grows/:growId.
 *
 * Owns all data fetching for the Grow Detail page:
 *  - grow row (maybeSingle, safe not-found)
 *  - related counts (plants, tents, diary, action_queue, action_queue_events)
 *  - recent activity (latest 5 diary + latest 5 manual grow_events + latest 5
 *    action_queue_events, merged)
 *  - grow status (pending action risk + last diary/manual-log timestamp)
 *
 * Diary/activity numbers merge the `grow_events` spine with `diary_entries`:
 * every confirmed Quick Log save writes a spine row, while a diary companion
 * exists only when structured details exist. Companions are deduped by
 * linkage (details.linked_grow_event_id) and by identical (plant_id,
 * timestamp) pairs so nothing double-counts.
 *
 * Read-only: no .insert/.update/.delete/.upsert/.rpc. No ai-coach call.
 * No device-control surface. No elevated keys. RLS enforces ownership.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "@/lib/react-router-compat";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/store/auth";
import { alertDetailPath } from "@/lib/routes";
import { applyPostgrestAbortSignal } from "@/lib/supabaseAbort";
import {
  type CountValue,
  type GrowStatus,
  type RecentItem,
  type RiskRank,
  UNAVAILABLE_STATUS,
  deriveStatus,
  mergeRecent,
  rankRisk,
} from "@/lib/growStatus";
import {
  EMPTY_GROW_OUTCOME_SUMMARY,
  pickRecentGrowOutcomes,
  summarizeGrowOutcomes,
  type GrowOutcomeSummary,
  type PickedGrowOutcome,
  type RawGrowOutcomeRow,
} from "@/lib/growOutcomeRollupRules";
import {
  buildActionOutcomeLearningReport,
  EMPTY_LEARNING_REPORT,
  type ActionOutcomeLearningReport,
} from "@/lib/actionOutcomeLearningRules";
import {
  countMergedManualGrowActivity,
  dedupeMergedManualGrowActivityRows,
  type ConnectedActivationDiaryEntryRow,
  type ConnectedActivationGrowEventRow,
} from "@/lib/connectedOneTentActivationRules";
import {
  indexQuickLogMirrorDetailsByGrowEventId,
  resolveQuickLogGrowEventLabel,
} from "@/lib/quickLogActivityRules";
import { formatActionReasonForDisplay } from "@/lib/actionQueueRowView";
import { localizeReadingAtTimestamps } from "@/lib/alertReasonDisplayRules";
import { buildGrowScopedPlantsOrFilter } from "@/lib/growAttributionRules";
import { pickSoleLoadedId } from "@/lib/oneTentLoopHandoffIds";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";

/** Bounded dedupe window for merging diary rows with the grow_events spine. */
const ACTIVITY_MERGE_WINDOW = 1000;

/** Maximum time the primary grow row may keep the whole page loading. */
const GROW_DETAIL_LOAD_TIMEOUT_MS = 8000;

type MergeDiaryRow = ConnectedActivationDiaryEntryRow;
type MergeGrowEventRow = ConnectedActivationGrowEventRow & { note?: string | null };

export async function countGrowDiaryEntries(growId: string): Promise<CountValue> {
  try {
    const { count, error } = await selectWithRetractionCompat((withRetractionFilter) => {
      let query = supabase
        .from("diary_entries")
        .select("id", { count: "exact", head: true })
        .eq("grow_id", growId);
      if (withRetractionFilter) query = query.is("retracted_at", null);
      return query;
    });
    if (error) return "unavailable";
    return count ?? 0;
  } catch {
    return "unavailable";
  }
}

export function fetchGrowDiaryMergeWindow(growId: string) {
  return selectWithRetractionCompat((withRetractionFilter) => {
    let query = supabase
      .from("diary_entries")
      .select("id,plant_id,entry_at,created_at,details")
      .eq("grow_id", growId);
    if (withRetractionFilter) query = query.is("retracted_at", null);
    return query.order("entry_at", { ascending: false }).limit(ACTIVITY_MERGE_WINDOW);
  });
}

export function fetchGrowRecentDiaryRows(growId: string) {
  return selectWithRetractionCompat((withRetractionFilter) => {
    let query = supabase
      .from("diary_entries")
      .select("id,plant_id,entry_at,stage,note,details")
      .eq("grow_id", growId);
    if (withRetractionFilter) query = query.is("retracted_at", null);
    return query.order("entry_at", { ascending: false }).limit(5);
  });
}

export function fetchGrowLastDiaryRows(growId: string) {
  return selectWithRetractionCompat((withRetractionFilter) => {
    let query = supabase.from("diary_entries").select("entry_at").eq("grow_id", growId);
    if (withRetractionFilter) query = query.is("retracted_at", null);
    return query.order("entry_at", { ascending: false }).limit(1);
  });
}

export type GrowOutcomesState = {
  status: "loading" | "ready" | "unavailable";
  summary: GrowOutcomeSummary;
  recent: PickedGrowOutcome[];
  learning: ActionOutcomeLearningReport;
};

export const EMPTY_GROW_OUTCOMES_STATE: GrowOutcomesState = {
  status: "loading",
  summary: EMPTY_GROW_OUTCOME_SUMMARY,
  recent: [],
  learning: EMPTY_LEARNING_REPORT,
};

export interface GrowRow {
  id: string;
  name: string;
  stage: string;
  grow_type: string;
  is_archived: boolean;
  started_at: string;
  created_at: string;
  updated_at: string;
  notes: string | null;
}

export interface GrowCounts {
  plants: CountValue;
  tents: CountValue;
  diary: CountValue;
  actionsPending: CountValue;
  actionsTotal: CountValue;
  auditEvents: CountValue;
  alertsOpen: CountValue;
  alertsCritical: CountValue;
  alertsWarning: CountValue;
}

export const EMPTY_COUNTS: GrowCounts = {
  plants: 0,
  tents: 0,
  diary: 0,
  actionsPending: 0,
  actionsTotal: 0,
  auditEvents: 0,
  alertsOpen: 0,
  alertsCritical: 0,
  alertsWarning: 0,
};

const UNAVAILABLE_COUNTS: GrowCounts = {
  plants: "unavailable",
  tents: "unavailable",
  diary: "unavailable",
  actionsPending: "unavailable",
  actionsTotal: "unavailable",
  auditEvents: "unavailable",
  alertsOpen: "unavailable",
  alertsCritical: "unavailable",
  alertsWarning: "unavailable",
};

export type RecentState =
  { status: "loading" } | { status: "ok"; items: RecentItem[] } | { status: "unavailable" };

export interface UseGrowDetailData {
  grow: GrowRow | null;
  loading: boolean;
  notFound: boolean;
  error: boolean;
  counts: GrowCounts;
  recent: RecentState;
  status: GrowStatus;
  outcomes: GrowOutcomesState;
  growId: string | undefined;
  /**
   * Sole tent on this grow, when the grow has exactly one tent.
   * Null when the grow has zero or several tents, or tent lookup failed.
   * Never invents a default among many.
   */
  soleTentId: string | null;
  /**
   * The grow's tents (id and name) from the same tent lookup, for the tent
   * list at the top of the grow page. Never "ok" from a failed or pending read.
   */
  tentList: GrowTentListState;
  refetch: () => void;
}

export type GrowTentListState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ok"; tents: Array<{ id: string; name: string }> };

/** Tent rows with an id, named for display; a blank name reads "Unnamed tent". */
export function toGrowTentListEntries(rows: unknown): Array<{ id: string; name: string }> {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => (row ?? {}) as { id?: unknown; name?: unknown })
    .filter((row): row is { id: string; name?: unknown } => {
      return typeof row.id === "string" && row.id.length > 0;
    })
    .map((row) => ({
      id: row.id,
      name: typeof row.name === "string" && row.name.trim() ? row.name : "Unnamed tent",
    }));
}

export function useGrowDetailData(): UseGrowDetailData {
  const { growId } = useParams<{ growId: string }>();
  const { user } = useAuth();
  const [grow, setGrow] = useState<GrowRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(false);

  const [counts, setCounts] = useState<GrowCounts>(UNAVAILABLE_COUNTS);
  const [recent, setRecentState] = useState<RecentState>({ status: "loading" });
  const [outcomes, setOutcomes] = useState<GrowOutcomesState>(EMPTY_GROW_OUTCOMES_STATE);
  const [soleTentId, setSoleTentId] = useState<string | null>(null);
  const [tentList, setTentList] = useState<GrowTentListState>({ status: "loading" });
  const [status, setStatus] = useState<GrowStatus>(UNAVAILABLE_STATUS);
  const loadGeneration = useRef(0);
  const growRowAbortController = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    const generation = ++loadGeneration.current;
    const isCurrentLoad = () => generation === loadGeneration.current;
    const setRecent = (next: RecentState) => {
      if (isCurrentLoad()) setRecentState(next);
    };
    growRowAbortController.current?.abort();
    growRowAbortController.current = null;

    // These sections load after the primary row. Keep their placeholders
    // explicitly unknown so releasing the grow header never implies measured
    // zeroes or a healthy status while related reads are still pending.
    setCounts(UNAVAILABLE_COUNTS);
    setRecent({ status: "loading" });
    setOutcomes(EMPTY_GROW_OUTCOMES_STATE);
    setStatus(UNAVAILABLE_STATUS);
    // Reset before any awaited read, so a grow switch never shows the previous
    // grow's tents under the new grow's name while its reads are pending.
    setTentList({ status: "loading" });

    if (!user) {
      setGrow(null);
      setLoading(false);
      setNotFound(false);
      setError(true);
      setSoleTentId(null);
      return;
    }
    if (!growId) {
      setGrow(null);
      setLoading(false);
      setNotFound(true);
      setError(false);
      setSoleTentId(null);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setError(false);
    setSoleTentId(null);

    const controller = new AbortController();
    growRowAbortController.current = controller;
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    let growResult: { data: unknown; error: unknown };
    try {
      const growQuery = supabase
        .from("grows")
        .select("id,name,stage,grow_type,is_archived,started_at,created_at,updated_at,notes")
        .eq("id", growId)
        .maybeSingle();
      const growRequest = applyPostgrestAbortSignal(growQuery, controller.signal);
      const timeout = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          const timeoutError = new Error("Grow detail request timed out.");
          timeoutError.name = "TimeoutError";
          reject(timeoutError);
          controller.abort();
        }, GROW_DETAIL_LOAD_TIMEOUT_MS);
      });
      growResult = await Promise.race([growRequest, timeout]);
    } catch {
      if (!isCurrentLoad()) return;
      setGrow(null);
      setNotFound(false);
      setError(true);
      setLoading(false);
      return;
    } finally {
      if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
      if (growRowAbortController.current === controller) {
        growRowAbortController.current = null;
      }
    }

    if (!isCurrentLoad()) return;
    const { data, error: gErr } = growResult;
    if (gErr) {
      setGrow(null);
      setError(true);
      setLoading(false);
      return;
    }
    if (!data) {
      setGrow(null);
      setNotFound(true);
      setLoading(false);
      return;
    }

    setGrow(data as GrowRow);
    // The primary row is enough to render the grow header and navigation.
    // Related sections below retain their own loading/unavailable states.
    setLoading(false);

    // Read-only count queries. Any failure degrades to "unavailable".
    type CountQuery = {
      eq: (col: string, val: unknown) => CountQuery;
      is: (col: string, val: unknown) => CountQuery;
    } & PromiseLike<{
      count: number | null;
      error: unknown;
    }>;
    async function countFrom(
      table:
        | "plants"
        | "tents"
        | "diary_entries"
        | "grow_events"
        | "action_queue"
        | "action_queue_events"
        | "alerts",
      extra?: (q: CountQuery) => CountQuery,
    ): Promise<CountValue> {
      try {
        const base = supabase
          .from(table)
          .select("id", { count: "exact", head: true })
          .eq("grow_id", growId!) as unknown as CountQuery;
        const q = extra ? extra(base) : base;
        const { count, error: cErr } = await q;
        if (cErr) return "unavailable";
        return count ?? 0;
      } catch {
        return "unavailable";
      }
    }

    // One tent-id lookup for both the plant count (BUG-A rollup) and the
    // One-Tent Loop handoff. Failure degrades the count to "unavailable"
    // and leaves soleTentId null — never a silent undercount or invented default.
    let tErr: unknown = null;
    let tentIds: string[] = [];
    try {
      const tentLookup = await supabase.from("tents").select("id").eq("grow_id", growId!);
      if (!isCurrentLoad()) return;
      tErr = tentLookup.error;
      tentIds = tErr
        ? []
        : (tentLookup.data ?? [])
            .map((r) => (r as { id?: string | null }).id ?? "")
            .filter((id): id is string => typeof id === "string" && id.length > 0);
      setSoleTentId(tErr ? null : pickSoleLoadedId(tentIds));
    } catch (err) {
      if (!isCurrentLoad()) return;
      tErr = err;
      setSoleTentId(null);
    }

    // The tent names for the list at the top of the grow page (Cheek,
    // 2026-11-28), read on their own so the count lookup above is unchanged
    // and a slow or failed name read never holds up the counts. Never "ok"
    // from a failed read; the list was reset to loading at the start of load().
    void (async () => {
      try {
        const named = await supabase.from("tents").select("id, name").eq("grow_id", growId!);
        if (!isCurrentLoad()) return;
        if (named.error) {
          setTentList({ status: "unavailable" });
          return;
        }
        setTentList({ status: "ok", tents: toGrowTentListEntries(named.data) });
      } catch {
        if (isCurrentLoad()) setTentList({ status: "unavailable" });
      }
    })();

    async function countGrowScopedPlants(): Promise<CountValue> {
      try {
        if (tErr) return "unavailable";
        const { count, error: cErr } = await supabase
          .from("plants")
          .select("id", { count: "exact", head: true })
          .or(buildGrowScopedPlantsOrFilter(growId!, tentIds));
        if (cErr) return "unavailable";
        return count ?? 0;
      } catch {
        return "unavailable";
      }
    }

    const [
      plants,
      tents,
      diaryOnly,
      manualEvents,
      actionsPending,
      actionsTotal,
      auditEvents,
      alertsOpen,
      alertsCritical,
      alertsWarning,
    ] = await Promise.all([
      countGrowScopedPlants(),
      countFrom("tents"),
      countGrowDiaryEntries(growId),
      countFrom("grow_events", (q) => q.eq("source", "manual").eq("is_deleted", false)),
      countFrom("action_queue", (q) => q.eq("status", "pending_approval")),
      countFrom("action_queue"),
      countFrom("action_queue_events"),
      countFrom("alerts", (q) => q.eq("status", "open")),
      countFrom("alerts", (q) => q.eq("status", "open").eq("severity", "critical")),
      countFrom("alerts", (q) => q.eq("status", "open").eq("severity", "warning")),
    ]);
    if (!isCurrentLoad()) return;

    // Merge the grow_events spine into the diary/activity counter. A plain
    // Quick Log save has no diary companion, so diary_entries alone hides it;
    // companion rows are deduped inside the bounded window, and the exact
    // per-table counts clamp the result if the window ever saturates.
    let diary: CountValue = diaryOnly;
    try {
      const [diaryRowsRes, spineRowsRes] = await Promise.all([
        fetchGrowDiaryMergeWindow(growId),
        supabase
          .from("grow_events")
          .select(
            "id,tent_id,plant_id,event_type,occurred_at,created_at,source,is_deleted,deleted_at",
          )
          .eq("grow_id", growId)
          .eq("source", "manual")
          .eq("is_deleted", false)
          .order("occurred_at", { ascending: false })
          .limit(ACTIVITY_MERGE_WINDOW),
      ]);
      if (!diaryRowsRes.error && !spineRowsRes.error) {
        const diaryRows = (diaryRowsRes.data ?? []) as MergeDiaryRow[];
        const spineRows = (spineRowsRes.data ?? []) as MergeGrowEventRow[];
        const merged = countMergedManualGrowActivity({
          diaryEntries: diaryRows,
          growEvents: spineRows,
        });
        const windowSaturated =
          diaryRows.length >= ACTIVITY_MERGE_WINDOW || spineRows.length >= ACTIVITY_MERGE_WINDOW;
        diary = windowSaturated
          ? Math.max(
              merged,
              typeof diaryOnly === "number" ? diaryOnly : 0,
              typeof manualEvents === "number" ? manualEvents : 0,
            )
          : merged;
      }
    } catch {
      // Keep the plain diary count — degraded, never inflated.
    }

    if (!isCurrentLoad()) return;
    setCounts({
      plants,
      tents,
      diary,
      actionsPending,
      actionsTotal,
      auditEvents,
      alertsOpen,
      alertsCritical,
      alertsWarning,
    });

    // Recent activity: latest 5 diary + latest 5 manual grow_events +
    // latest 5 action_queue_events + latest 5 alert_events (read-only merge).
    try {
      const [diaryRes, growEventsRes, eventsRes, alertEventsRes] = await Promise.all([
        fetchGrowRecentDiaryRows(growId),
        supabase
          .from("grow_events")
          .select("id,tent_id,plant_id,event_type,occurred_at,source,is_deleted,deleted_at,note")
          .eq("grow_id", growId)
          .eq("source", "manual")
          .eq("is_deleted", false)
          .order("occurred_at", { ascending: false })
          .limit(5),
        supabase
          .from("action_queue_events")
          .select("id,action_queue_id,event_type,previous_status,new_status,note,created_at")
          .eq("grow_id", growId)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("alert_events")
          .select("id,alert_id,event_type,previous_status,new_status,note,created_at")
          .eq("grow_id", growId)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      if (!isCurrentLoad()) return;

      if (diaryRes.error || growEventsRes.error || eventsRes.error || alertEventsRes.error) {
        setRecent({ status: "unavailable" });
      } else {
        // Dedupe companion diary rows against their grow_events parents so a
        // Quick Log save never renders twice in the merged recent list.
        const activityRows = dedupeMergedManualGrowActivityRows({
          diaryEntries: (diaryRes.data ?? []) as (MergeDiaryRow & {
            stage?: string | null;
            note?: string | null;
          })[],
          growEvents: (growEventsRes.data ?? []) as MergeGrowEventRow[],
        });

        const diaryItems: RecentItem[] = activityRows.diaryEntries.map((d) => ({
          id: `diary-${d.id}`,
          kind: "diary",
          ts: d.entry_at ?? "",
          title: d.stage ? `Diary entry (${d.stage})` : "Diary entry",
          // Action Queue trace notes copy "Reading at <ISO>." from the alert reason.
          detail: d.note ? localizeReadingAtTimestamps(d.note) : d.note,
        }));

        // Note and Issue both persist as observations; the linked diary mirror
        // (deduped out of the list above) carries the marker or subtype.
        const mirrorDetails = indexQuickLogMirrorDetailsByGrowEventId(diaryRes.data ?? []);
        const growEventItems: RecentItem[] = activityRows.growEvents.map((e) => {
          const label = resolveQuickLogGrowEventLabel(e, mirrorDetails);
          return {
            id: `grow-event-${e.id}`,
            kind: "diary",
            ts: e.occurred_at ?? e.created_at ?? "",
            title: label ? `Quick log (${label})` : "Quick log entry",
            detail: e.note ?? null,
          };
        });

        const actionIds = Array.from(
          new Set((eventsRes.data ?? []).map((e) => e.action_queue_id).filter(Boolean)),
        );
        let parents: Record<string, { suggested_change: string; reason: string }> = {};
        if (actionIds.length > 0) {
          const { data: pRows } = await supabase
            .from("action_queue")
            .select("id,suggested_change,reason")
            .in("id", actionIds);
          if (!isCurrentLoad()) return;
          parents = Object.fromEntries(
            (pRows ?? []).map((p) => [
              p.id,
              { suggested_change: p.suggested_change, reason: p.reason },
            ]),
          );
        }

        const eventItems: RecentItem[] = (eventsRes.data ?? []).map((e) => {
          const parent = parents[e.action_queue_id];
          return {
            id: `event-${e.id}`,
            kind: "action_event",
            ts: e.created_at,
            title: `${e.event_type}${parent ? `: ${parent.suggested_change}` : ""}`,
            detail: e.note ?? formatActionReasonForDisplay(parent?.reason),
            href: `/actions/${e.action_queue_id}`,
          };
        });

        // Resolve parent alerts for context (title/severity/metric).
        const alertIds = Array.from(
          new Set((alertEventsRes.data ?? []).map((e) => e.alert_id).filter(Boolean)),
        );
        let alertParents: Record<
          string,
          { title: string; severity: string; metric: string | null; status: string }
        > = {};
        if (alertIds.length > 0) {
          const { data: aRows } = await supabase
            .from("alerts")
            .select("id,title,severity,metric,status")
            .in("id", alertIds);
          if (!isCurrentLoad()) return;
          alertParents = Object.fromEntries(
            (aRows ?? []).map((a) => [
              a.id,
              {
                title: a.title as string,
                severity: a.severity as string,
                metric: (a.metric as string | null) ?? null,
                status: a.status as string,
              },
            ]),
          );
        }

        const alertItems: RecentItem[] = (alertEventsRes.data ?? []).map((e) => {
          const parent = alertParents[e.alert_id];
          return {
            id: `alert-event-${e.id}`,
            kind: "alert_event",
            ts: e.created_at,
            title: `${e.event_type}${parent ? `: ${parent.title}` : ""}`,
            detail: e.note ?? (parent?.metric ? `metric: ${parent.metric}` : null) ?? null,
            href: alertDetailPath(e.alert_id),
          };
        });

        setRecent({
          status: "ok",
          items: mergeRecent([...diaryItems, ...growEventItems, ...eventItems, ...alertItems]),
        });
      }
    } catch {
      setRecent({ status: "unavailable" });
    }

    // Grow Status — derived from existing read-only data only.
    // NOT AI diagnosis. No ai-coach call. No device control.
    try {
      const { data: riskRows, error: riskErr } = await supabase
        .from("action_queue")
        .select("risk_level")
        .eq("grow_id", growId)
        .eq("status", "pending_approval")
        .limit(50);
      const highestRisk: RiskRank = riskErr ? "unknown" : rankRisk(riskRows ?? []);

      const [
        { data: lastDiaryRows, error: lastDiaryErr },
        { data: lastEventRows, error: lastEventErr },
      ] = await Promise.all([
        fetchGrowLastDiaryRows(growId),
        supabase
          .from("grow_events")
          .select("occurred_at")
          .eq("grow_id", growId)
          .eq("source", "manual")
          .eq("is_deleted", false)
          .order("occurred_at", { ascending: false })
          .limit(1),
      ]);
      const lastDiaryOnlyAt = lastDiaryErr ? null : (lastDiaryRows?.[0]?.entry_at ?? null);
      // A spine-only Quick Log save is real grower activity: freshness uses
      // the later of the last diary entry and the last manual grow_event.
      const lastManualEventAt = lastEventErr ? null : (lastEventRows?.[0]?.occurred_at ?? null);
      const lastDiaryAt =
        lastDiaryOnlyAt && lastManualEventAt
          ? Date.parse(lastManualEventAt) > Date.parse(lastDiaryOnlyAt)
            ? lastManualEventAt
            : lastDiaryOnlyAt
          : (lastDiaryOnlyAt ?? lastManualEventAt);

      if (!isCurrentLoad()) return;
      const pending = actionsPending;
      const { level, reason } = deriveStatus({
        pending,
        highestRisk,
        lastDiaryAt,
        alertsOpen,
        alertsCritical,
      });
      setStatus({ level, reason, pending, highestRisk, lastDiaryAt });
    } catch {
      if (!isCurrentLoad()) return;
      setStatus(UNAVAILABLE_STATUS);
    }

    // Recent grower-recorded action outcomes (read-only).
    // Scoped by grow_id; filtered to action_outcome diary entries.
    try {
      const { data: outcomeRows, error: outcomeErr } = await supabase
        .from("diary_entries")
        .select("id,entry_at,created_at,note,details")
        .eq("grow_id", growId)
        .eq("details->>event_type", "action_outcome")
        .order("entry_at", { ascending: false })
        .limit(20);
      if (!isCurrentLoad()) return;
      if (outcomeErr) {
        setOutcomes({
          status: "unavailable",
          summary: EMPTY_GROW_OUTCOME_SUMMARY,
          recent: [],
          learning: EMPTY_LEARNING_REPORT,
        });
      } else {
        const rows = (outcomeRows ?? []) as RawGrowOutcomeRow[];
        setOutcomes({
          status: "ready",
          summary: summarizeGrowOutcomes(rows),
          recent: pickRecentGrowOutcomes(rows, 5),
          learning: buildActionOutcomeLearningReport(rows),
        });
      }
    } catch {
      if (!isCurrentLoad()) return;
      setOutcomes({
        status: "unavailable",
        summary: EMPTY_GROW_OUTCOME_SUMMARY,
        recent: [],
        learning: EMPTY_LEARNING_REPORT,
      });
    }
  }, [user, growId]);

  useEffect(() => {
    void load();
    return () => {
      loadGeneration.current += 1;
      growRowAbortController.current?.abort();
      growRowAbortController.current = null;
    };
  }, [load]);

  return {
    grow,
    loading,
    notFound,
    error,
    counts,
    recent,
    status,
    outcomes,
    growId,
    soleTentId,
    tentList,
    refetch: load,
  };
}
