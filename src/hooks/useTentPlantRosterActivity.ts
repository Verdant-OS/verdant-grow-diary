/**
 * useTentPlantRosterActivity — read-only per-plant recency + Harvest Watch
 * public state enrichment for the Tent Plant Roster.
 *
 * Reuses the same diary read-path as `usePlantRecentActivity` (one query per
 * plant via `useQueries`). Normalizes rows with the existing
 * `buildPlantRecentActivity` helper, then derives the v0 Harvest Watch public
 * readiness state from the existing
 * `buildPlantDetailHarvestWatchCardViewModel` adapter.
 *
 * Strictly read-only:
 *   - Only reads `diary_entries`. Never reads sensor telemetry tables.
 *   - No writes, alerting, queued-action writes, AI/model calls, or device
 *     control.
 *   - Plant-scoped: results never aggregate across plants in the same tent.
 *   - Missing data → null/false (never invented).
 */
import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";

import { buildPlantRecentActivity } from "@/lib/plantRecentActivityRules";
import { buildPlantDetailHarvestWatchCardViewModel } from "@/lib/plantDetailHarvestWatchCardViewModel";
import { isHarvestWatchEligible } from "@/lib/harvestWatchEligibilityRules";
import type { TentPlantLogReadState } from "@/lib/tentPlantLastSeenRules";

export const TENT_PLANT_ROSTER_ACTIVITY_LIMIT = 10;

export async function fetchTentPlantRosterActivityRows(plantId: string) {
  const { data, error } = await selectWithRetractionCompat((withRetractionFilter) => {
    let query = supabase.from("diary_entries").select("*").eq("plant_id", plantId);
    if (withRetractionFilter) query = query.is("retracted_at", null);
    return query.order("entry_at", { ascending: false }).limit(TENT_PLANT_ROSTER_ACTIVITY_LIMIT);
  });

  if (error) throw error;
  return data ?? [];
}

export interface TentPlantRosterActivityPlant {
  id: string;
  name?: string | null;
  strain?: string | null;
  stage?: string | null;
  startedAt?: string | null;
  photo?: string | null;
  isArchived?: boolean | null;
  archivedAt?: string | null;
  mergedIntoPlantId?: string | null;
}

export interface TentPlantRosterActivityEntry {
  latestLogAt: string | null;
  /** diary_entries.id of the most recent log, for entry-specific actions. */
  latestLogEntryId: string | null;
  hasRecentPhoto: boolean;
  /** diary_entries.id of the most recent log that has a photo_url. */
  latestPhotoEntryId: string | null;
  /** occurredAt for the most recent photo log, if available. */
  latestPhotoAt: string | null;
  harvestWatchPublicState: string | null;
}

export interface UseTentPlantRosterActivityResult {
  byPlantId: Record<string, TentPlantRosterActivityEntry>;
  /**
   * The raw diary rows fetched for every plant, newest first per plant. Read
   * by the tent page's plant-card photo fallback; never written.
   */
  rows: ReadonlyArray<unknown>;
  /**
   * Where each plant's own diary read stands, so an empty result is only read
   * as "no logs" once that plant's read has finished.
   */
  readStateByPlantId: Readonly<Record<string, TentPlantLogReadState>>;
  isLoading: boolean;
  isError: boolean;
}

const EMPTY_ENTRY: TentPlantRosterActivityEntry = {
  latestLogAt: null,
  latestLogEntryId: null,
  hasRecentPhoto: false,
  latestPhotoEntryId: null,
  latestPhotoAt: null,
  harvestWatchPublicState: null,
};

export function useTentPlantRosterActivity(
  plants: ReadonlyArray<TentPlantRosterActivityPlant> | null | undefined,
): UseTentPlantRosterActivityResult {
  // Stable, de-duplicated id list so the hook count stays stable per render.
  const safePlants = useMemo(() => (Array.isArray(plants) ? plants : []), [plants]);
  const ids = useMemo(
    () =>
      Array.from(
        new Set(
          safePlants
            .map((p) => (typeof p?.id === "string" ? p.id : null))
            .filter((v): v is string => !!v),
        ),
      ).sort(),
    [safePlants],
  );

  const results = useQueries({
    queries: ids.map((plantId) => ({
      queryKey: ["tent_plant_roster_activity", plantId, TENT_PLANT_ROSTER_ACTIVITY_LIMIT],
      queryFn: () => fetchTentPlantRosterActivityRows(plantId),
    })),
  });
  const byPlantId = useMemo<Record<string, TentPlantRosterActivityEntry>>(() => {
    const out: Record<string, TentPlantRosterActivityEntry> = {};
    for (const plant of safePlants) {
      const id = typeof plant?.id === "string" ? plant.id : null;
      if (!id) continue;
      const queryIndex = ids.indexOf(id);
      const raw = (results[queryIndex]?.data as unknown[] | undefined) ?? null;
      if (!raw) {
        out[id] = EMPTY_ENTRY;
        continue;
      }

      const rows = buildPlantRecentActivity(raw, {
        plantId: id,
        limit: TENT_PLANT_ROSTER_ACTIVITY_LIMIT,
      });

      // Per-plant only. Generic tent-level activity is never mixed in.
      const latestLogRow = rows.find((r) => typeof r.occurredAt === "string") ?? null;
      const latestLogAt = latestLogRow?.occurredAt ?? null;
      const latestLogEntryId =
        latestLogRow && typeof latestLogRow.id === "string" && latestLogRow.id
          ? latestLogRow.id
          : null;
      const latestPhotoRow =
        rows.find((r) => r.hasPhoto === true && typeof r.id === "string") ?? null;
      const hasRecentPhoto = !!latestPhotoRow;
      const latestPhotoEntryId = latestPhotoRow?.id ?? null;
      const latestPhotoAt =
        (latestPhotoRow && typeof latestPhotoRow.occurredAt === "string"
          ? latestPhotoRow.occurredAt
          : null) ?? null;

      let harvestWatchPublicState: string | null = null;
      if (
        isHarvestWatchEligible({
          stage: plant.stage,
          isArchived: plant.isArchived,
          archivedAt: plant.archivedAt,
          mergedIntoPlantId: plant.mergedIntoPlantId,
        })
      ) {
        try {
          const card = buildPlantDetailHarvestWatchCardViewModel({
            plant: {
              id,
              name: plant.name ?? "Unnamed plant",
              strain: plant.strain ?? null,
              stage: plant.stage ?? null,
              startedAt: plant.startedAt ?? null,
              photo: plant.photo ?? null,
            },
            recentActivityRows: rows,
            hasPlantPhoto: !!plant.photo,
          });
          harvestWatchPublicState = card.v0ReadinessState ?? null;
        } catch {
          harvestWatchPublicState = null;
        }
      }

      out[id] = {
        latestLogAt,
        latestLogEntryId,
        hasRecentPhoto,
        latestPhotoEntryId,
        latestPhotoAt,
        harvestWatchPublicState,
      };
    }
    return out;
  }, [ids, results, safePlants]);

  const rows = useMemo<ReadonlyArray<unknown>>(
    () => results.flatMap((result) => (Array.isArray(result.data) ? result.data : [])),
    [results],
  );

  const readStateByPlantId = useMemo<Record<string, TentPlantLogReadState>>(() => {
    const out: Record<string, TentPlantLogReadState> = {};
    ids.forEach((plantId, index) => {
      const result = results[index];
      // A read waiting for a connection has not answered either.
      if (!result || result.isError || result.fetchStatus === "paused") out[plantId] = "error";
      else out[plantId] = result.data === undefined ? "loading" : "ready";
    });
    return out;
  }, [ids, results]);

  return {
    byPlantId,
    rows,
    readStateByPlantId,
    isLoading: results.some((r) => r.isLoading),
    isError: results.some((r) => r.isError),
  };
}
