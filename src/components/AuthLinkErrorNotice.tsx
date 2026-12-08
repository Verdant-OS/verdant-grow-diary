import type { ReactNode } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AUTH_LINK_ERROR_COPY, AUTH_LINK_ERROR_DISMISS } from "@/constants/authLinkErrorCopy";
import type { AuthLinkErrorKind } from "@/lib/authLinkErrorRules";

export interface AuthLinkErrorNoticeProps {
  kind: AuthLinkErrorKind;
  hint?: string;
  action?: ReactNode;
  onDismiss: () => void;
}

/** Presenter for an emailed link that came back with an auth error. */
export function AuthLinkErrorNotice({ kind, hint, action, onDismiss }: AuthLinkErrorNoticeProps) {
  return (
    <div
      role="alert"
      data-testid="auth-link-error"
      className="mb-3 flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
      <div className="grid flex-1 gap-1">
        <p className="font-medium">{AUTH_LINK_ERROR_COPY[kind]}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
        {action ? <div className="pt-1">{action}</div> : null}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 w-8 p-0"
        aria-label={AUTH_LINK_ERROR_DISMISS}
        onClick={onDismiss}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
