/// <reference types="vite/client" />
import { Suspense, createElement, useEffect, useMemo } from "react";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouterState,
} from "@tanstack/react-router";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import {
  ConsentGatedVercelAnalytics,
  ConsentGatedSpeedInsights,
} from "@/components/ConsentGatedVercelTelemetry";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/store/auth";
import { GrowsProvider } from "@/store/grows";
import RootErrorBoundary from "@/components/RootErrorBoundary";
import OAuthPostAuthRedirect from "@/components/OAuthPostAuthRedirect";
import { SitePaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { AgreementReconsentGate } from "@/components/AgreementReconsentGate";
import { useGoogleAnalyticsPageViews } from "@/hooks/useGoogleAnalyticsPageViews";
import { useAnalyticsConsent } from "@/hooks/useAnalyticsConsent";
import { readAnalyticsConsent } from "@/lib/analyticsConsent";
import {
  applyAnalyticsConsentDecision,
  tearDownAnalyticsForExcludedRoute,
} from "@/lib/analyticsConsentRuntime";
import { AnalyticsConsentBanner } from "@/components/AnalyticsConsentBanner";
import FunnelEventDbSink from "@/components/FunnelEventDbSink";
import { useFirstPaidAnalytics } from "@/hooks/useFirstPaidAnalytics";
import { clearPrivateClientStateBeforeAuthIdentityChange } from "@/lib/authIdentityTransitionFence";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { initErrorReporter, reportErrorWhenReady } from "@/lib/errorReporter";
import { renderErrorPage } from "@/lib/error-page";
import { RootDocumentHeadRules } from "@/lib/rootDocumentHeadRules";
import appCss from "@/styles.css?url";
import { SITE_SOFTWARE_APPLICATION_JSON_LD } from "@/lib/build/siteSoftwareApplicationJsonLd";
import { GROW_HELP_TOOLKIT_PATH } from "@/lib/growHelpToolkitState";
import { OAUTH_HASH_EARLY_WIPE_SCRIPT } from "@/lib/oauthHashSessionConsumeRules";
import { RootEntrySignedInSessionMarkerRules } from "@/lib/rootEntrySignedInSessionMarkerRules";

const SITE_URL = "https://verdantgrowdiary.com";
const SITE_NAME = "Verdant Grow Diary";
const SITE_DESCRIPTION =
  "Grow logs, sensor-aware insights, environment alerts, and cautious AI coaching for serious cultivators.";
const SITE_IMAGE = `${SITE_URL}/brand/verdant-logo-512.png`;
const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap";

/**
 * Sitewide Organization + WebSite JSON-LD, carried over verbatim from the
 * Classic `index.html`. Per-route JSON-LD from `usePageSeo` layers on top.
 */
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: SITE_IMAGE,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      publisher: { "@id": `${SITE_URL}/#organization` },
      description: SITE_DESCRIPTION,
    },
  ],
};

export interface RootRouteContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RootRouteContext>()({
  head: ({ matches }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0, viewport-fit=cover" },
      { name: "theme-color", content: "#0d1a12" },
      { name: "robots", content: "index, follow" },
      {
        name: "google-site-verification",
        content: "xPFb9yyxbDpIFrPhumD9-10JIkCO_gUlu09ZsF2nevo",
      },
      { title: SITE_NAME },
      { name: "description", content: SITE_DESCRIPTION },
      ...(RootDocumentHeadRules.omitInheritedOpenGraphUrl(matches)
        ? []
        : [{ property: "og:url", content: SITE_URL }]),
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:title", content: SITE_NAME },
      { property: "og:description", content: SITE_DESCRIPTION },
      { property: "og:image", content: SITE_IMAGE },
      { property: "og:image:alt", content: SITE_NAME },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: SITE_NAME },
      { name: "twitter:description", content: SITE_DESCRIPTION },
      { name: "twitter:image", content: SITE_IMAGE },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/brand/verdant-logo-180.png" },
      { rel: "manifest", href: "/site.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: FONT_HREF },
    ],
    scripts: [
      // No gtag.js tag here on purpose. Analytics is consent-gated: the tag is
      // injected by src/lib/googleAnalyticsLoader.ts only after the grower
      // explicitly accepts in AnalyticsConsentBanner, still with
      // send_page_view:false so the router owns every page_view.
      { type: "application/ld+json", children: JSON.stringify(SITE_JSON_LD) },
      {
        type: "application/ld+json",
        children: JSON.stringify(SITE_SOFTWARE_APPLICATION_JSON_LD),
      },
    ],
  }),
  component: RootComponent,
  errorComponent: RootErrorComponent,
});

function isGrowHelpToolkitPath(pathname: string): boolean {
  return pathname === GROW_HELP_TOOLKIT_PATH || pathname === `${GROW_HELP_TOOLKIT_PATH}/`;
}

function RootErrorComponent({ error }: { error: unknown }) {
  const normalizedError = useMemo((): Error | Response => {
    // A thrown Response passes through so the reporters keep its status and URL.
    if (error instanceof Error || error instanceof Response) return error;
    try {
      return new Error(String(error));
    } catch {
      return new Error(Object.prototype.toString.call(error));
    }
  }, [error]);
  const pathname = useRouterState({
    select: (state) => state.resolvedLocation?.pathname ?? state.location.pathname,
  });
  const isToolkit = isGrowHelpToolkitPath(pathname);
  if (!isToolkit) {
    reportLovableError(normalizedError);
  }
  // A root-route error renders this component instead of ApplicationRootComponent,
  // so the root effect that starts the reporter may never run. Report from an
  // effect (once per error, not on every re-render) after starting it here.
  useEffect(() => {
    if (isToolkit) return;
    void reportErrorWhenReady(normalizedError, {
      source: "route_error_component",
      route: pathname,
      handled: false,
    });
  }, [normalizedError, isToolkit, pathname]);
  return (
    <RootDocument>
      <div
        // Branded fallback rendered instead of the framework default.
        dangerouslySetInnerHTML={{ __html: renderErrorPage() }}
      />
    </RootDocument>
  );
}

/**
 * Defense in depth for every private query family. Owner-suffixed keys stop
 * cross-account reuse during render; clearing removes residual rows and
 * cancels active observers before AuthProvider exposes the next identity.
 * Source-disclosure metadata lives outside React Query and needs the same
 * identity fence so one grower's status cannot flash for the next account.
 * Global Search query/history/selection state is also identity-scoped because
 * its text can contain private grow, tent, or plant labels.
 */
function useClearQueryCacheBeforeAuthIdentityChange() {
  const { queryClient } = Route.useRouteContext();
  return () => clearPrivateClientStateBeforeAuthIdentityChange(queryClient);
}

function AnalyticsShell() {
  const { decision, paidSince } = useAnalyticsConsent();
  const location = useRouterState({
    select: (state) => ({
      pathname: state.location.pathname,
      search: state.location.searchStr,
      hash: state.location.hash,
    }),
  });

  useEffect(() => {
    const reload = applyAnalyticsConsentDecision(decision, location);
    // A granted route change must stay in this document. Reloading here
    // destroys client-side navigation and can start a second gtag config.
    if (decision !== "granted" && reload) window.location.reload();
  }, [decision, location]);

  useFirstPaidAnalytics(location.pathname, paidSince);
  useGoogleAnalyticsPageViews();
  return <AnalyticsConsentBanner />;
}

/** Minimal, dependency-free fallback shown while a route chunk loads. */
function PageLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: "60vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          // Blocking <head> script: stash+strip OAuth implicit-flow fragments
          // before body parse. Constant lives in oauthHashSessionConsumeRules.
          // SSR may emit meta/CSS earlier in <head>; this still runs before body.
          dangerouslySetInnerHTML={{ __html: OAUTH_HASH_EARLY_WIPE_SCRIPT }}
        />
        <HeadContent />
        <script
          // After HeadContent so the OAuth wipe stays immediately before it.
          // Reads the tab session marker before first paint and flags a
          // signed-in homepage visit. The hero stays in the server HTML.
          dangerouslySetInnerHTML={{
            __html: RootEntrySignedInSessionMarkerRules.earlyGuardScript(),
          }}
        />
        <style
          dangerouslySetInnerHTML={{
            __html: RootEntrySignedInSessionMarkerRules.earlyGuardCss(),
          }}
        />
      </head>
      <body>
        <div
          id={RootEntrySignedInSessionMarkerRules.PENDING_ELEMENT_ID}
          role={RootEntrySignedInSessionMarkerRules.PENDING_STATUS_ROLE}
          aria-live={RootEntrySignedInSessionMarkerRules.PENDING_STATUS_LIVE}
          suppressHydrationWarning
        />
        <script
          // Runs before the homepage markup. Leaves the placeholder empty so
          // hydration stays matched. CSS shows the loading label while the
          // head guard flag and the landing surface are both present.
          dangerouslySetInnerHTML={{
            __html: RootEntrySignedInSessionMarkerRules.bodyPendingScript(),
          }}
        />
        {children}
        <ConsentGatedVercelAnalytics />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const routeLocation = useRouterState({
    select: (state) => ({
      pathname: state.resolvedLocation?.pathname ?? state.location.pathname,
      search: state.location.searchStr,
      hash: state.location.hash,
    }),
  });
  const pathname = routeLocation.pathname;

  useEffect(() => {
    if (
      tearDownAnalyticsForExcludedRoute(readAnalyticsConsent(), {
        pathname: routeLocation.pathname,
        search: routeLocation.search,
        hash: routeLocation.hash,
      })
    ) {
      window.location.reload();
    }
  }, [routeLocation.hash, routeLocation.pathname, routeLocation.search]);

  if (isGrowHelpToolkitPath(pathname)) {
    return (
      <RootDocument>
        <Suspense fallback={<PageLoader />}>
          {/* Keep this local-only branch independent of application providers.
              createElement also preserves the normal shell's structural
              Outlet ordering contract used by its regression guard. */}
          {createElement(Outlet)}
        </Suspense>
      </RootDocument>
    );
  }
  return <ApplicationRootComponent />;
}

function ApplicationRootComponent() {
  const { queryClient } = Route.useRouteContext();
  const onBeforeAuthIdentityChange = useClearQueryCacheBeforeAuthIdentityChange();
  // Client-only. Inert unless VITE_SENTRY_DSN is set at build time and the
  // rules in errorReportingRules.ts allow this host.
  useEffect(() => {
    void initErrorReporter();
  }, []);
  return (
    <RootDocument>
      <RootErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <AuthProvider onBeforeAuthIdentityChange={onBeforeAuthIdentityChange}>
              <OAuthPostAuthRedirect />
              <GrowsProvider>
                <SitePaymentTestModeBanner />
                <AgreementReconsentGate />
                <Suspense fallback={<PageLoader />}>
                  {/*
                    AnalyticsShell and FunnelEventDbSink come BEFORE Outlet on
                    purpose. React fires sibling mount effects in JSX order,
                    and Outlet's route content is a sibling here, not a
                    descendant of the sink. If the sink were positioned after
                    Outlet, a page's own mount-effect trackFunnelEvent call
                    (e.g. Pricing.tsx's paywall_viewed) would dispatch into a
                    window with no listener yet on a cold/direct load, and
                    the event would be silently lost.
                  */}
                  <AnalyticsShell />
                  <FunnelEventDbSink />
                  <Outlet />
                </Suspense>
              </GrowsProvider>
            </AuthProvider>
          </TooltipProvider>
          <ConsentGatedSpeedInsights />
        </QueryClientProvider>
      </RootErrorBoundary>
    </RootDocument>
  );
}
