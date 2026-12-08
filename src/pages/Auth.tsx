import { useState, useEffect, useRef, useMemo } from "react";
import { useHydrated } from "@/hooks/useHydrated";
import { fetchPlants } from "@/hooks/use-plants";
import { fetchTents } from "@/hooks/use-tents";
import { Navigate, useNavigate, useSearchParams, Link } from "@/lib/react-router-compat";
import { ArrowLeft, Leaf, Gauge, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BrandLogo from "@/components/BrandLogo";
import { usePageSeo } from "@/hooks/usePageSeo";
import { AuthInlineMessage, AuthPasswordField, AuthTextField } from "@/components/AuthFormField";
import {
  validateResetEmail,
  buildResetRedirectUrl,
  GENERIC_RESET_REQUEST_SUCCESS,
  MIN_PASSWORD_LENGTH,
  SIGN_IN_PASSWORD_REQUIRED,
} from "@/lib/passwordResetRules";
import {
  DEFAULT_RESET_EMAIL_COOLDOWN_MS,
  RESET_RESEND_COOLDOWN_HINT,
  RESET_RESEND_FAILURE_MESSAGE,
  RESET_RESEND_SUCCESS_MESSAGE,
  buildResetResendLabel,
  canResendResetEmail,
  resetEmailCooldownRemainingMs,
} from "@/lib/passwordResetResendRules";

import {
  sanitizeAuthError,
  classifyAuthError,
  EMAIL_VERIFICATION_REQUIRED_MESSAGE,
  RESEND_VERIFICATION_GENERIC_SUCCESS,
  RESEND_VERIFICATION_GENERIC_FAILURE,
} from "@/lib/authErrorRules";
import { resolveKnownRouteReturnTo } from "@/lib/authRedirectRules";
import {
  buildSignupEmailRedirectUrl,
  resolveSignupAcquisitionSource,
} from "@/lib/signupAcquisitionRules";
import { trackPricingEvent } from "@/lib/pricingAnalytics";
import { trackFunnelEvent } from "@/lib/funnelAnalytics";
import {
  QUICK_LOG_START_ROOM_TIMEOUT_MS,
  resolveReturningSignInRoute,
  type QuickLogStartGrow,
} from "@/lib/quickLogStartScreenTargetRules";
import { getStartScreenChoice, routeForStartScreen } from "@/lib/startScreenPreferences";
import { applyPostgrestAbortSignal, isSupabaseAbortError } from "@/lib/supabaseAbort";
import {
  acceptancePayloadsForCurrentAgreements,
  recordOwnAgreementAcceptances,
  type AgreementAcceptanceRpcClient,
} from "@/lib/agreementAcceptanceService";
import { resolveSignupCompletionDisposition } from "@/lib/signupCompletionRules";
import { SignupCheckEmailPanel } from "@/components/SignupCheckEmailPanel";
import { AuthLinkErrorNotice } from "@/components/AuthLinkErrorNotice";
import { AUTH_LINK_ERROR_AUTH_HINT } from "@/constants/authLinkErrorCopy";
import type { AuthLinkErrorKind } from "@/lib/authLinkErrorRules";
import {
  acknowledgeAuthLinkError,
  readPendingAuthLinkError,
} from "@/lib/authLinkErrorNoticeService";
import {
  buildSignupAgreementsMetadata,
  SIGNUP_AGREEMENTS_METADATA_KEY,
} from "@/lib/signupAgreementCarryOverRules";
import {
  DEFAULT_VERIFICATION_COOLDOWN_MS,
  VERIFICATION_COOLDOWN_HINT,
  canResendVerification,
  formatVerificationCooldown,
  verificationCooldownRemainingMs,
} from "@/lib/emailVerificationRules";
import {
  AUTH_MODE_TABS,
  AUTH_TAB_LIST_CLASSNAME,
  getAuthPageTitle,
  getAuthTabTriggerClassName,
  type AuthMode,
} from "@/lib/authModeTabRules";
import { lovable } from "@/integrations/lovable/index";
import {
  clearPendingOAuthSignupAcquisition,
  savePendingOAuthSignupAcquisition,
} from "@/lib/oauthSignupAcquisitionRules";
import { buildSignupReferralMetadata, resolveReferralCode } from "@/lib/referralCaptureRules";
import {
  clearPendingOAuthReferral,
  savePendingOAuthReferral,
} from "@/lib/oauthReferralCaptureRules";
import {
  clearPendingOAuthPostAuthRedirect,
  savePendingOAuthPostAuthRedirect,
} from "@/lib/oauthPostAuthRedirectRules";
import {
  AUTH_CRASHED_TAB_RELOAD_COPY,
  AUTH_CRASHED_TAB_RELOAD_TESTID,
} from "@/constants/authSessionCopy";

export default function Auth() {
  const { user, loading } = useAuth();
  const hydrated = useHydrated();
  const nav = useNavigate();
  const [search] = useSearchParams();
  const explicitRedirect = useMemo(() => {
    // Manifest-validated: only same-origin paths the app actually mounts are
    // restored after sign-in (deep-link return-to; open-redirect safe).
    return resolveKnownRouteReturnTo(search.get("redirectTo"));
  }, [search]);
  const redirectTo = explicitRedirect ?? "/";
  const signupSource = useMemo(() => resolveSignupAcquisitionSource(search), [search]);
  // Referral claim (?ref=<code>) — attribution-only ride-along; the grant is
  // server-gated on email confirmation (see referralCaptureRules).
  const referralMetadata = useMemo(() => buildSignupReferralMetadata(search), [search]);
  const requestedMode: AuthMode = (() => {
    const raw = search.get("mode");
    if (raw === "signup" || raw === "forgot" || raw === "signin") return raw;
    return "signin";
  })();
  const [mode, setMode] = useState<AuthMode>(requestedMode);

  useEffect(() => {
    setMode(requestedMode);
  }, [requestedMode]);

  usePageSeo({
    title: getAuthPageTitle(mode),
    description:
      "Sign in or create your Verdant Grow Diary account to log grows, sensor snapshots, and cautious AI coaching.",
    path: "/auth",
    noindex: true,
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const [signInError, setSignInError] = useState<string | null>(null);
  const [verifyRequired, setVerifyRequired] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [resendLastAttemptAt, setResendLastAttemptAt] = useState<number | null>(null);
  const [resendNowTick, setResendNowTick] = useState<number>(() => Date.now());
  const [signUpError, setSignUpError] = useState<string | null>(null);
  const [signUpSuccess, setSignUpSuccess] = useState<string | null>(null);
  // Address an email signup is waiting to confirm; swaps the form for the
  // check-your-email panel. Cleared by "Use a different email".
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  // An emailed link that came back with an auth error (expired, already used).
  // Read after mount: the server render has no access to the return hash.
  const [linkError, setLinkError] = useState<AuthLinkErrorKind | null>(null);
  useEffect(() => {
    setLinkError(readPendingAuthLinkError());
  }, []);
  function dismissLinkError() {
    acknowledgeAuthLinkError();
    setLinkError(null);
  }
  const [magicBusy, setMagicBusy] = useState(false);
  const [magicNotice, setMagicNotice] = useState<string | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  async function signInWithGoogle() {
    if (googleBusy) return;
    const shouldRecordSignupSource = mode === "signup" && signupSource !== null;
    if (shouldRecordSignupSource) {
      savePendingOAuthSignupAcquisition(signupSource);
    } else {
      clearPendingOAuthSignupAcquisition();
    }
    // Referral bridge: options.data does not round-trip managed OAuth, so the
    // sanitized ?ref code rides sessionStorage to the post-session redeem
    // flush. Saved in any mode (a new referee may land on the signin tab);
    // the server's fresh-attribution age gate makes stray saves harmless.
    const oauthReferralCode = resolveReferralCode(search);
    if (oauthReferralCode) {
      savePendingOAuthReferral(oauthReferralCode);
    } else {
      clearPendingOAuthReferral();
    }
    // Google returns to the configured public origin. Preserve one
    // manifest-validated, non-transitional destination for the post-OAuth
    // root handoff.
    if (explicitRedirect) {
      savePendingOAuthPostAuthRedirect(explicitRedirect);
    } else {
      clearPendingOAuthPostAuthRedirect();
    }
    setGoogleBusy(true);
    setGoogleError(null);
    try {
      // redirect_uri MUST be a same-origin public URL, not a protected route.
      // The one-shot destination is applied after Supabase reports a session.
      // Signup analytics wait for that session: this click is also a returning
      // Google sign-in, and the browser leaves the page before a user exists.
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        if (shouldRecordSignupSource) clearPendingOAuthSignupAcquisition();
        clearPendingOAuthPostAuthRedirect();
        setGoogleError("Google sign-in didn't complete. Please try again.");
        return;
      }
      if (result.redirected) return; // browser redirects to Google
      // A session is already here, so the one-shot handoff is consumed now.
      // An explicit safe return leaves immediately. The plant route waits
      // until `user` is set and only applies when there is no explicit target.
      clearPendingOAuthPostAuthRedirect();
      if (explicitRedirect) nav(explicitRedirect, { replace: true });
    } catch {
      if (shouldRecordSignupSource) clearPendingOAuthSignupAcquisition();
      clearPendingOAuthPostAuthRedirect();
      setGoogleError("Google sign-in didn't complete. Please try again.");
    } finally {
      setGoogleBusy(false);
    }
  }

  const [signInEmailError, setSignInEmailError] = useState<string | null>(null);
  const [signInPasswordError, setSignInPasswordError] = useState<string | null>(null);

  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSent, setForgotSent] = useState(false);

  const [resetResendBusy, setResetResendBusy] = useState(false);
  const [resetResendNotice, setResetResendNotice] = useState<string | null>(null);
  const [resetResendLastAttemptAt, setResetResendLastAttemptAt] = useState<number | null>(null);
  const [resetResendNowTick, setResetResendNowTick] = useState<number>(() => Date.now());

  const signInEmailRef = useRef<HTMLInputElement>(null);

  const signUpEmailRef = useRef<HTMLInputElement>(null);
  const forgotEmailRef = useRef<HTMLInputElement>(null);

  const savedStartScreen = user ? getStartScreenChoice(user.id) : null;
  const needsQuickLogPlant = !explicitRedirect && savedStartScreen === "quickLog";
  const [quickLogRoom, setQuickLogRoom] = useState<{
    userId: string;
    plants: Awaited<ReturnType<typeof fetchPlants>>;
    tents: Awaited<ReturnType<typeof fetchTents>>;
    grows: QuickLogStartGrow[];
  } | null>(null);

  useEffect(() => {
    const userId = user?.id;
    if (!needsQuickLogPlant || !userId) return;
    let settled = false;
    const emptyRoom = {
      userId,
      plants: [],
      tents: [],
      grows: [] as QuickLogStartGrow[],
    };
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      controller.abort();
      setQuickLogRoom(emptyRoom);
    }, QUICK_LOG_START_ROOM_TIMEOUT_MS);
    const growsQuery = applyPostgrestAbortSignal(
      supabase.from("grows").select("id,is_archived"),
      controller.signal,
    );
    void Promise.all([fetchPlants(controller.signal), fetchTents(controller.signal), growsQuery])
      .then(([plants, tents, growsResult]) => {
        if (settled) return;
        if (growsResult.error) throw growsResult.error;
        settled = true;
        window.clearTimeout(timer);
        setQuickLogRoom({
          userId,
          plants,
          tents,
          grows: growsResult.data ?? [],
        });
      })
      .catch((error: unknown) => {
        if (settled || isSupabaseAbortError(error)) return;
        settled = true;
        window.clearTimeout(timer);
        setQuickLogRoom(emptyRoom);
      });
    return () => {
      settled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [needsQuickLogPlant, user?.id]);

  const quickLogRoomForUser = quickLogRoom?.userId === user?.id ? quickLogRoom : null;

  function postSignInTarget(): string | null {
    if (explicitRedirect) return explicitRedirect;
    if (!user) return null;
    if (needsQuickLogPlant && !quickLogRoomForUser) return null;
    if (savedStartScreen === "quickLog") {
      return resolveReturningSignInRoute({
        savedChoice: "quickLog",
        plants: quickLogRoomForUser?.plants ?? [],
        tents: quickLogRoomForUser?.tents ?? [],
        grows: quickLogRoomForUser?.grows ?? [],
      });
    }
    return savedStartScreen ? routeForStartScreen(savedStartScreen) : "/onboarding";
  }

  const signInTarget = user ? postSignInTarget() : null;

  useEffect(() => {
    if (user && signInTarget) nav(signInTarget, { replace: true });
  }, [user, nav, signInTarget]);

  useEffect(() => {
    if (mode !== "signup") return;
    trackPricingEvent("signup_page_view", { source: signupSource ?? "direct" });
  }, [mode, signupSource]);

  // While a verification-resend cooldown is active, tick once a second so
  // the countdown label updates and the button re-enables on its own.
  useEffect(() => {
    if (resendLastAttemptAt == null) return;
    if (canResendVerification(Date.now(), resendLastAttemptAt)) return;
    const id = window.setInterval(() => {
      setResendNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendLastAttemptAt, resendNowTick]);

  // Same one-second tick for the "Resend reset email" cooldown.
  useEffect(() => {
    if (resetResendLastAttemptAt == null) return;
    if (
      canResendResetEmail(Date.now(), resetResendLastAttemptAt, DEFAULT_RESET_EMAIL_COOLDOWN_MS)
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setResetResendNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [resetResendLastAttemptAt, resetResendNowTick]);

  // SSR/hydration contract: the server has no session (auth state lives in
  // sessionStorage), so it renders null here via `loading`. The client's
  // hydration render must produce the same output — gating on `hydrated`
  // guarantees that even when the session resolves before this lazy route
  // subtree hydrates. Without the gate, the server (no form) and client
  // (form) disagreed, React discarded the SSR tree, and the regenerated page
  // read empty search params, silently dropping ?redirectTo deep-link
  // restoration after sign-in.
  if (!hydrated || loading) return null;

  if (user) {
    if (!signInTarget) return null;
    return <Navigate to={signInTarget} replace />;
  }

  const resendCooldownActive = !canResendVerification(
    resendNowTick,
    resendLastAttemptAt,
    DEFAULT_VERIFICATION_COOLDOWN_MS,
  );
  const resendCooldownRemainingMs = verificationCooldownRemainingMs(
    resendNowTick,
    resendLastAttemptAt,
    DEFAULT_VERIFICATION_COOLDOWN_MS,
  );
  const resendDisabled = resendBusy || resendCooldownActive;
  const resendLabel = resendBusy
    ? "Sending verification email…"
    : resendCooldownActive
      ? formatVerificationCooldown(resendCooldownRemainingMs)
      : "Resend verification email";

  const resetResendCooldownActive = !canResendResetEmail(
    resetResendNowTick,
    resetResendLastAttemptAt,
    DEFAULT_RESET_EMAIL_COOLDOWN_MS,
  );
  const resetResendCooldownRemainingMs = resetEmailCooldownRemainingMs(
    resetResendNowTick,
    resetResendLastAttemptAt,
    DEFAULT_RESET_EMAIL_COOLDOWN_MS,
  );
  const resetResendDisabled =
    resetResendBusy || resetResendCooldownActive || forgotEmail.trim().length === 0;
  const resetResendLabel = buildResetResendLabel(resetResendBusy, resetResendCooldownRemainingMs);

  async function resendVerification() {
    if (resendBusy) return;
    if (!canResendVerification(Date.now(), resendLastAttemptAt, DEFAULT_VERIFICATION_COOLDOWN_MS)) {
      return;
    }
    setResendBusy(true);
    setResendNotice(null);
    try {
      const supaAny = supabase.auth as unknown as {
        resend?: (args: { type: "signup"; email: string }) => Promise<{ error: unknown }>;
      };
      if (typeof supaAny.resend === "function") {
        await supaAny.resend({ type: "signup", email });
      }
      setResendNotice(RESEND_VERIFICATION_GENERIC_SUCCESS);
    } catch {
      setResendNotice(RESEND_VERIFICATION_GENERIC_FAILURE);
    } finally {
      // Apply cooldown on both success and failure to discourage hammering.
      setResendBusy(false);
      const stamp = Date.now();
      setResendLastAttemptAt(stamp);
      setResendNowTick(stamp);
    }
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setSignInError(null);
    setVerifyRequired(false);
    setResendNotice(null);
    const emailCheck = validateResetEmail(email);
    const passwordMissing = password.length === 0;
    if (!emailCheck.ok || passwordMissing) {
      setSignInEmailError(emailCheck.ok ? null : emailCheck.message);
      setSignInPasswordError(passwordMissing ? SIGN_IN_PASSWORD_REQUIRED : null);
      if (!emailCheck.ok) signInEmailRef.current?.focus();
      else document.getElementById("signin-password")?.focus();
      return;
    }
    setSignInEmailError(null);
    setSignInPasswordError(null);
    setBusy(true);
    // We never log the raw Supabase error — it can leak rate-limit timing
    // or other account-state hints. Always show the friendly copy.
    const { error } = await supabase.auth.signInWithPassword({
      email: emailCheck.email,
      password,
    });
    setBusy(false);
    if (error) {
      if (classifyAuthError(error) === "emailNotConfirmed") {
        setVerifyRequired(true);
        return;
      }
      setSignInError(sanitizeAuthError("signIn", error));
      signInEmailRef.current?.focus();
      return;
    }
    if (explicitRedirect) nav(explicitRedirect, { replace: true });
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setSignUpError(null);
    setSignUpSuccess(null);
    setConsentError(null);
    if (!consentAccepted) {
      setConsentError("Please accept the Terms of Service and Privacy Policy to continue.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setSignUpError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    // Acquisition reporting must never participate in the auth.users INSERT.
    // Queue the allowlisted source for the existing auth.uid()-scoped RPC after
    // a session exists; production may temporarily lack analytics objects, but
    // that must not roll back account creation.
    if (signupSource) {
      savePendingOAuthSignupAcquisition(signupSource);
    } else {
      clearPendingOAuthSignupAcquisition();
    }
    setBusy(true);
    trackPricingEvent("signup_started", { source: signupSource ?? "direct" });
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: buildSignupEmailRedirectUrl(window.location.origin, explicitRedirect),
        // Analytics-only first touch. raw_user_meta_data is user-editable and
        // must never be used for roles, billing, credits, or entitlements.
        // The explicit boolean opt-in is copied by the auth trigger so it also
        // survives confirmation-required signups that have no session yet.
        // signup_agreements: the agreement versions ticked on this form, so a
        // confirmation-required signup is not asked again after confirming.
        data: {
          ...referralMetadata,
          marketing_opt_in: marketingOptIn,
          [SIGNUP_AGREEMENTS_METADATA_KEY]: buildSignupAgreementsMetadata(),
        },
      },
    });
    if (error) {
      if (signupSource) clearPendingOAuthSignupAcquisition();
      setBusy(false);
      trackPricingEvent("signup_failed", {
        source: signupSource ?? "direct",
        reason: "auth_rejected",
      });
      setSignUpError(sanitizeAuthError("signUp", error));
      signUpEmailRef.current?.focus();
      return;
    }
    // Record acceptance of the current agreement versions. Runs best-effort:
    // if the user must confirm their email first there may be no active
    // session yet, in which case the insert is skipped and the re-consent
    // gate will prompt on first authenticated load. Signup itself must not
    // fail on a consent-log write error.
    // Confirmation-required signups have a user id but no authenticated
    // session, so protected writes would only add RLS-denied round trips before
    // the inbox prompt appears. The auth trigger already copied the explicit
    // marketing choice from metadata; the write below is a session-path backup.
    if (data?.user?.id && data.session) {
      try {
        const payloads = acceptancePayloadsForCurrentAgreements(
          typeof navigator !== "undefined" ? navigator.userAgent : null,
        );
        // Server sets user_id from auth.uid(); never client-trusted user_id.
        await recordOwnAgreementAcceptances(
          supabase as unknown as AgreementAcceptanceRpcClient,
          payloads,
        );
      } catch {
        // Non-fatal — re-consent gate will catch missing acceptance later.
      }
      // Persist the marketing opt-in choice. Explicit user action only —
      // default remains false server-side, so a failure here means the
      // user simply stays opted out.
      try {
        await supabase.from("profiles").upsert(
          {
            user_id: data.user.id,
            marketing_opt_in: marketingOptIn,
            marketing_opt_in_at: marketingOptIn ? new Date().toISOString() : null,
          },
          { onConflict: "user_id" },
        );
      } catch {
        // Non-fatal.
      }
    }
    setBusy(false);
    trackPricingEvent("signup_completed", { source: signupSource ?? "direct" });
    trackFunnelEvent("signup", { method: "email" });
    setPassword("");
    if (resolveSignupCompletionDisposition(data) === "verification_required") {
      trackPricingEvent("signup_verification_required", {
        source: signupSource ?? "direct",
      });
      setSignUpSuccess(
        "Account created. Check your inbox and open the verification link to continue.",
      );
      setPendingVerificationEmail(email.trim());
      return;
    }
    if (explicitRedirect) {
      nav(explicitRedirect, { replace: true });
      return;
    }
    setSignUpSuccess("Welcome to Verdant. Your account is ready.");
  }

  async function sendMagicLink() {
    if (magicBusy) return;
    setMagicNotice(null);
    setSignInError(null);
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setSignInError("Enter your email address to receive a sign-in link.");
      signInEmailRef.current?.focus();
      return;
    }
    setMagicBusy(true);
    try {
      // Generic response regardless of account existence — do not leak
      // whether the address is registered. `shouldCreateUser: false` keeps
      // magic link a sign-in mechanism, not a covert signup.
      await supabase.auth.signInWithOtp({
        email: trimmed,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}${redirectTo}`,
        },
      });
    } catch {
      /* swallow — generic notice below */
    } finally {
      setMagicBusy(false);
      setMagicNotice(
        "If an account exists for that email, we've sent a sign-in link. Check your inbox.",
      );
      if (linkError) dismissLinkError();
    }
  }

  async function sendResetEmailTo(email: string): Promise<{ error: unknown }> {
    // Best-effort send. We do NOT branch on the success/failure shape in a
    // way that reveals account existence. Network/rate-limit errors get a
    // generic retry copy; success path uses GENERIC_RESET_REQUEST_SUCCESS.
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: buildResetRedirectUrl(window.location.origin),
    });
    return { error };
  }

  async function requestReset(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setForgotError(null);
    const v = validateResetEmail(forgotEmail);
    if ("message" in v) {
      setForgotError(v.message);
      forgotEmailRef.current?.focus();
      return;
    }
    setBusy(true);
    const { error } = await sendResetEmailTo(v.email);
    setBusy(false);
    if (error) {
      setForgotError(sanitizeAuthError("forgotPassword", error));
      forgotEmailRef.current?.focus();
      return;
    }
    setForgotSent(true);
    setResetResendNotice(null);
    setResetResendLastAttemptAt(null);
    setResetResendNowTick(Date.now());
  }

  async function resendResetEmail() {
    if (resetResendBusy) return;
    if (
      !canResendResetEmail(Date.now(), resetResendLastAttemptAt, DEFAULT_RESET_EMAIL_COOLDOWN_MS)
    ) {
      return;
    }
    setResetResendBusy(true);
    setResetResendNotice(null);
    try {
      const v = validateResetEmail(forgotEmail);
      if ("message" in v) {
        setResetResendNotice(RESET_RESEND_FAILURE_MESSAGE);
        return;
      }
      const { error } = await sendResetEmailTo(v.email);
      setResetResendNotice(error ? RESET_RESEND_FAILURE_MESSAGE : RESET_RESEND_SUCCESS_MESSAGE);
    } catch {
      setResetResendNotice(RESET_RESEND_FAILURE_MESSAGE);
    } finally {
      // Apply cooldown on both success and failure to discourage hammering.
      setResetResendBusy(false);
      const stamp = Date.now();
      setResetResendLastAttemptAt(stamp);
      setResetResendNowTick(stamp);
    }
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to home
          </Link>
        </div>

        <div className="flex items-center gap-3 mb-6">
          <BrandLogo size="lg" />
          <div>
            <h1 className="text-3xl font-display font-bold">&nbsp;Verdant Grow Diary</h1>
            <p className="text-sm text-muted-foreground">
              Your grow-room operating system for logs, sensor truth, cautious AI, and
              grower-approved actions.
            </p>
          </div>
        </div>

        <div className="glass rounded-2xl p-6">
          <Tabs
            value={mode}
            onValueChange={(v) => {
              setMode(v as AuthMode);
              setSignInError(null);
              setSignInEmailError(null);
              setSignInPasswordError(null);
              setSignUpError(null);
              setForgotError(null);
              setForgotSent(false);
              setResetResendNotice(null);
            }}
          >
            <TabsList className={AUTH_TAB_LIST_CLASSNAME}>
              {AUTH_MODE_TABS.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className={getAuthTabTriggerClassName(tab.value)}
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="signin">
              {linkError ? (
                <AuthLinkErrorNotice
                  kind={linkError}
                  hint={AUTH_LINK_ERROR_AUTH_HINT}
                  onDismiss={dismissLinkError}
                />
              ) : null}
              <form onSubmit={signIn} noValidate className="grid gap-3" aria-label="Sign in">
                <AuthTextField
                  id="signin-email"
                  label="Email"
                  inputRef={signInEmailRef}
                  value={email}
                  onChange={(next) => {
                    setEmail(next);
                    if (signInEmailError) setSignInEmailError(null);
                  }}
                  ariaInvalid={!!signInEmailError || !!signInError}
                  ariaDescribedBy={
                    [
                      signInEmailError ? "signin-email-error" : null,
                      signInError ? "signin-error" : null,
                    ]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                  required
                />
                {signInEmailError ? (
                  <AuthInlineMessage id="signin-email-error" role="alert" tone="error">
                    {signInEmailError}
                  </AuthInlineMessage>
                ) : null}
                <AuthPasswordField
                  id="signin-password"
                  label="Password"
                  value={password}
                  onChange={(next) => {
                    setPassword(next);
                    if (signInPasswordError) setSignInPasswordError(null);
                  }}
                  showPassword={showPassword}
                  onToggleShowPassword={() => setShowPassword((v) => !v)}
                  autoComplete="current-password"
                  ariaInvalid={!!signInPasswordError || !!signInError}
                  ariaDescribedBy={
                    [
                      signInPasswordError ? "signin-password-error" : null,
                      signInError ? "signin-error" : null,
                    ]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                  required
                />
                {signInPasswordError ? (
                  <AuthInlineMessage id="signin-password-error" role="alert" tone="error">
                    {signInPasswordError}
                  </AuthInlineMessage>
                ) : null}
                <div className="flex justify-end -mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setForgotEmail(email);
                      setSignInError(null);
                      setVerifyRequired(false);
                      setForgotError(null);
                      setForgotSent(false);
                      // focus handled on next paint
                      window.setTimeout(() => forgotEmailRef.current?.focus(), 0);
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded"
                  >
                    Forgot password?
                  </button>
                </div>
                {signInError ? (
                  <AuthInlineMessage id="signin-error" role="alert" tone="error">
                    {signInError}
                  </AuthInlineMessage>
                ) : null}
                {verifyRequired ? (
                  <div className="grid gap-2 rounded-md border border-border/50 p-3 bg-secondary/30">
                    <p role="alert" className="text-xs text-foreground">
                      {EMAIL_VERIFICATION_REQUIRED_MESSAGE}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resendDisabled}
                      aria-busy={resendBusy}
                      onClick={resendVerification}
                    >
                      {resendLabel}
                    </Button>
                    {resendCooldownActive && !resendBusy ? (
                      <p
                        role="status"
                        aria-live="polite"
                        className="text-[11px] text-muted-foreground"
                      >
                        {VERIFICATION_COOLDOWN_HINT}
                      </p>
                    ) : null}
                    {resendNotice ? <AuthInlineMessage>{resendNotice}</AuthInlineMessage> : null}
                  </div>
                ) : null}
                <Button
                  type="submit"
                  disabled={busy}
                  aria-busy={busy}
                  className="gradient-leaf text-primary-foreground"
                >
                  {busy ? "Signing in…" : "Sign in"}
                </Button>
                <div className="grid gap-2 pt-2 border-t border-border/40 mt-1">
                  <p className="text-[11px] text-muted-foreground">
                    Prefer not to type a password? We can email you a one-time sign-in link instead.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={magicBusy}
                    aria-busy={magicBusy}
                    onClick={sendMagicLink}
                  >
                    {magicBusy ? "Sending sign-in link…" : "Email me a sign-in link"}
                  </Button>
                  {magicNotice ? (
                    <AuthInlineMessage role="status">{magicNotice}</AuthInlineMessage>
                  ) : null}
                </div>
              </form>
              {/* Sign-in help sits below the form so the email field comes first
                  (field-notebook walk, 2026-11-19, friction item 12). */}
              <div className="mt-3" data-testid="auth-signin-help">
                <p className="text-xs text-muted-foreground mb-3">
                  Sign-in is kept separately in each tab. If you opened a new tab, sign in here or
                  return to your signed-in tab.
                </p>
                <p
                  className="text-xs text-muted-foreground mb-3"
                  data-testid={AUTH_CRASHED_TAB_RELOAD_TESTID}
                >
                  {AUTH_CRASHED_TAB_RELOAD_COPY}
                </p>
                <p className="text-xs text-muted-foreground mb-3">
                  Use the email and password you used to create your Verdant account.
                </p>
              </div>
              <div className="relative my-4" aria-hidden="true">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border/50" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-background px-2 text-[11px] uppercase tracking-widest text-muted-foreground">
                    Or
                  </span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={signInWithGoogle}
                disabled={googleBusy}
                aria-busy={googleBusy}
                data-testid="auth-google-signin"
                className="w-full"
              >
                {googleBusy ? "Opening Google…" : "Continue with Google"}
              </Button>
              {googleError ? (
                <AuthInlineMessage role="alert" tone="error">
                  {googleError}
                </AuthInlineMessage>
              ) : null}
            </TabsContent>

            <TabsContent value="signup">
              <p className="text-xs text-muted-foreground mb-3">
                New here? Create an account to start your grow diary.
              </p>
              {pendingVerificationEmail ? (
                <SignupCheckEmailPanel
                  email={pendingVerificationEmail}
                  resendLabel={resendLabel}
                  resendDisabled={resendDisabled}
                  resendBusy={resendBusy}
                  onResend={resendVerification}
                  cooldownHint={
                    resendCooldownActive && !resendBusy ? VERIFICATION_COOLDOWN_HINT : null
                  }
                  resendNotice={resendNotice}
                  onUseDifferentEmail={() => {
                    setPendingVerificationEmail(null);
                    setSignUpSuccess(null);
                    setResendNotice(null);
                    requestAnimationFrame(() => signUpEmailRef.current?.focus());
                  }}
                  onSignIn={() => setMode("signin")}
                />
              ) : (
                <form onSubmit={signUp} noValidate className="grid gap-3" aria-label="Create account">
                  <AuthTextField
                    id="signup-email"
                    label="Email"
                    inputRef={signUpEmailRef}
                    value={email}
                    onChange={setEmail}
                    ariaInvalid={!!signUpError}
                    ariaDescribedBy={signUpError ? "signup-error" : undefined}
                    required
                  />
                  <AuthPasswordField
                    id="signup-password"
                    label="Password"
                    value={password}
                    onChange={setPassword}
                    showPassword={showPassword}
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD_LENGTH}
                    hintId="signup-password-hint"
                    hint={`Minimum ${MIN_PASSWORD_LENGTH} characters.`}
                    required
                  />
                  {signUpError ? (
                    <AuthInlineMessage id="signup-error" role="alert" tone="error">
                      {signUpError}
                    </AuthInlineMessage>
                  ) : null}
                  {signUpSuccess ? (
                    <div className="grid gap-2 rounded-md border border-border/50 p-3 bg-secondary/30">
                      <AuthInlineMessage>{signUpSuccess}</AuthInlineMessage>
                      <p className="text-[11px] text-muted-foreground">
                        Didn't get the email? Check your spam folder, or resend it.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={resendDisabled || email.trim().length === 0}
                        aria-busy={resendBusy}
                        onClick={resendVerification}
                      >
                        {resendLabel}
                      </Button>
                      {resendCooldownActive && !resendBusy ? (
                        <p
                          role="status"
                          aria-live="polite"
                          className="text-[11px] text-muted-foreground"
                        >
                          {VERIFICATION_COOLDOWN_HINT}
                        </p>
                      ) : null}
                      {resendNotice ? <AuthInlineMessage>{resendNotice}</AuthInlineMessage> : null}
                    </div>
                  ) : null}
                  <div className="flex items-start gap-2 pt-1">
                    <Checkbox
                      id="signup-consent"
                      checked={consentAccepted}
                      onCheckedChange={(v) => {
                        setConsentAccepted(v === true);
                        if (v === true) setConsentError(null);
                      }}
                      aria-invalid={!!consentError}
                      aria-describedby={consentError ? "signup-consent-error" : undefined}
                      className="mt-0.5"
                    />
                    <label
                      htmlFor="signup-consent"
                      className="text-xs text-muted-foreground leading-snug"
                    >
                      I agree to the{" "}
                      <Link
                        to="/terms"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 hover:text-foreground"
                      >
                        Terms of Service
                      </Link>{" "}
                      and{" "}
                      <Link
                        to="/privacy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 hover:text-foreground"
                      >
                        Privacy Policy
                      </Link>
                      .
                    </label>
                  </div>
                  <div className="flex items-start gap-2">
                    <Checkbox
                      id="signup-marketing"
                      checked={marketingOptIn}
                      onCheckedChange={(v) => setMarketingOptIn(v === true)}
                      className="mt-0.5"
                    />
                    <label
                      htmlFor="signup-marketing"
                      className="text-xs text-muted-foreground leading-snug"
                    >
                      Send me occasional product updates and grow tips from Verdant. Optional — you
                      can change this any time in settings.
                    </label>
                  </div>
                  {consentError ? (
                    <AuthInlineMessage id="signup-consent-error" role="alert" tone="error">
                      {consentError}
                    </AuthInlineMessage>
                  ) : null}
                  <Button
                    type="submit"
                    disabled={busy || !!signUpSuccess}
                    aria-busy={busy}
                    className="gradient-leaf text-primary-foreground"
                  >
                    {busy
                      ? "Creating account…"
                      : signUpSuccess
                        ? "Account created"
                        : "Create account"}
                  </Button>
                </form>
              )}
              <div className="relative my-4" aria-hidden="true">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border/50" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-background px-2 text-[11px] uppercase tracking-widest text-muted-foreground">
                    Or
                  </span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={signInWithGoogle}
                disabled={googleBusy}
                aria-busy={googleBusy}
                data-testid="auth-google-signup"
                className="w-full"
              >
                {googleBusy ? "Opening Google…" : "Continue with Google"}
              </Button>
              {googleError ? (
                <AuthInlineMessage role="alert" tone="error">
                  {googleError}
                </AuthInlineMessage>
              ) : null}
            </TabsContent>

            <TabsContent value="forgot">
              <p className="text-xs text-muted-foreground mb-3">
                Forgot your password? We'll email you a secure reset link.
              </p>
              {forgotSent ? (
                <div className="grid gap-3" role="status" aria-live="polite">
                  <p className="text-sm text-muted-foreground">{GENERIC_RESET_REQUEST_SUCCESS}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={resetResendDisabled}
                    aria-busy={resetResendBusy}
                    onClick={resendResetEmail}
                  >
                    {resetResendLabel}
                  </Button>
                  {resetResendCooldownActive && !resetResendBusy ? (
                    <p
                      role="status"
                      aria-live="polite"
                      className="text-[11px] text-muted-foreground"
                    >
                      {RESET_RESEND_COOLDOWN_HINT}
                    </p>
                  ) : null}
                  {resetResendNotice ? (
                    <AuthInlineMessage>{resetResendNotice}</AuthInlineMessage>
                  ) : null}
                </div>
              ) : (
                <form
                  onSubmit={requestReset}
                  noValidate
                  className="grid gap-3"
                  aria-label="Forgot password"
                >
                  <AuthTextField
                    id="forgot-email"
                    label="Email"
                    inputRef={forgotEmailRef}
                    value={forgotEmail}
                    onChange={(next) => {
                      setForgotEmail(next);
                      if (forgotError) setForgotError(null);
                    }}
                    ariaInvalid={!!forgotError}
                    ariaDescribedBy={forgotError ? "forgot-email-error" : undefined}
                  />
                  {forgotError ? (
                    <AuthInlineMessage id="forgot-email-error" role="alert" tone="error">
                      {forgotError}
                    </AuthInlineMessage>
                  ) : null}
                  <Button
                    type="submit"
                    disabled={busy}
                    aria-busy={busy}
                    className="gradient-leaf text-primary-foreground"
                  >
                    {busy ? "Sending reset link…" : "Send reset link"}
                  </Button>
                </form>
              )}
            </TabsContent>
          </Tabs>
        </div>

        <ul
          aria-label="What Verdant stands for"
          className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-muted-foreground"
        >
          <li className="flex items-center gap-2 rounded-lg border border-border/40 bg-secondary/20 px-3 py-2">
            <Leaf className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
            <span>Plant memory</span>
          </li>
          <li className="flex items-center gap-2 rounded-lg border border-border/40 bg-secondary/20 px-3 py-2">
            <Gauge className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
            <span>Sensor truth</span>
          </li>
          <li className="flex items-center gap-2 rounded-lg border border-border/40 bg-secondary/20 px-3 py-2">
            <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
            <span>Grower-approved action</span>
          </li>
        </ul>

        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          By continuing, you agree to Verdant's{" "}
          <Link to="/terms" className="underline underline-offset-2 hover:text-foreground">
            Terms of Service
          </Link>{" "}
          &amp;{" "}
          <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
