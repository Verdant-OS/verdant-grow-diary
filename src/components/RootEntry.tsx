import { lazy, Suspense, useEffect, useState } from "react";
import { lazyRouteComponent } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Link } from "@/lib/react-router-compat";
import { AuthLinkErrorNotice } from "@/components/AuthLinkErrorNotice";
import { AUTH_LINK_ERROR_LANDING_ACTION } from "@/constants/authLinkErrorCopy";
import type { AuthLinkErrorKind } from "@/lib/authLinkErrorRules";
import {
  acknowledgeAuthLinkError,
  readPendingAuthLinkError,
} from "@/lib/authLinkErrorNoticeService";
import { useHydrated } from "@/hooks/useHydrated";
import { useAuth } from "@/store/auth";
import ServerLanding from "@/pages/Landing";
import { shouldTrackRootLandingPageView } from "@/lib/rootEntryRules";
import { RootEntrySignedInSessionMarkerRules } from "@/lib/rootEntrySignedInSessionMarkerRules";

// Keep the signed-out apex light: the protected shell and dashboard chunks are
// only requested after AuthProvider resolves an authenticated user.
const AppShell = lazy(() => import("@/components/AppShell"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));

// SSR must finish the public markup without suspending. On a direct
// homepage load, let the router fetch Landing before React can replace
// that markup with a fallback during session restoration.
const BrowserLanding = lazyRouteComponent(() => import("@/pages/Landing"));
const resolveLanding = createIsomorphicFn()
  .server(() => ServerLanding)
  .client(() => BrowserLanding);
const Landing = resolveLanding();

RootEntry.preload = () => {
  if (typeof window === "undefined") return;
  // Navigation timing identifies the original document even after a
  // client-side redirect. A signed-in visit from onboarding skips Landing.
  try {
    const entry = window.performance?.getEntriesByType?.("navigation")[0];
    if (entry?.name && new URL(entry.name).pathname !== "/") return;
  } catch {
    // Restricted or malformed timing data should never break a public visit.
  }
  return BrowserLanding.preload?.();
};

function RootEntryLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[60vh] items-center justify-center text-muted-foreground"
    >
      Loading…
    </div>
  );
}

/**
 * Session-aware apex boundary.
 *
 * Signed-out visitors see the public acquisition page directly at `/`, with no
 * redirect through the private shell. Signed-in growers retain the existing
 * dashboard-at-apex behavior and the AppShell's server session revalidation.
 */
export default function RootEntry() {
  const { user, loading } = useAuth();
  // SSR has no trusted session, so both the server and the hydration pass render
  // the public landing surface. AuthProvider may restore a cached session
  // before hydration finishes; useHydrated() is false only for SSR and that
  // hydration pass, which keeps them byte-identical. A later client-side mount
  // (e.g. /onboarding handing a grower to `/`) reads true at once, so a signed-in
  // grower never renders or lazy-loads Landing first (grower bug item 11).
  const hydrated = useHydrated();

  const rootEntryState = {
    authLoading: loading,
    hasAuthenticatedUser: Boolean(user),
  };

  // Read the tab session marker only after hydration. SSR and the hydration
  // pass stay on the public landing so the hero remains in the server HTML.
  const hasPersistedSignedInSession =
    hydrated && typeof window !== "undefined"
      ? RootEntrySignedInSessionMarkerRules.hasPersistedSignedInSession(window.sessionStorage)
      : false;
  const [pendingAuthWaitElapsed, setPendingAuthWaitElapsed] = useState(false);
  const surface = RootEntrySignedInSessionMarkerRules.resolveHydratedSurface({
    hydrated,
    authLoading: loading,
    hasAuthenticatedUser: Boolean(user),
    hasPersistedSignedInSession,
    pendingAuthWaitElapsed,
  });
  // A stale marker can keep the pre-paint flag after auth resolves signed out.
  // Clear it here so the hero is not left hidden behind Loading.
  useEffect(() => {
    RootEntrySignedInSessionMarkerRules.releasePendingHomeSession({
      hydrated,
      authLoading: loading,
      hasAuthenticatedUser: Boolean(user),
    });
  }, [hydrated, loading, user]);
  // A marker whose session check never finishes must not hold Loading forever.
  // After the bound, show the public hero. A later signed-in resolve still
  // routes to the app. The timer clears on unmount and when auth resolves.
  useEffect(() => {
    if (
      !RootEntrySignedInSessionMarkerRules.shouldWaitForPendingAuth({
        hydrated,
        authLoading: loading,
        hasAuthenticatedUser: Boolean(user),
        hasPersistedSignedInSession,
      })
    ) {
      setPendingAuthWaitElapsed(false);
      return;
    }
    const timer = window.setTimeout(() => {
      RootEntrySignedInSessionMarkerRules.releasePendingHomeSessionAfterAuthWait({
        hydrated: true,
        hasAuthenticatedUser: Boolean(user),
      });
      setPendingAuthWaitElapsed(true);
    }, RootEntrySignedInSessionMarkerRules.PENDING_AUTH_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [hydrated, loading, user, hasPersistedSignedInSession]);
  const trackLandingPageView = shouldTrackRootLandingPageView(rootEntryState);

  // An emailed sign-in link returns to `/` by default. When it came back with
  // the auth server's error (expired, already used), say so above the landing
  // page. Read after mount only, so SSR and hydration stay byte-identical.
  const [linkError, setLinkError] = useState<AuthLinkErrorKind | null>(null);
  useEffect(() => {
    setLinkError(readPendingAuthLinkError());
  }, []);
  const showLinkError = hydrated && surface === "landing" && linkError !== null;

  // Keep this boundary unconditional so SSR and the first client pass retain
  // the same tree shape even when a returning grower's session is cached.
  return (
    <Suspense fallback={<RootEntryLoader />}>
      {surface === "loading" ? (
        <RootEntryLoader />
      ) : surface === "landing" ? (
        <div data-root-entry-surface="landing">
          {showLinkError && linkError ? (
            <div className="mx-auto w-full max-w-xl px-4 pt-4">
              <AuthLinkErrorNotice
                kind={linkError}
                action={
                  <Link
                    to="/auth?mode=signin"
                    className="text-sm font-medium text-primary underline underline-offset-4"
                  >
                    {AUTH_LINK_ERROR_LANDING_ACTION}
                  </Link>
                }
                onDismiss={() => {
                  acknowledgeAuthLinkError();
                  setLinkError(null);
                }}
              />
            </div>
          ) : null}
          <Landing canonicalPath="/" trackPageView={trackLandingPageView} />
        </div>
      ) : (
        <AppShell>
          <Dashboard />
        </AppShell>
      )}
    </Suspense>
  );
}
