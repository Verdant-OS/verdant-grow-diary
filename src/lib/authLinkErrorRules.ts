import {
  parseOAuthHashFragment,
  shouldPreserveAuthCallbackHash,
} from "@/lib/oauthHashSessionConsumeRules";

/**
 * Why an emailed auth link (magic link, signup confirmation) came back
 * without a session. Read only from the error the auth server put on the
 * return URL — never inferred.
 *
 * GoTrue returns `#error=access_denied&error_code=otp_expired` both when a
 * link is past its expiry and when it was already used (a used token no
 * longer exists), so the two share one kind.
 */
export type AuthLinkErrorKind = "expired_or_used" | "failed";

const EXPIRED_OR_USED_CODES: ReadonlySet<string> = new Set(["otp_expired"]);

export function classifyAuthLinkReturnHash(hash: unknown): AuthLinkErrorKind | null {
  if (typeof hash !== "string" || hash.length === 0) return null;
  // Recovery / invite / email-change returns stay with their own pages
  // (ResetPassword reads its own expired-link state).
  if (shouldPreserveAuthCallbackHash(hash)) return null;
  if (parseOAuthHashFragment(hash).kind !== "provider_error") return null;
  let code = "";
  try {
    code = (new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash).get("error_code") ?? "")
      .trim()
      .toLowerCase();
  } catch {
    code = "";
  }
  return EXPIRED_OR_USED_CODES.has(code) ? "expired_or_used" : "failed";
}
