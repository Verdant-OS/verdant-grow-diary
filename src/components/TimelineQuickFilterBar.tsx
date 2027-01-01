import { cn } from "@/lib/utils";
import {
  TIMELINE_QUICK_FILTER_GROUP_LABEL,
  TIMELINE_QUICK_FILTER_LABELS,
} from "@/constants/timelineQuickFilterCopy";
import type {
  TimelinePlantPill,
  TimelineQuickFilterCategory,
} from "@/lib/timelineQuickFilterRules";

const CATEGORIES = ["photo", "waterfeed", "issue"] as const;

function Pill({
  active,
  label,
  onClick,
  testId,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  testId: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`Show ${label}`}
      data-testid={testId}
      className={cn(
        "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-4 text-sm font-medium transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border/50 bg-secondary/50 text-foreground hover:bg-secondary",
      )}
    >
      {label}
    </button>
  );
}

/**
 * One row of one-tap filters under the Timeline header. Presenter only: the
 * page owns the filter state and shares it with the detailed filters below.
 * The row scrolls sideways inside itself, so it never widens the page.
 */
export default function TimelineQuickFilterBar({
  category,
  selectedPlantId,
  plants,
  allActive,
  onSelectAll,
  onSelectCategory,
  onSelectPlant,
}: {
  category: TimelineQuickFilterCategory | null;
  selectedPlantId: string | null;
  plants: readonly TimelinePlantPill[];
  allActive: boolean;
  onSelectAll: () => void;
  /** Tapping the active pill again turns it off ("all"). */
  onSelectCategory: (category: TimelineQuickFilterCategory) => void;
  /** Tapping the active plant again turns it off (null). */
  onSelectPlant: (plantId: string | null) => void;
}) {
  return (
    <div
      role="group"
      aria-label={TIMELINE_QUICK_FILTER_GROUP_LABEL}
      data-testid="timeline-quick-filter-bar"
      className="mb-3 flex w-full min-w-0 max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-1 scrollbar-thin"
    >
      <Pill
        active={allActive}
        label={TIMELINE_QUICK_FILTER_LABELS.all}
        onClick={onSelectAll}
        testId="timeline-quick-filter-all"
      />
      {CATEGORIES.map((value) => (
        <Pill
          key={value}
          active={category === value}
          label={TIMELINE_QUICK_FILTER_LABELS[value]}
          onClick={() => onSelectCategory(category === value ? "all" : value)}
          testId={`timeline-quick-filter-${value}`}
        />
      ))}
      {plants.map((plant) => (
        <Pill
          key={plant.id}
          active={selectedPlantId === plant.id}
          label={plant.label}
          onClick={() => onSelectPlant(selectedPlantId === plant.id ? null : plant.id)}
          testId={`timeline-quick-filter-plant-${plant.id}`}
        />
      ))}
    </div>
  );
}
