/**
 * TimelineUnloggedGap: the quiet line between two diary entries that are days
 * apart, with a small way to add a note. Presenter only. Whether to show it,
 * and its words, come from `@/lib/timelineUnloggedGapRules`. "Add note" only
 * opens the existing Quick Log; nothing is written until the grower saves.
 */
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";
import {
  timelineUnloggedGapNoteDetail,
  type TimelineUnloggedGap as TimelineUnloggedGapView,
} from "@/lib/timelineUnloggedGapRules";

export default function TimelineUnloggedGap({
  gap,
  plantId = null,
}: {
  gap: TimelineUnloggedGapView;
  /** The plant the list is limited to, so the note starts on that plant. */
  plantId?: string | null;
}) {
  const addNote = () =>
    window.dispatchEvent(
      new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
        detail: timelineUnloggedGapNoteDetail(plantId),
      }),
    );
  return (
    <li className="flex items-center gap-3 px-2 text-xs text-muted-foreground">
      <span aria-hidden="true" className="h-px flex-1 bg-border/60" />
      {/* Marks the line's words only, so the button is not read as part of them. */}
      <span data-testid="timeline-unlogged-gap">
        <span data-testid="timeline-unlogged-gap-label">{gap.label}</span>
      </span>
      <button
        type="button"
        onClick={addNote}
        aria-label={`Add note, ${gap.label}`}
        data-testid="timeline-unlogged-gap-add-note"
        className="min-h-11 shrink-0 rounded-sm px-1 underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span aria-hidden="true">+ </span>Add note
      </button>
      <span aria-hidden="true" className="h-px flex-1 bg-border/60" />
    </li>
  );
}
