import { lazy, Suspense, useEffect, useState } from "react";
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
import {
  resolveRootEntrySurface,
  ROOT_ENTRY_PRE_HYDRATION_SURFACE,
  shouldTrackRootLandingPageView,
} from "@/lib/rootEntryRules";

// Keep the signed-out apex light: the protected shell and dashboard chunks are
// only requested after AuthProvider resolves an authenticated user.
const AppShell = lazy(() => import("@/components/AppShell"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));

// A cold lazy import suspends on the server and hides the entire public page
// behind a script. Start removes the server import from the browser build,
// so a signed-in navigation still skips the public landing chunk.
const resolveLanding = createIsomorphicFn()
  .server(() => ServerLanding)
  .client(() => lazy(() => import("@/pages/Landing")));
const Landing = resolveLanding();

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

  const surface = hydrated
    ? resolveRootEntrySurface(rootEntryState)
    : ROOT_ENTRY_PRE_HYDRATION_SURFACE;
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
        <>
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
        </>
      ) : (
        <AppShell>
          <Dashboard />
        </AppShell>
      )}
    </Suspense>
  );
}
