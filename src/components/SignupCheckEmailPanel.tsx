import { useEffect, useRef } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthInlineMessage } from "@/components/AuthFormField";
import { SIGNUP_CHECK_EMAIL_COPY } from "@/constants/signupVerificationCopy";

export interface SignupCheckEmailPanelProps {
  email: string;
  resendLabel: string;
  resendDisabled: boolean;
  resendBusy: boolean;
  onResend: () => void;
  cooldownHint: string | null;
  resendNotice: string | null;
  onUseDifferentEmail: () => void;
  onSignIn: () => void;
}

/**
 * Replaces the signup form once an email signup is waiting on its
 * confirmation link, so the grower sees one clear next step and the address
 * the link went to. Presenter only: Auth.tsx owns state and the resend call.
 */
export function SignupCheckEmailPanel({
  email,
  resendLabel,
  resendDisabled,
  resendBusy,
  onResend,
  cooldownHint,
  resendNotice,
  onUseDifferentEmail,
  onSignIn,
}: SignupCheckEmailPanelProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => {
    // Move focus to the new state so screen reader and keyboard users hear it.
    headingRef.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby="signup-check-email-heading"
      data-testid="signup-check-email"
      className="grid gap-3 rounded-md border border-border/50 bg-secondary/30 p-4"
    >
      <div className="flex items-center gap-2">
        <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2
          id="signup-check-email-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-base font-semibold outline-none"
        >
          {SIGNUP_CHECK_EMAIL_COPY.heading}
        </h2>
      </div>
      <p className="text-sm">
        {SIGNUP_CHECK_EMAIL_COPY.sentTo} <strong className="break-all">{email}</strong>.
      </p>
      <p className="text-sm text-muted-foreground">{SIGNUP_CHECK_EMAIL_COPY.next}</p>
      <p className="text-[11px] text-muted-foreground">{SIGNUP_CHECK_EMAIL_COPY.spamHint}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={resendDisabled}
        aria-busy={resendBusy}
        onClick={onResend}
      >
        {resendLabel}
      </Button>
      {cooldownHint ? (
        <p role="status" aria-live="polite" className="text-[11px] text-muted-foreground">
          {cooldownHint}
        </p>
      ) : null}
      {resendNotice ? <AuthInlineMessage>{resendNotice}</AuthInlineMessage> : null}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
        <Button type="button" variant="link" className="h-auto p-0" onClick={onUseDifferentEmail}>
          {SIGNUP_CHECK_EMAIL_COPY.differentEmail}
        </Button>
        <span className="text-muted-foreground">
          {SIGNUP_CHECK_EMAIL_COPY.signInPrompt}{" "}
          <Button type="button" variant="link" className="h-auto p-0" onClick={onSignIn}>
            {SIGNUP_CHECK_EMAIL_COPY.signInAction}
          </Button>
        </span>
      </div>
    </section>
  );
}
