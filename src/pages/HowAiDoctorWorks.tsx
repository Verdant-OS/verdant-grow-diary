/**
 * HowAiDoctorWorks — public /how-ai-doctor-works SEO page.
 *
 * Presenter only. Explains AI Plant Check as an evidence-aware,
 * cautious, grower-approved advisor. No Supabase, no AI calls, no
 * Action Queue writes, no device control. Copy is source-labeled and
 * avoids forbidden automation / device-control language.
 * The route slug stays /how-ai-doctor-works.
 */
import { Link } from "@/lib/react-router-compat";
import BrandLogo from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { usePageSeo } from "@/hooks/usePageSeo";
import {
  AI_DOCTOR_MISSING_INFO_EXAMPLES,
  AI_DOCTOR_OUTPUT_FIELDS,
  HOW_AI_DOCTOR_WORKS_PAGE_COPY,
  HOW_AI_DOCTOR_WORKS_PATH,
  HOW_AI_DOCTOR_WORKS_SEO,
} from "@/constants/howAiDoctorWorksCopy";

export {
  AI_DOCTOR_MISSING_INFO_EXAMPLES,
  AI_DOCTOR_OUTPUT_FIELDS,
  HOW_AI_DOCTOR_WORKS_PATH,
} from "@/constants/howAiDoctorWorksCopy";

const copy = HOW_AI_DOCTOR_WORKS_PAGE_COPY;

export default function HowAiDoctorWorks() {
  usePageSeo({
    title: HOW_AI_DOCTOR_WORKS_SEO.title,
    description: HOW_AI_DOCTOR_WORKS_SEO.description,
    path: HOW_AI_DOCTOR_WORKS_PATH,
  });

  return (
    <main
      data-testid="how-ai-doctor-works-page"
      className="min-h-screen bg-background text-foreground"
    >
      <header className="px-6 py-5 flex items-center justify-between max-w-6xl mx-auto">
        <Link to="/" aria-label="Verdant Grow Diary home">
          <BrandLogo size="md" showText />
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link to="/guides" className="text-muted-foreground hover:text-foreground">
            Grower guides
          </Link>
          <Link to="/pricing" className="text-muted-foreground hover:text-foreground">
            Pricing
          </Link>
        </nav>
      </header>

      <article className="px-6 pt-6 pb-16 max-w-3xl mx-auto">
        <p className="text-xs uppercase tracking-[0.18em] text-primary/80 font-medium">
          {copy.eyebrow}
        </p>
        <h1 className="mt-3 font-display text-3xl md:text-4xl font-bold tracking-tight leading-tight">
          {copy.h1}
        </h1>
        <p className="mt-3 text-base text-foreground" data-testid="ai-plant-check-health-boundary">
          {copy.healthBoundary}
        </p>
        <p className="mt-5 text-lg text-muted-foreground">{copy.lede}</p>

        <section className="mt-10">
          <h2 className="font-display text-xl md:text-2xl font-semibold">{copy.evidenceHeading}</h2>
          <div className="mt-3 space-y-3 text-base text-foreground/90">
            {copy.evidenceParagraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-xl md:text-2xl font-semibold">{copy.contractHeading}</h2>
          <p className="mt-3 text-base text-foreground/90">{copy.contractIntro}</p>
          <ol
            data-testid="ai-doctor-output-fields"
            className="mt-5 space-y-4 list-decimal list-inside"
          >
            {AI_DOCTOR_OUTPUT_FIELDS.map((field) => (
              <li key={field.title} className="text-base">
                <span className="font-semibold">{field.title}.</span>{" "}
                <span className="text-foreground/90">{field.body}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-xl md:text-2xl font-semibold">{copy.missingHeading}</h2>
          <p className="mt-3 text-base text-foreground/90">{copy.missingIntro}</p>
          <ul
            data-testid="ai-doctor-missing-info-examples"
            className="mt-4 space-y-2 list-disc list-inside text-base text-foreground/90"
          >
            {AI_DOCTOR_MISSING_INFO_EXAMPLES.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-4 text-base text-foreground/90">{copy.missingClose}</p>
        </section>

        <section
          data-testid="grower-approved-decisions"
          className="mt-12 rounded-lg border border-border/60 p-5"
        >
          <h2 className="font-display text-xl md:text-2xl font-semibold">
            {copy.decisionsHeading}
          </h2>
          <div className="mt-3 space-y-3 text-base text-foreground/90">
            {copy.decisionsParagraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            <p className="text-sm text-muted-foreground">{copy.tagline}</p>
            <p className="text-sm text-muted-foreground">
              {/* A full page load: a client navigation would carry this page's Cloudflare
                  beacon onto a page that promises "No analytics." (#3157). */}
              <a href="/creator-beta" className="font-medium text-primary hover:underline">
                Read the Creator & Breeder Beta walkthrough
              </a>
              . A written walkthrough of the controlled beta; access is granted after a short
              walkthrough.
            </p>
          </div>
        </section>

        <section className="mt-12 rounded-lg border border-border/60 p-5">
          <h2 className="font-display text-lg font-semibold">{copy.keepExploringHeading}</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/ai-doctor-readiness-check">
              <Button size="sm">Check your context</Button>
            </Link>
            <Link to="/guides">
              <Button variant="outline" size="sm">
                Read the grower guides
              </Button>
            </Link>
            <Link to="/">
              <Button variant="outline" size="sm">
                See how Verdant works
              </Button>
            </Link>
            <Link to="/pricing">
              <Button variant="outline" size="sm">
                Compare Free and Pro
              </Button>
            </Link>
          </div>
        </section>
      </article>
    </main>
  );
}
