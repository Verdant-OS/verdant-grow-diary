import type { AuthLinkErrorKind } from "@/lib/authLinkErrorRules";

/** Shown when an emailed sign-in or confirmation link returns an auth error. */
export const AUTH_LINK_ERROR_COPY: Readonly<Record<AuthLinkErrorKind, string>> = Object.freeze({
  expired_or_used: "This sign-in link has expired or was already used. Send a new one.",
  failed: "This sign-in link didn't work. Send a new one.",
});

export const AUTH_LINK_ERROR_AUTH_HINT =
  "Enter your email below and choose “Email me a sign-in link”.";
export const AUTH_LINK_ERROR_LANDING_ACTION = "Send a new link";
export const AUTH_LINK_ERROR_DISMISS = "Dismiss";
