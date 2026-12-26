import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "@/lib/react-router-compat";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useAuth } from "@/store/auth";
import BrandLogo from "@/components/BrandLogo";
import LeadCaptureForm from "@/components/LeadCaptureForm";
import LandingAuthedOnboardingBridge from "@/components/LandingAuthedOnboardingBridge";
import LandingRealRunHero from "@/components/LandingRealRunHero";
import PublicOneTentTour from "@/components/PublicOneTentTour";
import { usePageSeo } from "@/hooks/usePageSeo";
import {
  VERDANT_HERO,
  VERDANT_VALUE_DRIVERS,
  VERDANT_TRUST,
} from "@/constants/verdantPositioningCopy";
import { VERDANT_SEO_LANDING_SECTIONS, VERDANT_LANDING_FAQ } from "@/constants/verdantSeoCopy";
import {
  HOMEPAGE_DISCOVERY_LINKS,
  HOMEPAGE_DISCOVERY_NAV_LABEL,
} from "@/constants/homepageDiscoveryLinks";
import { HOMEPAGE_SOFTWARE_ONLY_FOOTER } from "@/lib/homepageMerchantCopyRules";
import { buildFaqPageJsonLd, safeJsonLdStringify } from "@/lib/seoStructuredData";
import { trackPricingEvent } from "@/lib/pricingAnalytics";
import {
  buildAttributedPricingPath,
  resolvePaidAcquisitionSource,
} from "@/lib/paidAcquisitionAttributionRules";
import { buildAttributedSignupPath } from "@/lib/signupAcquisitionRules";
import { ATTRIBUTED_MARKETING_SIGNUP_CTA_ENABLED } from "@/lib/signupAttributionCtaReadinessRules";
import { resolveKnownRouteReturnTo } from "@/lib/authRedirectRules";

/**
 * Public landing page for https://verdantgrowdiary.com.
 *
 * This page is intentionally read-only marketing copy. It does NOT:
 *  - read or render any authenticated dashboard data (no grows, plants,
 *    tents, sensors, alerts, or action_queue queries),
 *  - call Supabase with user-scoped data queries,
 *  - expose private dashboard internals,
 *  - display any live metrics, account sensor values, or AI Coach output,
 *  - introduce any write path.
 *
 * Copy lives in `src/constants/verdantPositioningCopy.ts`. This file is a
 * presenter only.
 *
 * The hero's real-run panel (`LandingRealRunHero`) is fixed copy from
 * `src/constants/landingRealRunHeroCopy.ts`: recorded lines from one real
 * run, with its one climate chip labeled as a manual reading. It reads no
 * account and nothing on it is live.
 */
export interface LandingProps {
  canonicalPath?: "/";
  /**
   * Defers the automatic acquisition page-view until an auth-gated caller has
   * conclusively resolved to signed out. Direct public routes track by default.
   */
  trackPageView?: boolean;
}

export default function Landing({ canonicalPath = "/", trackPageView = true }: LandingProps) {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const acquisitionSource = resolvePaidAcquisitionSource(searchParams) ?? "landing_page";
  const pricingPath = useMemo(
    () => buildAttributedPricingPath({ source: acquisitionSource }),
    [acquisitionSource],
  );
  // Deep-link return-to: AppShell bounces signed-out visits to
  // /welcome?redirectTo=<intended path>. Forward it (manifest-validated,
  // never a raw query value) to /auth so sign-in or signup can restore the
  // bookmark.
  const returnTo = useMemo(
    () => resolveKnownRouteReturnTo(searchParams.get("redirectTo")),
    [searchParams],
  );
  // Attributed marketing CTAs stay behind the failure-safe attribution guard
  // contract (CI + ATTRIBUTED_MARKETING_SIGNUP_CTA_ENABLED). When the flag is
  // off, hand off to bare /auth signup so a missing analytics table cannot be
  // reached via allowlisted UTM rewrite.
  const signupPath = useMemo(() => {
    if (!ATTRIBUTED_MARKETING_SIGNUP_CTA_ENABLED) {
      const params = new URLSearchParams();
      params.set("mode", "signup");
      if (returnTo) params.set("redirectTo", returnTo);
      return `/auth?${params.toString()}`;
    }
    return buildAttributedSignupPath({ source: acquisitionSource, redirectTo: returnTo });
  }, [acquisitionSource, returnTo]);
  const signInPath = returnTo ? `/auth?redirectTo=${encodeURIComponent(returnTo)}` : "/auth";

  usePageSeo({
    title: "Grow Diary & Grow Room Tracking App | Verdant Grow Diary",
    description:
      "See what changed in your grow and decide what to do next. Verdant turns logs, photos, and sensor readings from the gear you already own into one plant timeline.",
    path: canonicalPath,
  });

  // FAQPage JSON-LD — must mirror the visible FAQ below (same source constant).
  useEffect(() => {
    const faq = buildFaqPageJsonLd({
      pageUrl: `https://verdantgrowdiary.com${canonicalPath}`,
      questions: VERDANT_LANDING_FAQ,
    });
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.setAttribute("data-page-ldjson", "landing-faq");
    s.text = safeJsonLdStringify(faq);
    document.head.appendChild(s);
    return () => {
      s.remove();
    };
  }, [canonicalPath]);

  useEffect(() => {
    if (!trackPageView) return;
    trackPricingEvent("landing_page_view", { source: acquisitionSource });
  }, [acquisitionSource, trackPageView]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main" className="skip-to-main">
        Skip to main content
      </a>
      <header className="px-6 py-5 flex items-center justify-between max-w-6xl mx-auto">
        <BrandLogo size="md" showText decorative />
        <nav aria-label="Primary" className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="min-h-11">
            <Link
              to={pricingPath}
              data-testid="landing-pricing-cta-header"
              onClick={() =>
                trackPricingEvent("landing_pricing_cta_clicked", {
                  source: "header",
                  item: acquisitionSource,
                })
              }
            >
              Pricing
            </Link>
          </Button>
          {user ? (
            <Button asChild variant="outline" size="sm" className="min-h-11">
              <Link to="/">Open dashboard</Link>
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm" className="min-h-11">
              <Link to={signInPath} data-testid="landing-signin-cta-header">
                Sign in
              </Link>
            </Button>
          )}
        </nav>
      </header>

      <main id="main" tabIndex={-1}>
        {/* Hero. Below sm the stack is shorter so the three CTAs clear the
          fixed consent banner on a 390×844 first paint. sm+ keeps the
          previous spacing. */}
        <section className="mx-auto max-w-5xl px-6 pb-12 pt-4 text-center sm:pb-16 sm:pt-10">
          <div className="mb-3 flex justify-center sm:mb-6 max-sm:[&_img]:!h-[5.5rem] max-sm:[&_img]:!w-[5.5rem]">
            <BrandLogo size="hero" decorative />
          </div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-primary/80 sm:text-sm sm:tracking-[0.2em]">
            {VERDANT_HERO.eyebrow}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight sm:mt-4 sm:text-4xl md:text-6xl">
            When a plant looks off, <span className="block text-primary">see what changed.</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-tight text-muted-foreground sm:mt-6 sm:text-base sm:leading-relaxed md:text-lg">
            {VERDANT_HERO.subheadline}
          </p>
          <p className="mt-2 text-sm font-medium leading-snug text-foreground/80 sm:mt-3 sm:leading-normal md:text-base">
            {VERDANT_HERO.tagline}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:mt-8 sm:gap-3">
            {user ? (
              <Button asChild size="lg" className="font-semibold">
                <Link to="/">Open dashboard</Link>
              </Button>
            ) : (
              <Button asChild size="lg" className="font-semibold">
                <Link
                  to={signupPath}
                  data-testid="landing-signup-cta-hero"
                  onClick={() =>
                    trackPricingEvent("landing_signup_cta_clicked", {
                      source: "hero",
                      item: acquisitionSource,
                    })
                  }
                >
                  {VERDANT_HERO.primaryCtaLabel}
                </Link>
              </Button>
            )}
            <Button asChild size="lg" variant="outline" className="font-semibold">
              <Link
                to={pricingPath}
                data-testid="landing-pricing-cta-hero"
                onClick={() =>
                  trackPricingEvent("landing_pricing_cta_clicked", {
                    source: "hero",
                    item: acquisitionSource,
                  })
                }
              >
                {VERDANT_HERO.pricingCtaLabel}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a
                href="#loop"
                data-testid="landing-loop-cta-hero"
                onClick={() =>
                  trackPricingEvent("landing_loop_opened", {
                    source: "hero",
                    item: acquisitionSource,
                  })
                }
              >
                {VERDANT_HERO.secondaryCtaLabel}
              </a>
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground sm:mt-6">{VERDANT_HERO.safetyLine}</p>
          {/* A real run, after the CTAs so they stay first on a phone's first paint. */}
          <LandingRealRunHero />
          {user && <LandingAuthedOnboardingBridge />}
        </section>

        <PublicOneTentTour
          hasAccount={Boolean(user)}
          acquisitionSource={acquisitionSource}
          redirectTo={returnTo}
        />

        {/* Value drivers */}
        <section id="features" className="px-6 py-14 max-w-5xl mx-auto">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-center mb-3">
            Why growers use Verdant
          </h2>
          <p className="text-center text-muted-foreground max-w-2xl mx-auto mb-10">
            A Grow OS for serious growers who already own hardware and do not want another
            controller.
          </p>
          <div className="grid gap-6 md:grid-cols-2">
            {VERDANT_VALUE_DRIVERS.map((card) => (
              <FeatureCard key={card.title} title={card.title} body={card.body} />
            ))}
          </div>
        </section>

        {/* SEO landing sections — grower-intent keyword clusters. */}
        <section
          id="seo-sections"
          aria-label="What Verdant does for growers"
          className="px-6 py-14 max-w-5xl mx-auto space-y-10"
        >
          {VERDANT_SEO_LANDING_SECTIONS.map((section) => (
            <article
              key={section.id}
              id={section.id}
              className="rounded-xl border border-border/50 bg-card/40 backdrop-blur p-6"
            >
              <h2 className="font-display text-2xl md:text-3xl font-semibold">{section.heading}</h2>
              <p className="mt-3 text-sm md:text-base text-muted-foreground leading-relaxed">
                {section.body}
              </p>
            </article>
          ))}
        </section>

        {/* Visible FAQ — mirrored 1:1 into FAQPage JSON-LD above. */}
        <section
          id="faq"
          aria-label="Frequently asked questions about Verdant"
          className="px-6 py-14 max-w-3xl mx-auto"
        >
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-center mb-6">
            Grow diary & sensor FAQ
          </h2>
          <Accordion type="single" collapsible className="w-full">
            {VERDANT_LANDING_FAQ.map((entry, i) => (
              <AccordionItem key={entry.question} value={`landing-faq-${i}`}>
                <AccordionTrigger>{entry.question}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  {entry.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* Legacy anchor tokens preserved for downstream tests/consumers.
          These are the human-facing categories the loop delivers on. */}
        <section className="sr-only" aria-hidden="true">
          <ul>
            <li>Grow logs</li>
            <li>Plant and tent tracking</li>
            <li>Sensor-aware dashboard — for safer insight, never blind automation</li>
            <li>Environment alerts</li>
            <li>AI Plant Check — cautious, evidence-based</li>
            <li>Approval-required Action Queue</li>
          </ul>
        </section>

        {/* Trust / safety */}
        <section className="px-6 py-14 max-w-3xl mx-auto">
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6 md:p-8">
            <h2 className="font-display text-2xl md:text-3xl font-semibold">
              {VERDANT_TRUST.heading}
            </h2>
            <p className="mt-4 text-sm md:text-base text-muted-foreground leading-relaxed">
              {VERDANT_TRUST.body}
            </p>
            <ul className="mt-5 space-y-2 text-sm md:text-base text-muted-foreground">
              {VERDANT_TRUST.bullets.map((b) => (
                <li key={b}>· {b}</li>
              ))}
            </ul>
            <p className="mt-5 text-xs text-muted-foreground">
              No blind automation. The grower stays in control. Verdant cannot touch your equipment.
            </p>
          </div>
        </section>

        {/* Public first-value utility */}
        <section className="px-6 py-14 max-w-3xl mx-auto" data-testid="landing-context-check">
          <div className="rounded-2xl border border-border/70 bg-card p-6 text-center md:p-8">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary/80">
              Free 60-second check
            </p>
            <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
              Is your grow context ready for AI Plant Check?
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
              Check plant stage, medium, pot size, recent care, photos, sensors, grow targets, and
              plant history. Nothing is uploaded, and the result never pretends to diagnose a plant.
            </p>
            <Button asChild size="lg" variant="outline" className="mt-6">
              <Link to="/ai-doctor-readiness-check" data-testid="landing-context-check-cta">
                Check my context
              </Link>
            </Button>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-6 py-16 max-w-3xl mx-auto text-center">
          <h2 className="font-display text-2xl md:text-3xl font-semibold">
            Start with your real grow
          </h2>
          <p className="mt-3 text-muted-foreground">
            Create a free account to begin logging your tents, plants, and sensor readings. Your
            signed-in diary starts with your own saved grow data; Verdant does not fill it with
            sample rows.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <Button asChild size="lg">
                <Link to="/">Open dashboard</Link>
              </Button>
            ) : (
              <Button asChild size="lg">
                <Link
                  to={signupPath}
                  data-testid="landing-signup-cta-final"
                  onClick={() =>
                    trackPricingEvent("landing_signup_cta_clicked", {
                      source: "final_cta",
                      item: acquisitionSource,
                    })
                  }
                >
                  {VERDANT_HERO.primaryCtaLabel}
                </Link>
              </Button>
            )}
            <Button asChild size="lg" variant="outline">
              <Link
                to={pricingPath}
                data-testid="landing-pricing-cta-final"
                onClick={() =>
                  trackPricingEvent("landing_pricing_cta_clicked", {
                    source: "final_cta",
                    item: acquisitionSource,
                  })
                }
              >
                {VERDANT_HERO.pricingCtaLabel}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to={signInPath} data-testid="landing-signin-cta-final">
                Sign in
              </Link>
            </Button>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="sm" variant="ghost" className="min-h-11">
              <Link to="/hardware-integrations">Hardware integrations</Link>
            </Button>
            <Button asChild size="sm" variant="ghost" className="min-h-11">
              <a href="#features">Explore Verdant features</a>
            </Button>
          </div>
        </section>

        {/* Beta */}
        <section id="beta" className="px-6 py-16 max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="font-display text-2xl md:text-3xl font-semibold">
              Join the Verdant beta
            </h2>
            <p className="mt-3 text-muted-foreground">
              Hardware partner? Contact Verdant about read-only integrations.
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              Verdant Grow Diary is currently in early build. Join the beta list or reach out about
              read-only hardware integrations. Grower stays in control. No blind automation.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Serious grower, breeder, or grower-educator? The{" "}
              {/* A full page load: a client navigation would carry this page's Cloudflare
                beacon onto a page that promises "No analytics." (#3157). */}
              <a href="/creator-beta" className="font-medium text-primary hover:underline">
                Creator and breeder beta
              </a>{" "}
              is a controlled beta with a written demo walkthrough.
            </p>
          </div>
          <LeadCaptureForm />
        </section>
      </main>

      <footer className="px-6 py-10 border-t border-border/40 text-sm text-muted-foreground text-center space-y-2">
        <p>
          Verdant Grow Diary ·{" "}
          <a className="hover:text-foreground" href="https://verdantgrowdiary.com">
            verdantgrowdiary.com
          </a>
        </p>
        <nav
          aria-label={HOMEPAGE_DISCOVERY_NAV_LABEL}
          className="flex flex-wrap justify-center gap-x-6"
        >
          {HOMEPAGE_DISCOVERY_LINKS.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              className={`inline-flex min-h-11 items-center rounded-sm underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2${label === "Help" ? " min-w-[44px] justify-center px-3" : ""}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-4 gap-y-1">
          <Link to="/terms" className="inline-flex min-h-[44px] items-center hover:text-foreground">
            Terms of Service
          </Link>
          <Link
            to="/privacy"
            className="inline-flex min-h-[44px] items-center hover:text-foreground"
          >
            Privacy Policy
          </Link>
          <Link
            to="/refund"
            className="inline-flex min-h-[44px] items-center hover:text-foreground"
          >
            Refund Policy
          </Link>
        </nav>
        <p className="text-xs">
          Operated by Matthew Tyler Cheek. Payments processed by Paddle.com as Merchant of Record.
        </p>
        <p className="text-xs">{HOMEPAGE_SOFTWARE_ONLY_FOOTER}</p>
      </footer>
    </div>
  );
}

function FeatureCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card/40 backdrop-blur p-6">
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{body}</p>
    </div>
  );
}
