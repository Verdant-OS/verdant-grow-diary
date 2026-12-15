/**
 * Shared Timeline memory chip. The tent page wraps the grouped Quick Log
 * section and Timeline memory so one chip filters both lists. The grouped
 * section's Water / Note / Environment buttons write this same state.
 * Choosing a chip clears the grouped button. Show all clears both.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { QuickLogGroupedTimelineFilter } from "@/lib/quickLogGroupedTimelineFilterViewModel";
import { type TimelineFilterKey } from "@/lib/timelineFilterRules";
import { TIMELINE_FILTER_RESET_KEY } from "@/lib/timelineFilterViewModel";

interface TimelineMemoryFilterValue {
  filter: TimelineFilterKey;
  setFilter: (filter: TimelineFilterKey) => void;
  groupedFilter: QuickLogGroupedTimelineFilter;
  setGroupedFilter: (filter: QuickLogGroupedTimelineFilter) => void;
}

const TimelineMemoryFilterContext = createContext<TimelineMemoryFilterValue | null>(null);

const GROUPED_TO_TIMELINE: Partial<Record<QuickLogGroupedTimelineFilter, TimelineFilterKey>> = {
  all: "all",
  water: "watering",
  note: "notes",
};

export function TimelineMemoryFilterProvider({ children }: { children: ReactNode }) {
  const [filter, setFilterState] = useState<TimelineFilterKey>(TIMELINE_FILTER_RESET_KEY);
  const [groupedFilter, setGroupedState] = useState<QuickLogGroupedTimelineFilter>("all");
  const value = useMemo<TimelineMemoryFilterValue>(
    () => ({
      filter,
      groupedFilter,
      setFilter: (next) => {
        setFilterState(next);
        setGroupedState("all");
      },
      setGroupedFilter: (next) => {
        setGroupedState(next);
        const mapped = GROUPED_TO_TIMELINE[next];
        if (mapped) setFilterState(mapped);
      },
    }),
    [filter, groupedFilter],
  );
  return (
    <TimelineMemoryFilterContext.Provider value={value}>
      {children}
    </TimelineMemoryFilterContext.Provider>
  );
}

export function useTimelineMemoryFilter(): TimelineMemoryFilterValue | null {
  return useContext(TimelineMemoryFilterContext);
}
