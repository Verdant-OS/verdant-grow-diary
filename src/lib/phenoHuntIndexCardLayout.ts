/**
 * Phone layout for the Pheno Hunts index cards (#3178).
 *
 * A bare `grid` with no template uses an `auto` column. That column's minimum
 * is the card's max-content: the summary line does not wrap, and `p-4`
 * (32px) around a ~390px line measures 422px in a 393px viewport.
 *
 * `grid-cols-1` is `minmax(0, 1fr)`, so the track can sit inside the shell.
 * `min-w-0` lets the flex row shrink with that track. `break-words` wraps a
 * long token. Overflow is not clipped on a parent.
 *
 * Pure. No React, no clock.
 */
export class PhenoHuntIndexCardLayout {
  static listGridClass(): string {
    return "grid grid-cols-1 gap-3 sm:grid-cols-2";
  }

  static cardLinkClass(): string {
    return [
      "group flex h-full min-w-0 w-full items-center justify-between gap-4",
      "rounded-3xl border border-border/60 bg-card/65 p-4 shadow-card",
      "transition-all hover:-translate-y-0.5 hover:border-primary/35 hover:bg-card hover:shadow-elevated",
      "sm:p-5",
    ].join(" ");
  }

  static summaryClass(): string {
    return "mt-1 break-words text-xs leading-relaxed text-muted-foreground";
  }
}
