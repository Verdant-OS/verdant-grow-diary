/**
 * TimelineUnloggedGap: the quiet line between two diary entries that are days
 * apart. Presenter only. Whether to show it, and its words, come from
 * `@/lib/timelineUnloggedGapRules`.
 */
import type { TimelineUnloggedGap as TimelineUnloggedGapView } from "@/lib/timelineUnloggedGapRules";

export default function TimelineUnloggedGap({ gap }: { gap: TimelineUnloggedGapView }) {
  return (
    <li
      data-testid="timeline-unlogged-gap"
      className="flex items-center gap-3 px-2 py-1 text-xs text-muted-foreground"
    >
      <span aria-hidden="true" className="h-px flex-1 bg-border/60" />
      <span>{gap.label}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-border/60" />
    </li>
  );
}
