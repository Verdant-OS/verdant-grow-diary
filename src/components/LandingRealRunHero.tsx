import { LANDING_REAL_RUN_HERO } from "@/constants/landingRealRunHeroCopy";

/**
 * Homepage hero panel: one photo and five recorded lines from one real
 * grow run.
 *
 * Presenter only. It renders fixed copy from
 * `src/constants/landingRealRunHeroCopy.ts` and reads no account, diary,
 * sensor table or network. The one climate chip prints its source label
 * ("manual reading") and the caption says the run is recorded, not live.
 * The photo sits below the hero CTAs, so it loads lazily and never competes
 * with the logo for the first paint.
 */
export default function LandingRealRunHero() {
  const run = LANDING_REAL_RUN_HERO;

  return (
    <figure
      data-testid="landing-real-run-hero"
      aria-labelledby="landing-real-run-hero-heading"
      className="mx-auto mt-6 max-w-2xl text-left sm:mt-10"
    >
      <div className="rounded-2xl border border-border/70 bg-card/40 p-4 shadow-sm sm:p-6">
        <img
          data-testid="landing-real-run-photo"
          src={run.photo.src}
          srcSet={run.photo.srcSet}
          sizes="(min-width: 672px) 624px, 100vw"
          width={run.photo.width}
          height={run.photo.height}
          alt={run.photo.alt}
          loading="lazy"
          decoding="async"
          className="aspect-video w-full rounded-xl object-cover"
        />
        <p className="mb-4 mt-2 text-xs text-muted-foreground">{run.photo.caption}</p>
        <p id="landing-real-run-hero-heading" className="font-display text-lg font-semibold">
          {run.heading}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{run.subheading}</p>
        <ol className="mt-3 divide-y divide-border/60 border-t border-border/60">
          {run.entries.map((entry) => (
            <li key={entry.id} data-testid="landing-real-run-entry" className="py-3 last:pb-0">
              <p className="text-xs text-muted-foreground">
                <time dateTime={entry.isoDate}>{entry.dateLabel}</time>
                {" · "}
                {entry.detailLabel}
              </p>
              <p className="mt-1 text-sm leading-6">{entry.text}</p>
              {entry.reading ? (
                <p
                  data-testid="landing-real-run-reading"
                  data-source={entry.reading.source}
                  className="mt-2 inline-block rounded-full border border-border/60 bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground"
                >
                  {entry.reading.text}
                  {" · "}
                  {entry.reading.sourceLabel}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      </div>
      <figcaption
        data-testid="landing-real-run-provenance"
        className="mt-2 text-center text-xs text-muted-foreground"
      >
        {run.provenance}
      </figcaption>
    </figure>
  );
}
