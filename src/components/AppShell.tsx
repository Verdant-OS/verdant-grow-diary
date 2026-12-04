import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import LegalFooterLinks from "@/components/LegalFooterLinks";
import { Link, Outlet, useLocation, useNavigate } from "@/lib/react-router-compat";
import { Bell, LogOut, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useNotebookSessionOwner } from "@/hooks/useNotebookSessionOwner";
import { useAuth } from "@/store/auth";
import { useManualSensorCorrectionRefresh } from "@/hooks/useManualSensorCorrectionRefresh";
import { useHydrated } from "@/hooks/useHydrated";
import { useSearchShortcut } from "@/hooks/useSearchShortcut";
import { AUTH_REVALIDATE_EVENT, useRequireAuth } from "@/hooks/useRequireAuth";
import {
  buildSignedOutRedirect,
  retainSignedOutReturnIntent,
  SIGNED_OUT_LANDING,
} from "@/lib/authRedirectRules";
import { useAlertsList } from "@/hooks/useAlertsList";
import AppSidebar from "./AppSidebar";
import MobileNav from "./MobileNav";
import QuickLog, { type QuickLogPrefill } from "./QuickLog";
import QuickLogV2Sheet from "./QuickLogV2Sheet";
import BrandLogo from "./BrandLogo";
import AuthStatusIndicator from "./AuthStatusIndicator";
import SignOutConfirmDialog from "./SignOutConfirmDialog";
import VerificationPendingBanner from "./VerificationPendingBanner";
import { SubscriptionPastDueBanner } from "./SubscriptionPastDueBanner";
import GlobalSearchDialog from "./GlobalSearchDialog";
import SearchShortcutHint from "./SearchShortcutHint";
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";
import { readQuickLogStartEventType } from "@/lib/globalSearchQuickLogFallbackRules";
import { readGuidePhenoQuickLogPrefill } from "@/lib/guidePhenoQuickLogHandoffRules";
import { isEmailVerificationPending } from "@/lib/emailVerificationRules";
import {
  readQuickLogRouteGrowContextId,
  resolveMobileQuickLogTarget,
  resolvePlantQuickLogRouteTarget,
} from "@/lib/quickLogRouteTargetRules";
import { QuickLogLaunchTarget, type QuickLogV2Action } from "@/lib/quickLogV2Rules";
import { AppShellQuickLogV2Entry } from "@/lib/appShellQuickLogV2Entry";
import {
  buildRecentTargetStorageKey,
  parseRecentTargetRecord,
} from "@/lib/quickLogRecentTargetSuggestion";

function readLastUsedQuickLogKey(userId: string | null): string | null {
  const storageKey = buildRecentTargetStorageKey(userId);
  if (!storageKey || typeof window === "undefined") return null;
  try {
    const record = parseRecentTargetRecord(window.localStorage.getItem(storageKey));
    return record ? `plant:${record.plantId}` : null;
  } catch {
    return null;
  }
}
import { consumeQuickLogStartIntent } from "@/lib/startScreenPreferences";
import {
  START_ROOM_DASHBOARD_HREF,
  startRoomHandoffMemory,
  takeStartRoomDashboardHandoff,
} from "@/lib/startRoomDashboardHandoff";
import {
  QUICK_LOG_FAB_CONTENT_CLEARANCE_CLASS,
  QUICK_LOG_FAB_PAGE_BODY_CLEARANCE_CLASS,
  mainContentFabClearanceCss,
  mobileShellToastOffsetCss,
} from "@/lib/quickLogFabClearanceRules";
import { useCheckoutReturnCompletionTracking } from "@/hooks/useCheckoutReturnCompletionTracking";
import { useMyEntitlements } from "@/hooks/useMyEntitlements";
import { TentQuickLogTargetScope } from "@/components/TentQuickLogTargetScope";
import type { TentQuickLogTargetRegistration } from "@/context/TentQuickLogTargetContext";
import { ANALYTICS_CONSENT_BANNER_LIFT_CLASS } from "@/lib/analyticsConsentBannerLayout";
import { APP_SHELL_HEADER_ROW_PX } from "@/lib/appShellHeaderMetrics";
import type { TentQuickLogTargetEvidence } from "@/lib/quickLogRouteTargetRules";
import {
  QUICK_LOG_V2_OPEN_EVENT,
  isQuickLogV2OpenIntent,
  type QuickLogV2OpenIntent,
} from "@/lib/quickLogV2OpenIntent";
import {
  QUICK_LOG_V2_FEED_OPEN_EVENT,
  isQuickLogV2FeedOpenIntent,
  type QuickLogV2FeedOpenIntent,
} from "@/lib/quickLogV2FeedOpenIntent";

export default function AppShell({ children }: { children?: ReactNode }) {
  const { user, loading, isSignOutNavigationPending } = useAuth();
  useNotebookSessionOwner({ clearOnUnmount: true });
  const hydrated = useHydrated();
  const observedLocation = useLocation();
  const protectedLocationRef = useRef(observedLocation);
  // Before the initial route resolves, an auth redirect can expose its target
  // location to this still-mounted shell. Keep the protected source location
  // so neither session guard replaces /auth?redirectTo=... with bare /auth.
  if (observedLocation.pathname !== SIGNED_OUT_LANDING)
    protectedLocationRef.current = observedLocation;
  const location = protectedLocationRef.current;
  const previousNavigationKeyRef = useRef(location.key);
  // Stripping ?open=quick-log navigates once. Only that replace may keep the
  // sheet open. The value is the location identity the replace lands on.
  const markerStripLocationRef = useRef<string | null>(null);
  // Protected-route boundary: re-validate session against the auth server.
  // Keep both session checks on the same signed-out destination. Sending the
  // server revalidation and cached-session misses to /auth preserves the
  // manifest-validated return path. An explicit sign-out owns its separate
  // destination and suppresses both guards until that navigation commits.
  const builtSignedOutRedirect = buildSignedOutRedirect(
    location.pathname,
    location.search,
    location.hash,
  );
  const signedOutRedirectRef = useRef(builtSignedOutRedirect);
  signedOutRedirectRef.current = retainSignedOutReturnIntent(
    signedOutRedirectRef.current,
    builtSignedOutRedirect,
    Boolean(user),
  );
  const signedOutRedirect = signedOutRedirectRef.current;
  const { status: authStatus } = useRequireAuth(signedOutRedirect);
  // One server-validated session gate for every private REST read this shell
  // issues: a cached user while getUser() is still settling, missed
  // (revalidation_failed) or is about to redirect must not fire any of them.
  const sessionReady = !loading && !!user && authStatus === "authenticated";
  useManualSensorCorrectionRefresh(sessionReady ? user.id : null);
  // Same trust gate as alerts (#1256 P2): the entitlements read is
  // presentation-only, but GET /rest/v1/subscriptions and user_roles are
  // still private REST.
  const { loading: entitlementLoading, entitlement } = useMyEntitlements({
    enabled: sessionReady,
  });
  // Real persisted alerts (open only). RLS-scoped to the signed-in user.
  // Replaces the prior mock badge to remove the demo-vs-live mismatch.
  // Gated on a server-validated session: a cached user while getUser() is
  // still settling (or about to redirect) must not fire GET /rest/v1/alerts —
  // the never-healthy E2E spec forbids that request along the redirect path.
  const { alerts: openAlerts } = useAlertsList({ status: "open" }, { enabled: sessionReady });
  const nav = useNavigate();
  const [openLog, setOpenLog] = useState(false);
  const [openScopedLog, setOpenScopedLog] = useState(false);
  const [mobileLaunchTargetKey, setMobileLaunchTargetKey] = useState<string | null>(null);
  const [tentQuickLogTargetEvidence, setTentQuickLogTargetEvidence] =
    useState<TentQuickLogTargetEvidence | null>(null);
  const [structuredOpenIntent, setStructuredOpenIntent] = useState<
    QuickLogV2OpenIntent | QuickLogV2FeedOpenIntent | null
  >(null);
  const [v2DefaultAction, setV2DefaultAction] = useState<QuickLogV2Action>("note");
  const [legacyQuickLogSession, setLegacyQuickLogSession] = useState(0);
  const [prefill, setPrefill] = useState<QuickLogPrefill | null>(null);
  // Set only by Start your room's one-shot hand-off: when this legacy Quick
  // Log next closes (saved or dismissed), land on the dashboard.
  const [dashboardAfterLegacyLog, setDashboardAfterLegacyLog] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const registerTentQuickLogTarget = useCallback((registration: TentQuickLogTargetRegistration) => {
    setTentQuickLogTargetEvidence((current) => {
      if (registration.clear) {
        return current?.tentId === registration.tentId ? null : current;
      }
      return {
        tentId: registration.tentId,
        soleActivePlantId: registration.soleActivePlantId,
      };
    });
  }, []);
  const mobileQuickLogTarget = resolveMobileQuickLogTarget(
    location.pathname,
    tentQuickLogTargetEvidence,
  );

  // Header + and mobile FAB share one entry: open QuickLogV2Sheet with a
  // route-derived tent:/plant: launch target when on Tent/Plant Detail.
  // Field Edition visit modes live inside V2 (same as TentDetail FAB). Do not
  // route through the legacy 8-type GlobalFastAdd preset menu or legacy
  // QuickLog for this grower entry — other paths (prefill event, start-screen
  // intent) may still open legacy when they need activity-type flows.
  const openGrowerQuickLog = useCallback(() => {
    const routePlantId = resolvePlantQuickLogRouteTarget(location.pathname);
    const contextKey = mobileQuickLogTarget ?? (routePlantId ? `plant:${routePlantId}` : null);
    const launchTargetKey = QuickLogLaunchTarget.resolve({
      contextKey,
      lastUsedKey: contextKey ? null : readLastUsedQuickLogKey(user?.id ?? null),
    });

    // Close and remount-reset legacy Quick Log in the same state transition
    // before opening V2, so two modal focus locks can never remain active.
    setOpenLog(false);
    setPrefill(null);
    setDashboardAfterLegacyLog(false);
    setLegacyQuickLogSession((session) => session + 1);
    setStructuredOpenIntent(null);
    setV2DefaultAction("note");
    setMobileLaunchTargetKey(launchTargetKey);
    setOpenScopedLog(true);
  }, [location.pathname, mobileQuickLogTarget, user?.id]);

  // This shell lives inside the route-level Suspense boundary. Tracking here
  // waits for server-auth revalidation and the paid entitlement read as well
  // as the authenticated destination subtree (including lazy chunks and route
  // gates). A cached session, a loading/denied gate, or a free fallback must
  // never count as proof that the grower reached the paid destination.
  const paidDestinationReady =
    !loading &&
    Boolean(user) &&
    authStatus === "authenticated" &&
    !entitlementLoading &&
    entitlement.isActive &&
    entitlement.effectivePlanId !== "free";
  useCheckoutReturnCompletionTracking(paidDestinationReady);

  useSearchShortcut(setSearchOpen);

  useEffect(() => {
    function onOpenV2(event: Event) {
      const detail = (event as CustomEvent<unknown>).detail;
      if (!isQuickLogV2OpenIntent(detail)) return;

      // Close and remount-reset legacy Quick Log in the same state transition
      // before opening V2, so two modal focus locks can never remain active.
      setOpenLog(false);
      setPrefill(null);
      setDashboardAfterLegacyLog(false);
      setLegacyQuickLogSession((session) => session + 1);
      setMobileLaunchTargetKey(null);
      setStructuredOpenIntent(detail);
      setOpenScopedLog(true);
    }
    window.addEventListener(QUICK_LOG_V2_OPEN_EVENT, onOpenV2 as EventListener);
    function onOpenFeed(event: Event) {
      const detail = (event as CustomEvent<unknown>).detail;
      if (!isQuickLogV2FeedOpenIntent(detail)) return;
      setOpenLog(false);
      setPrefill(null);
      setDashboardAfterLegacyLog(false);
      setLegacyQuickLogSession((session) => session + 1);
      setMobileLaunchTargetKey(null);
      setStructuredOpenIntent(detail);
      setOpenScopedLog(true);
    }
    window.addEventListener(QUICK_LOG_V2_FEED_OPEN_EVENT, onOpenFeed as EventListener);
    return () => {
      window.removeEventListener(QUICK_LOG_V2_OPEN_EVENT, onOpenV2 as EventListener);
      window.removeEventListener(QUICK_LOG_V2_FEED_OPEN_EVENT, onOpenFeed as EventListener);
    };
  }, []);

  useEffect(() => {
    function onOpen(e: Event) {
      const detail = (e as CustomEvent<QuickLogPrefill>).detail ?? null;
      const legacyActivity = AppShellQuickLogV2Entry.legacyHandoffActivity({
        activityId: detail?.activityId,
        eventType: AppShellQuickLogV2Entry.eventTypeFromDetail(detail),
      });
      setDashboardAfterLegacyLog(false);
      setLegacyQuickLogSession((session) => session + 1);
      setStructuredOpenIntent(null);
      // This open is not a navigation. Leave the strip exemption unset so the
      // next real navigation still closes the sheet.
      markerStripLocationRef.current = null;
      if (legacyActivity) {
        setOpenScopedLog(false);
        setMobileLaunchTargetKey(null);
        setV2DefaultAction("note");
        setPrefill({ ...(detail ?? {}), activityId: legacyActivity });
        setOpenLog(true);
        return;
      }
      setOpenLog(false);
      setPrefill(detail);
      setV2DefaultAction(
        AppShellQuickLogV2Entry.actionForEventType(
          AppShellQuickLogV2Entry.eventTypeFromDetail(detail),
        ),
      );
      setMobileLaunchTargetKey(AppShellQuickLogV2Entry.targetKeyFromDetail(detail));
      setOpenScopedLog(true);
    }
    window.addEventListener(PLANT_QUICKLOG_PREFILL_EVENT, onOpen as EventListener);
    return () => window.removeEventListener(PLANT_QUICKLOG_PREFILL_EVENT, onOpen as EventListener);
  }, []);

  // Never carry an open structured sheet across navigations, including
  // same-path scope changes. Declared before the marker effect so an arrival
  // that still has ?open=quick-log closes a sheet carried from the previous
  // page, and only the later marker-stripping replace is exempt.
  useEffect(() => {
    if (previousNavigationKeyRef.current === location.key) return;

    previousNavigationKeyRef.current = location.key;
    const here = AppShellQuickLogV2Entry.markerStripLocation(
      location.pathname,
      location.search,
      location.hash,
    );
    if (markerStripLocationRef.current !== null && markerStripLocationRef.current === here) {
      markerStripLocationRef.current = null;
      return;
    }
    markerStripLocationRef.current = null;
    setOpenScopedLog(false);
    setMobileLaunchTargetKey(null);
    setStructuredOpenIntent(null);
  }, [location.hash, location.key, location.pathname, location.search]);

  // The saved "Quick Log" start-screen choice carries a transparent one-shot
  // query intent. Consume it only after AppShell is mounted, open the existing
  // Quick Log dialog, then remove the marker so refresh/back does not reopen it.
  useEffect(() => {
    // Read the closed guide prompt and activity preset BEFORE consuming:
    // consumeQuickLogStartIntent strips both companion markers.
    const guidePrefill = readGuidePhenoQuickLogPrefill(location.search);
    const startEventType = readQuickLogStartEventType(location.search);
    const routePlantId = resolvePlantQuickLogRouteTarget(location.pathname);
    const nextSearch = consumeQuickLogStartIntent(location.search);
    if (nextSearch === null) return;
    // A guide may seed a static draft prompt as well as the activity. No plant
    // or private context is encoded in the URL — the grower still selects the
    // target, reviews the note, and saves explicitly.
    const routePrefill: QuickLogPrefill | null = routePlantId ? { plantId: routePlantId } : null;
    const startPrefill: QuickLogPrefill | null = startEventType
      ? { ...(routePrefill ?? {}), eventType: startEventType }
      : routePrefill;
    setLegacyQuickLogSession((session) => session + 1);
    setStructuredOpenIntent(null);
    const seededPrefill = guidePrefill ?? startPrefill;
    const legacyActivity = AppShellQuickLogV2Entry.legacyHandoffActivity({
      activityId: guidePrefill == null ? startPrefill?.activityId : undefined,
      eventType: seededPrefill?.eventType ?? startEventType,
    });
    // An explicit open=quick-log marker reached this effect. Harvest, Photo,
    // and training stay on the legacy dialog so the activity is kept. Water,
    // note, and feed open Quick Log V2. Drop the marker so a refresh does
    // not open it again.
    if (legacyActivity) {
      setOpenScopedLog(false);
      setMobileLaunchTargetKey(null);
      setV2DefaultAction("note");
      setPrefill({ ...(seededPrefill ?? {}), activityId: legacyActivity });
      setOpenLog(true);
    } else {
      setOpenLog(false);
      setPrefill(guidePrefill ?? startPrefill);
      setV2DefaultAction(AppShellQuickLogV2Entry.actionForEventType(startEventType));
      setMobileLaunchTargetKey(AppShellQuickLogV2Entry.plantTargetKey(routePlantId));
      setOpenScopedLog(true);
    }
    // Start your room's hand-off names this plant: the first close of this
    // Quick Log lands on the dashboard. Set only, never cleared here, so a
    // repeated effect run cannot drop a hand-off it already took.
    if (takeStartRoomDashboardHandoff(startRoomHandoffMemory, routePlantId)) {
      setDashboardAfterLegacyLog(true);
    }
    markerStripLocationRef.current = AppShellQuickLogV2Entry.markerStripLocation(
      location.pathname,
      nextSearch,
      location.hash,
    );
    nav(
      {
        pathname: location.pathname,
        search: nextSearch,
        hash: location.hash,
      },
      { replace: true },
    );
  }, [location.hash, location.pathname, location.search, nav]);

  // Redirect from an effect, not during render: router state must not be
  // updated while AppShell is rendering (React update-during-render error,
  // asserted clean by the never-healthy E2E console check).
  useEffect(() => {
    if (!loading && !user && !isSignOutNavigationPending?.())
      nav(signedOutRedirect, { replace: true });
  }, [loading, user, nav, signedOutRedirect, isSignOutNavigationPending]);

  // SSR/hydration contract (same rule as /auth): the server always renders
  // this loading state (no session exists server-side), so the client's
  // hydration render must too — even when the sessionStorage restore resolves
  // before this lazy route subtree hydrates. Without the `hydrated` gate that
  // race makes React discard the SSR tree and regenerate client-side.
  //
  // Also wait for useRequireAuth (getUser) before mounting protected children
  // (#588): a stale cached session must not let pageContent fire authenticated
  // REST calls until the auth server revalidation settles.
  // A failed revalidation skips the wait for auth, never the hydration render.
  if (
    (!hydrated || loading || authStatus === "loading") &&
    (!hydrated || authStatus !== "revalidation_failed")
  )
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  // getUser transport/server error is not signed-out. Stay on this URL, do not
  // mount pageContent (no private REST), do not bounce to /welcome. But never
  // a dead end either: a bare loading shell left a grower with no way out.
  // Retry re-runs getUser through the same event the agreements gate uses;
  // sign-out stays an explicit choice behind the usual confirmation.
  if (authStatus === "revalidation_failed")
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div
          role="status"
          aria-live="polite"
          data-testid="app-shell-revalidation-failed"
          className="w-full max-w-md space-y-3 rounded-md border border-border bg-muted/30 p-4 text-sm"
        >
          <p className="font-medium text-foreground">We couldn&apos;t confirm your session.</p>
          <p className="text-muted-foreground">
            Retry to check again. Signing out ends your session on every device, so use it only if
            Retry keeps failing.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") {
                  window.dispatchEvent(new Event(AUTH_REVALIDATE_EVENT));
                }
              }}
            >
              Retry
            </Button>
            <SignOutConfirmDialog
              trigger={
                <Button type="button" variant="ghost">
                  Sign out
                </Button>
              }
            />
          </div>
        </div>
      </div>
    );
  if (!user || authStatus === "unauthenticated") return null;

  const unread = openAlerts.filter((a) => a.status === "open").length;
  const pageContent = children ?? <Outlet />;

  return (
    <SidebarProvider defaultOpen className="bg-background">
      <div className="relative isolate flex min-h-screen w-full">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_82%_0%,hsl(var(--primary)/0.09),transparent_30%),radial-gradient(circle_at_5%_85%,hsl(var(--accent)/0.12),transparent_32%)]"
        />
        <a
          href="#main-content"
          onClick={(event) => {
            // A hash change alone leaves focus on BODY under the router, so
            // the next Tab restarts at this link. Move focus into main.
            const main = document.getElementById("main-content");
            if (!main) return;
            event.preventDefault();
            main.focus();
          }}
          className="fixed left-3 top-3 z-[100] -translate-y-24 rounded-xl border border-primary/30 bg-background px-4 py-2 text-sm font-semibold text-foreground shadow-elevated transition-transform focus:translate-y-0 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Skip to main content
        </a>
        {/* Desktop sidebar */}
        <div className="hidden md:block">
          <AppSidebar />
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          {/* Top bar */}
          <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-2xl">
            <div
              className="flex h-16 items-center gap-3 px-3 md:px-5"
              style={{ height: APP_SHELL_HEADER_ROW_PX }}
              data-testid="app-shell-header-row"
            >
              <div className="hidden md:block">
                <SidebarTrigger />
              </div>
              <div className="md:hidden">
                {/* On phones the Tent tab opens the grower's tent, so the logo
                    is the one-tap way home to the Dashboard. */}
                <Link
                  to="/"
                  aria-label="Dashboard"
                  data-testid="app-shell-home-link"
                  className="inline-flex rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <BrandLogo size="md" showText />
                </Link>
              </div>

              <div className="ml-auto flex items-center gap-1 md:gap-2">
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Open global search"
                  data-testid="global-search-trigger"
                  className="hidden md:inline-flex items-center gap-2 px-3 h-9 rounded-lg border border-border/50 bg-secondary/30 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition"
                >
                  <Search className="h-4 w-4" />
                  <span className="hidden lg:inline">Search…</span>
                  <kbd className="hidden lg:inline ml-2 text-[10px] px-1.5 py-0.5 rounded bg-background/60 border border-border/40">
                    <SearchShortcutHint />
                  </kbd>
                </button>
                {/* Mobile-reachable search entry: the ⌘K composite button
                    above is desktop-only, so mobile growers need an
                    always-visible icon target that opens the same dialog. */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search"
                  data-testid="mobile-global-search-trigger"
                  className="md:hidden h-auto w-auto min-h-11 min-w-10 flex-col gap-0.5 px-0.5 py-1"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap text-[10px] font-medium leading-none tracking-tight">
                    Search
                  </span>
                </Button>
                {/* Quick Log is the single grower-facing logging entry
                    point on desktop. Opens QuickLogV2Sheet (Field Edition
                    visit modes first) with the same route target as the
                    mobile FAB / TentDetail desktop FAB. */}
                <button
                  type="button"
                  onClick={openGrowerQuickLog}
                  aria-label="Quick Log"
                  data-testid="header-quick-log-trigger"
                  className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-secondary/40 px-4 min-h-11 min-w-11 text-sm font-medium hover:bg-secondary/70 active:bg-secondary/80 transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background touch-manipulation"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  Quick Log
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => nav("/alerts")}
                  aria-label="Alerts"
                  className="relative h-auto w-auto min-h-11 min-w-10 flex-col gap-0.5 px-0.5 py-1"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap text-[10px] font-medium leading-none tracking-tight">
                    Alerts
                  </span>
                  {unread > 0 && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-destructive ring-2 ring-background" />
                  )}
                </Button>
                <AuthStatusIndicator className="hidden sm:inline-flex" />
                <SignOutConfirmDialog
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Sign out"
                      className="h-auto w-auto min-h-11 min-w-10 flex-col gap-0.5 px-0.5 py-1"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span className="whitespace-nowrap text-[10px] font-medium leading-none tracking-tight">
                        Sign out
                      </span>
                    </Button>
                  }
                />
              </div>
            </div>
          </header>

          <SubscriptionPastDueBanner loading={entitlementLoading} entitlement={entitlement} />

          <main
            id="main-content"
            tabIndex={-1}
            className={`mx-auto w-full min-w-0 max-w-[1440px] flex-1 px-3 pb-28 pt-5 sm:px-5 md:px-7 md:pt-7 lg:px-10 ${QUICK_LOG_FAB_CONTENT_CLEARANCE_CLASS}`}
          >
            {isEmailVerificationPending(user) ? (
              <VerificationPendingBanner email={user.email ?? ""} />
            ) : (
              <div
                data-testid="app-shell-page-content"
                className={QUICK_LOG_FAB_PAGE_BODY_CLEARANCE_CLASS}
              >
                <TentQuickLogTargetScope register={registerTentQuickLogTarget}>
                  {pageContent}
                </TentQuickLogTargetScope>
              </div>
            )}
            {/* In-flow legal footer: stays at the end of scrolled content
                (never fixed), so the mobile FAB cannot clip it. */}
            <footer
              data-testid="app-shell-legal-footer"
              className="mt-10 border-t border-border/40 pt-4"
            >
              <LegalFooterLinks className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground" />
            </footer>
          </main>
        </div>

        {/* Only while this shell (and its bottom nav) is mounted, and only below md. */}
        <style data-testid="mobile-shell-toast-offset">{mobileShellToastOffsetCss()}</style>
        {/* #main-content padding for every signed-in page, not only Dashboard. */}
        <style data-testid="main-content-fab-clearance">{mainContentFabClearanceCss()}</style>

        {/* Mobile floating + — same QuickLogV2 entry as header/+ */}
        <button
          type="button"
          onClick={openGrowerQuickLog}
          aria-label="Open Quick Log"
          data-testid="mobile-quick-log-fab"
          className={`fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full gradient-leaf text-primary-foreground shadow-elevated transition hover:scale-105 active:scale-95 glow-accent md:hidden ${ANALYTICS_CONSENT_BANNER_LIFT_CLASS}`}
        >
          <Plus className="h-6 w-6" />
        </button>

        <MobileNav />

        <QuickLog
          key={legacyQuickLogSession}
          open={openLog}
          onOpenChange={(o) => {
            setOpenLog(o);
            if (!o) {
              setPrefill(null);
              setLegacyQuickLogSession((session) => session + 1);
              if (dashboardAfterLegacyLog) {
                setDashboardAfterLegacyLog(false);
                nav(START_ROOM_DASHBOARD_HREF);
              }
            }
          }}
          prefill={prefill}
          onCreated={() => window.dispatchEvent(new Event("verdant:entry-created"))}
        />

        <QuickLogV2Sheet
          open={openScopedLog}
          onOpenChange={(nextOpen) => {
            setOpenScopedLog(nextOpen);
            if (!nextOpen) {
              setMobileLaunchTargetKey(null);
              setStructuredOpenIntent(null);
              setV2DefaultAction("note");
              if (dashboardAfterLegacyLog) {
                setDashboardAfterLegacyLog(false);
                nav(START_ROOM_DASHBOARD_HREF);
              }
            }
          }}
          defaultTargetKey={structuredOpenIntent?.targetKey ?? mobileLaunchTargetKey}
          defaultAction={structuredOpenIntent?.action ?? v2DefaultAction}
          seedNote={prefill?.note ?? null}
          seedWaterVolumeMl={prefill?.wateringVolumeMl ?? null}
          starterDraftId={prefill?.publicStarterDraftId ?? null}
          starterDraftUpdatedAt={prefill?.publicStarterDraftUpdatedAt ?? null}
          growContextId={readQuickLogRouteGrowContextId(location.search)}
        />

        <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      </div>
    </SidebarProvider>
  );
}
