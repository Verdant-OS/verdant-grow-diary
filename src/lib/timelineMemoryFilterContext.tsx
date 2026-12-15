/**
 * Shared Timeline memory chip. The tent page wraps the grouped Quick Log
 * section and Timeline memory so one chip filters both lists.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { type TimelineFilterKey } from "@/lib/timelineFilterRules";
import { TIMELINE_FILTER_RESET_KEY } from "@/lib/timelineFilterViewModel";

interface TimelineMemoryFilterValue {
  filter: TimelineFilterKey;
  setFilter: (filter: TimelineFilterKey) => void;
}

const TimelineMemoryFilterContext = createContext<TimelineMemoryFilterValue | null>(null);

export function TimelineMemoryFilterProvider({ children }: { children: ReactNode }) {
  const [filter, setFilter] = useState<TimelineFilterKey>(TIMELINE_FILTER_RESET_KEY);
  const value = useMemo(() => ({ filter, setFilter }), [filter]);
  return (
    <TimelineMemoryFilterContext.Provider value={value}>
      {children}
    </TimelineMemoryFilterContext.Provider>
  );
}

export function useTimelineMemoryFilter(): TimelineMemoryFilterValue | null {
  return useContext(TimelineMemoryFilterContext);
}
