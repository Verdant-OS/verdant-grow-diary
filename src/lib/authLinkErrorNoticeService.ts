import {
  peekOAuthReturnHashStash,
  type OAuthHashStashHolder,
} from "@/lib/oauthHashSessionConsumeRules";
import { classifyAuthLinkReturnHash, type AuthLinkErrorKind } from "@/lib/authLinkErrorRules";

/**
 * The before-paint script stashes an error-carrying return hash and strips it
 * from the address bar, and the auth bootstrap then finds no session to set.
 * This reads that retained hash so the sign-in page (or the public landing
 * page, when the link fell back to the site root) can say what happened.
 *
 * One notice per return: once acknowledged (dismissed, or a new link sent),
 * the same retained hash does not raise it again for the rest of the page load.
 */
let acknowledgedHash: string | null = null;

export function readPendingAuthLinkError(
  holder: OAuthHashStashHolder | undefined = typeof window !== "undefined"
    ? (window as OAuthHashStashHolder)
    : undefined,
): AuthLinkErrorKind | null {
  if (!holder) return null;
  const hash = peekOAuthReturnHashStash(holder);
  if (!hash || hash === acknowledgedHash) return null;
  return classifyAuthLinkReturnHash(hash);
}

export function acknowledgeAuthLinkError(
  holder: OAuthHashStashHolder | undefined = typeof window !== "undefined"
    ? (window as OAuthHashStashHolder)
    : undefined,
): void {
  if (!holder) return;
  acknowledgedHash = peekOAuthReturnHashStash(holder);
}

/** Test isolation only. */
export function resetAuthLinkErrorAcknowledgement(): void {
  acknowledgedHash = null;
}
