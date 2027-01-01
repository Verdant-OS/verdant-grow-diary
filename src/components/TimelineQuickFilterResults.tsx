import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  TIMELINE_QUICK_FILTER_CLEAR_LABEL,
  TIMELINE_QUICK_FILTER_EMPTY_DESC,
  TIMELINE_QUICK_FILTER_EMPTY_LOADED_DESC,
  TIMELINE_QUICK_FILTER_EMPTY_TITLE,
  TIMELINE_QUICK_FILTER_LOAD_OLDER_ERROR,
  TIMELINE_QUICK_FILTER_LOAD_OLDER_LABEL,
  TIMELINE_QUICK_FILTER_LOADING_OLDER_LABEL,
  TIMELINE_QUICK_FILTER_OLDER_LOADABLE,
  TIMELINE_QUICK_FILTER_OLDER_UNKNOWN,
  TIMELINE_QUICK_FILTER_OTHER_FILTERS,
} from "@/constants/timelineQuickFilterCopy";
import { formatTimelineEntryTimestamp } from "@/lib/timelineEntryTimestampFormat";
import type {
  TimelineOlderLogsState,
  TimelineQuickFilterResultItem,
} from "@/lib/timelineQuickFilterRules";

const COLLAPSED_ROWS = 3;

function ago(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : formatDistanceToNow(date, { addSuffix: true });
}

/** "Feeding · Nov 17, 2026, 03:20 PM (5 weeks ago) · SG-1" */
function headline(item: TimelineQuickFilterResultItem, withAge: boolean): string {
  const age = withAge ? ago(item.entryAt) : "";
  return [
    item.typeLabel,
    `${formatTimelineEntryTimestamp(item.entryAt)}${age ? ` (${age})` : ""}`,
    item.target,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The logs a quick filter pill found, newest first, right under the pills, so
 * "when did I last feed?" is answered without scrolling. Presenter only.
 */
export default function TimelineQuickFilterResults({
  items,
  wholeTentItem,
  olderLogs,
  otherFiltersActive,
  loadingOlder,
  loadOlderFailed,
  canOpenPhoto,
  onOpenPhoto,
  onClear,
  onLoadOlder,
}: {
  items: readonly TimelineQuickFilterResultItem[];
  /** Newest matching log saved for the picked plant's whole tent, if any. */
  wholeTentItem: TimelineQuickFilterResultItem | null;
  olderLogs: TimelineOlderLogsState;
  otherFiltersActive: boolean;
  loadingOlder: boolean;
  loadOlderFailed: boolean;
  canOpenPhoto: (id: string) => boolean;
  onOpenPhoto: (id: string) => void;
  onClear: () => void;
  onLoadOlder: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? items : items.slice(0, COLLAPSED_ROWS);
  const empty = items.length === 0;
  return (
    <section
      aria-label="Filtered logs"
      data-testid="timeline-quick-filter-results"
      className="mb-4 min-w-0 space-y-2 rounded-2xl border border-border/40 bg-secondary/20 p-3"
    >
      <p className="text-sm font-medium" role="status" data-testid="timeline-quick-filter-count">
        {empty
          ? TIMELINE_QUICK_FILTER_EMPTY_TITLE
          : `${items.length} matching ${items.length === 1 ? "log" : "logs"}${
              olderLogs === "none" ? "" : " loaded"
            }, newest first`}
      </p>
      {empty && (
        <p className="text-xs text-muted-foreground">
          {olderLogs === "none"
            ? TIMELINE_QUICK_FILTER_EMPTY_DESC
            : TIMELINE_QUICK_FILTER_EMPTY_LOADED_DESC}
        </p>
      )}
      {!empty && (
        <ul className="divide-y divide-border/40">
          {shown.map((item, index) => (
            <li
              key={item.id}
              data-testid="timeline-quick-filter-item"
              className="flex min-w-0 items-start justify-between gap-3 py-2"
            >
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{headline(item, index === 0)}</p>
                {item.note && (
                  <p className="line-clamp-2 break-words text-xs text-muted-foreground">
                    {`“${item.note}”`}
                  </p>
                )}
              </div>
              {canOpenPhoto(item.id) && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 shrink-0"
                  aria-label={`View photo from ${formatTimelineEntryTimestamp(item.entryAt)}`}
                  onClick={() => onOpenPhoto(item.id)}
                >
                  View photo
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {items.length > COLLAPSED_ROWS && (
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          aria-expanded={expanded}
          data-testid="timeline-quick-filter-toggle"
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? "Show fewer" : `Show all ${items.length}`}
        </Button>
      )}
      {wholeTentItem && (
        <p className="text-xs text-muted-foreground" data-testid="timeline-quick-filter-whole-tent">
          {`Logs saved for the whole tent aren't counted for one plant. The newest one here: ${
            wholeTentItem.typeLabel
          }, ${formatTimelineEntryTimestamp(wholeTentItem.entryAt)}.`}
        </p>
      )}
      {otherFiltersActive && (
        <p className="text-xs text-muted-foreground">{TIMELINE_QUICK_FILTER_OTHER_FILTERS}</p>
      )}
      {olderLogs !== "none" && (
        <p className="text-xs text-muted-foreground" data-testid="timeline-quick-filter-older">
          {olderLogs === "loadable"
            ? TIMELINE_QUICK_FILTER_OLDER_LOADABLE
            : TIMELINE_QUICK_FILTER_OLDER_UNKNOWN}
        </p>
      )}
      {loadOlderFailed && (
        <p className="text-xs text-foreground" role="alert">
          {TIMELINE_QUICK_FILTER_LOAD_OLDER_ERROR}
        </p>
      )}
      {(empty || olderLogs === "loadable") && (
        <div className="flex flex-wrap gap-2">
          {empty && (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              data-testid="timeline-quick-filter-clear"
              onClick={onClear}
            >
              {TIMELINE_QUICK_FILTER_CLEAR_LABEL}
            </Button>
          )}
          {olderLogs === "loadable" && (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              data-testid="timeline-quick-filter-load-older"
              disabled={loadingOlder}
              onClick={onLoadOlder}
            >
              {loadingOlder
                ? TIMELINE_QUICK_FILTER_LOADING_OLDER_LABEL
                : TIMELINE_QUICK_FILTER_LOAD_OLDER_LABEL}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
