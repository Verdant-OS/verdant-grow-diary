/**
 * Tent Timeline memory selection.
 *
 * The diary read is tent-scoped, newest-first, and capped. Companion mirrors
 * (`details.linked_grow_event_id`) are excluded in that query so they cannot
 * evict an older card. Timeline memory renders the non-mirror rows. The
 * grouped section renders the Quick Log card, including a standalone manual
 * Environment entry. Both sections share one chip: the chip count is the
 * rows that chip shows.
 */
import type { QuickLogGroupedTimelineFilter } from "@/lib/quickLogGroupedTimelineFilterViewModel";
import type { QuickLogTimelineEntry } from "@/lib/quickLogTimelineGroupingViewModel";
import {
  classifyTimelineMemoryItem,
  filterTimelineMemoryItems,
  type TimelineFilterKey,
  type TimelineMemoryItem,
} from "@/lib/timelineFilterRules";

export interface TentMemoryDiaryRow {
  id: string;
  tent_id: string | null;
  plant_id: string | null;
  entry_at: string;
  note: string | null;
  photo_url: string | null;
  details: unknown;
}

export class TentMemoryQuery {
  /** Photo stored on the diary column or, for a Quick Log mirror, in details. */
  static photoUrl(row: TentMemoryDiaryRow): string | null {
    if (typeof row.photo_url === "string" && row.photo_url.trim().length > 0) return row.photo_url;
    if (!row.details || typeof row.details !== "object") return null;
    const value = (row.details as Record<string, unknown>).photo_url;
    return typeof value === "string" && value.trim().length > 0 ? value : null;
  }

  /**
   * Photo the timeline row shows. Tent scope also reads `details.photo_url`
   * (Quick Log mirrors). Plant scope uses the column only.
   */
  static scopePhotoUrl(row: TentMemoryDiaryRow, scopeKind: "tent" | "plant"): string | null {
    if (scopeKind !== "tent") {
      return typeof row.photo_url === "string" && row.photo_url.trim().length > 0
        ? row.photo_url
        : null;
    }
    return TentMemoryQuery.photoUrl(row);
  }

  /** Query key of the tent Timeline memory list. Both sections share it. */
  static memoryListQueryKey(tentId: string | null, limit: number = 100): readonly unknown[] {
    return ["timeline_memory", "tent", null, null, tentId, limit];
  }

  /**
   * One chip row per grouped card. The card stays in the grouped section,
   * and that section shows a card only when this same row survives the chip.
   */
  static chipItem(entry: QuickLogTimelineEntry): TimelineMemoryItem | null {
    if (entry.kind === "environment") {
      if (!entry.environment.id) return null;
      return {
        kind: "manual_sensor_snapshot",
        key: `quicklog-grouped-${entry.environment.id}`,
        occurredAt: entry.occurredAt,
        card: entry.environmentCard,
      };
    }
    if (entry.kind !== "action" && entry.kind !== "grouped") return null;
    const action = entry.action;
    if (!action.id || !action.occurredAt) return null;
    const photo = action.photo;
    const hasPhoto = Boolean(
      (photo?.diaryEntryId && photo.diaryEntryId.trim()) ||
      (photo?.photoUrl && photo.photoUrl.trim()),
    );
    return {
      kind: "diary",
      key: `quicklog-grouped-${action.id}`,
      occurredAt: action.occurredAt,
      eventType: action.kind === "water" ? "watering" : "note",
      hasPhoto,
      note: action.noteText ?? null,
    };
  }

  /**
   * Every chip row one grouped card contributes. A warning or invalid
   * snapshot on the card is its own manual-snapshot row so Warnings and
   * Manual sensor snapshots count the same card the list renders.
   */
  static chipRows(entry: QuickLogTimelineEntry): TimelineMemoryItem[] {
    const rows: TimelineMemoryItem[] = [];
    const primary = TentMemoryQuery.chipItem(entry);
    const cardKey =
      entry.kind === "action" || entry.kind === "grouped"
        ? `quicklog-card-${entry.action.id}`
        : entry.kind === "environment"
          ? `quicklog-card-${entry.environment.id}`
          : primary?.key;
    if (primary) rows.push(cardKey ? { ...primary, cardKey } : primary);
    // A water save with a photo classifies as photos. The Watering chip
    // still counts that one card, without adding watering ahead of photos
    // for AI Doctor.
    if (primary?.kind === "diary" && primary.hasPhoto) {
      const token = (primary.eventType ?? "").trim().toLowerCase();
      if (token === "water" || token === "watering") {
        rows.push({
          ...primary,
          key: `${primary.key}-watering`,
          hasPhoto: false,
          cardKey: cardKey ?? primary.key,
        });
      }
    }
    if (entry.kind === "grouped" && entry.environment.id && entry.environmentCard) {
      const severity = entry.environmentCard.severity;
      if (severity === "warning" || severity === "invalid") {
        rows.push({
          kind: "manual_sensor_snapshot",
          key: `quicklog-grouped-snapshot-${entry.environment.id}`,
          occurredAt: entry.occurredAt,
          card: entry.environmentCard,
          cardKey: cardKey ?? `quicklog-card-${entry.environment.id}`,
        });
      }
    }
    return rows;
  }

  static chipItems(entries: readonly QuickLogTimelineEntry[]): TimelineMemoryItem[] {
    const items: TimelineMemoryItem[] = [];
    for (const entry of entries) {
      items.push(...TentMemoryQuery.chipRows(entry));
    }
    return items;
  }

  static entriesForFilter<T extends QuickLogTimelineEntry>(
    entries: readonly T[],
    filter: TimelineFilterKey,
  ): T[] {
    const visible = new Set(
      filterTimelineMemoryItems(TentMemoryQuery.chipItems(entries), filter).map((item) => item.key),
    );
    return entries.filter((entry) => {
      const rows = TentMemoryQuery.chipRows(entry);
      if (rows.length === 0) return filter === "all";
      return rows.some((item) => visible.has(item.key));
    });
  }

  /** Memory rows that survive the grouped section's button, when one is on. */
  static memoryMatchesGrouped(
    item: TimelineMemoryItem,
    groupedFilter: QuickLogGroupedTimelineFilter,
  ): boolean {
    if (groupedFilter === "all") return true;
    if (groupedFilter === "environment") return item.kind === "manual_sensor_snapshot";
    if (groupedFilter === "ai-doctor-evidence") {
      return item.kind === "ai_doctor_sensor_evidence_audit";
    }
    if (item.kind !== "diary") return false;
    const buckets = classifyTimelineMemoryItem(item);
    if (groupedFilter === "water") return buckets.has("watering");
    if (groupedFilter === "note") return buckets.has("notes");
    const unreachable: never = groupedFilter;
    return unreachable;
  }
}
