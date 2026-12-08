/**
 * Copy for the "check your email" state shown after an email signup that
 * must confirm its address before signing in. Pinned here so tests assert
 * exact strings and the page stays a presenter.
 */
export const SIGNUP_CHECK_EMAIL_COPY = {
  heading: "Check your email",
  sentTo: "We sent a confirmation link to",
  next: "Open it to finish setting up Verdant. The link signs you in.",
  spamHint: "Didn't get it? Check your spam folder, or send it again.",
  differentEmail: "Use a different email",
  signInPrompt: "Already confirmed?",
  signInAction: "Sign in",
} as const;
