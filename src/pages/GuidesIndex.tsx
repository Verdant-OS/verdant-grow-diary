/**
 * GuidesIndex — public /guides hub page (the grower guide).
 *
 * Presenter only. No Supabase, no AI calls, no Action Queue writes,
 * no device control. Content comes from shared SEO content constants
 * so visible copy and FAQPage JSON-LD cannot drift.
 */
import { Link } from "@/lib/react-router-compat";
import BrandLogo from "@/components/BrandLogo";
import DiaryFaqLinkStatsPanel from "@/components/DiaryFaqLinkStatsPanel";
import { usePageSeo } from "@/hooks/usePageSeo";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { VERDANT_GROWER_GUIDE_FAQ, VERDANT_SEO_GUIDES } from "@/constants/verdantSeoContent";
import { PUBLIC_GROW_GUIDE_ARTICLES } from "@/lib/publicGrowGuideArticles";

const PAGE_TITLE = "Grower Guides: Diary, Lighting & Sensor Truth | Verdant";
const PAGE_DESCRIPTION =
  "Practical grower guides for plant timelines, grow-light distance, PPFD, DLI, source-labeled sensor data, VPD context, and cautious troubleshooting.";
const FEATURED_GUIDE_SLUGS = new Set([
  "cannabis-leaf-symptoms",
  "cannabis-grow-light-distance-and-schedule",
  "cannabis-light-stress-light-burn-bleaching-or-heat",
]);

export default function GuidesIndex() {
  usePageSeo({
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: "/guides",
  });

  return (
    <main data-testid="guides-index-page" className="min-h-screen bg-background text-foreground">
      <header className="px-6 py-5 flex items-center justify-between max-w-6xl mx-auto">
        <Link to="/" aria-label="Verdant Grow Diary home">
          <BrandLogo size="md" showText />
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link to="/" className="text-muted-foreground hover:text-foreground">
            Home
          </Link>
          <Link to="/pricing" className="text-muted-foreground hover:text-foreground">
            Pricing
          </Link>
        </nav>
      </header>

      <section className="px-6 pt-8 pb-12 max-w-3xl mx-auto">
        <p className="text-sm uppercase tracking-[0.2em] text-primary/80 font-medium">
          Grower Guide
        </p>
        <h1 className="mt-3 font-display text-3xl md:text-5xl font-bold tracking-tight">
          The Verdant grower guide
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Plant memory. Sensor truth. Grower-approved decisions. These guides explain how Verdant
          turns the gear you already own — AC Infinity, Spider Farmer, TrolMaster, EcoWitt, and more
          — into one plant timeline with source-labeled sensor snapshots and cautious AI support.
          Verdant suggests; the grower decides. Verdant cannot touch your equipment.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          New to a term like VPD, PPFD, or EC? Check the{" "}
          <Link to="/glossary" className="font-medium text-primary hover:underline">
            Cultivation glossary
          </Link>
          . For a specific variety, browse the{" "}
          <Link to="/cultivars" className="font-medium text-primary hover:underline">
            cultivar profiles
          </Link>
          .
        </p>
      </section>

      <section className="px-6 pb-16 max-w-3xl mx-auto">
        <h2 className="font-display text-2xl font-semibold mb-6">Start here</h2>
        <div className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
            Evidence-first symptom checks
          </p>
          <h3 className="mt-2 font-display text-xl font-semibold">
            Record the visible sign before naming a cause
          </h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Compare yellowing, spots or lesions, and burnt or crispy tips against the plant's
            environment, watering, feeding, and lighting history. One photo is not a diagnosis.
          </p>
          <Link
            to="/guides/cannabis-leaf-symptoms"
            className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline"
          >
            Open the cannabis symptom hub
          </Link>
        </div>
        <div className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
            Indoor lighting decisions
          </p>
          <h3 className="mt-2 font-display text-xl font-semibold">
            Measure the light, then compare the plant response
          </h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Start with distance, PPFD, DLI, and schedule. If exposed growth changes, use the
            troubleshooting flow to compare excess light, bleaching, heat, and look-alikes without
            treating one photo as a diagnosis.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
            <Link
              to="/guides/cannabis-grow-light-distance-and-schedule"
              className="text-primary hover:underline"
            >
              Grow-light distance and schedule
            </Link>
            <Link
              to="/guides/cannabis-light-stress-light-burn-bleaching-or-heat"
              className="text-primary hover:underline"
            >
              Light-stress troubleshooting
            </Link>
          </div>
        </div>
        <div className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
            Free local planning toolkit
          </p>
          <h3 className="mt-2 font-display text-xl font-semibold">
            Nutrients, grow lights, and true cycle costs
          </h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Scale a working-reservoir recipe, estimate canopy light from PPF, and price actual
            equipment draw and dried saleable harvest weight. Inputs stay in your browser.
          </p>
          <Link
            to="/tools/grow-help-toolkit"
            className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline"
          >
            Open the Grow Help Toolkit
          </Link>
        </div>
        <div className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
            Free grow-room tool
          </p>
          <h3 className="mt-2 font-display text-xl font-semibold">
            Stage-aware air VPD calculator
          </h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Calculate air VPD from manual temperature and humidity inputs. Nothing is uploaded,
            saved, or treated as live telemetry.
          </p>
          <Link
            to="/tools/vpd-calculator"
            className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline"
          >
            Open the free VPD calculator
          </Link>
        </div>
        <ul className="space-y-4">
          {VERDANT_SEO_GUIDES.filter((g) => !FEATURED_GUIDE_SLUGS.has(g.slug)).map((g) => (
            <li
              key={g.slug}
              className="rounded-lg border border-border/60 p-4 hover:border-primary/40 transition-colors"
            >
              <Link to={`/guides/${g.slug}`} className="block">
                <h3 className="font-semibold text-lg">{g.h1}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{g.description}</p>
              </Link>
            </li>
          ))}
          <li className="rounded-lg border border-border/60 p-4 hover:border-primary/40 transition-colors">
            <Link to="/guides/athena-feed-chart-log" className="block">
              <h3 className="font-semibold text-lg">Athena Feed Chart Log (Planned vs Actual)</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Log what you actually fed against the Athena Pro Line or Blended chart. Planned
                amounts stay blank until you copy them from the official schedule.
              </p>
            </Link>
          </li>
          <li className="rounded-lg border border-border/60 p-4 hover:border-primary/40 transition-colors">
            <Link to="/guides/grow-stage-care-guide" className="block">
              <h3 className="font-semibold text-lg">
                Grow-stage care guide: seedling, veg, and flower checklists
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                A searchable checklist for watering, nutrients, environment, and harvest tasks
                across each grow stage.
              </p>
            </Link>
          </li>
          {PUBLIC_GROW_GUIDE_ARTICLES.map((g) => (
            <li
              key={g.slug}
              className="rounded-lg border border-border/60 p-4 hover:border-primary/40 transition-colors"
            >
              <Link to={g.path} className="block">
                <h3 className="font-semibold text-lg">{g.h1}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{g.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="px-6 pb-20 max-w-3xl mx-auto">
        <h2 className="font-display text-2xl font-semibold mb-6">Common grower questions</h2>
        <Accordion type="single" collapsible className="w-full">
          {VERDANT_GROWER_GUIDE_FAQ.map((entry, i) => (
            <AccordionItem key={entry.question} value={`faq-${i}`}>
              <AccordionTrigger className="text-left">{entry.question}</AccordionTrigger>
              <AccordionContent>{entry.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <p className="mt-8 text-sm text-muted-foreground">
          Ready to start? See{" "}
          <Link to="/" className="underline hover:text-foreground">
            what Verdant does
          </Link>
          , or compare{" "}
          <Link to="/pricing" className="underline hover:text-foreground">
            Verdant plans
          </Link>
          .
        </p>
        <DiaryFaqLinkStatsPanel className="mt-10" />
      </section>
    </main>
  );
}
