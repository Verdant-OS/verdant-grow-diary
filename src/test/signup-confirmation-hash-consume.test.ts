/**
 * Signup fix 1: an email-confirmation return (`type=signup`) signs the grower
 * in through the same stash → setSession bootstrap as magic links, instead of
 * being left in the address bar for auth-js to read after first paint (the
 * pattern that left magic-link returns signed out in production, #2106).
 *
 * Also pins that magic links still sign in and that password-reset, invite
 * and email-change returns keep their fragment for their own pages.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTH_CALLBACK_HASH_PRESERVE_TYPES,
  consumeOAuthHashSessionIfPresent,
  OAUTH_HASH_EARLY_WIPE_SCRIPT,
  OAUTH_RETURN_HASH_STASH_KEY,
  takeOAuthReturnHashStash,
  type OAuthHashSetSession,
  type OAuthHashStashHolder,
} from "@/lib/oauthHashSessionConsumeRules";

const ACCESS = "fixture-access-token-0123456789";
const REFRESH = "fixture-refresh-0123";
const stashHolder = () => window as unknown as OAuthHashStashHolder & Record<string, unknown>;

function returnTo(path: string, hash: string) {
  window.history.replaceState(window.history.state, "", `${path}${hash}`);
}

function hashFor(type: string) {
  return `#access_token=${ACCESS}&refresh_token=${REFRESH}&expires_in=3600&token_type=bearer&type=${type}`;
}

async function runBootstrap(
  setSession: OAuthHashSetSession = vi.fn(async () => ({ error: null })),
) {
  Function(OAUTH_HASH_EARLY_WIPE_SCRIPT)();
  const stashed = takeOAuthReturnHashStash(stashHolder());
  const outcome = await consumeOAuthHashSessionIfPresent({
    hash: window.location.hash,
    stashedHash: stashed,
    pathname: window.location.pathname,
    search: window.location.search,
    setSession,
    replaceState: (url) => window.history.replaceState(window.history.state, "", url),
  });
  return { outcome, setSession };
}

beforeEach(() => {
  returnTo("/", "");
  delete stashHolder()[OAUTH_RETURN_HASH_STASH_KEY];
});

describe("email-confirmation return signs in", () => {
  it("keeps signup off the preserve list", () => {
    expect(AUTH_CALLBACK_HASH_PRESERVE_TYPES).not.toContain("signup");
  });

  it("consumes a /onboarding confirmation return into a session and clears the tokens", async () => {
    returnTo("/onboarding", hashFor("signup"));
    const { outcome, setSession } = await runBootstrap();
    expect(outcome).toBe("consumed");
    expect(setSession).toHaveBeenCalledTimes(1);
    expect(setSession).toHaveBeenCalledWith({ access_token: ACCESS, refresh_token: REFRESH });
    expect(window.location.pathname).toBe("/onboarding");
    expect(window.location.hash).toBe("");
  });

  it("still signs in a magic-link return (the 2026-10-14 fix stays in place)", async () => {
    returnTo("/", hashFor("magiclink"));
    const { outcome, setSession } = await runBootstrap();
    expect(outcome).toBe("consumed");
    expect(setSession).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe("");
  });

  it.each(["recovery", "invite", "email_change"])(
    "leaves a %s return in the address bar for its own page",
    async (type) => {
      returnTo("/reset-password", hashFor(type));
      const { outcome, setSession } = await runBootstrap();
      expect(outcome).toBe("noop");
      expect(setSession).not.toHaveBeenCalled();
      expect(window.location.hash).toContain(`type=${type}`);
    },
  );

  it("never invents a session from an expired confirmation link", async () => {
    returnTo(
      "/onboarding",
      "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
    );
    const { outcome, setSession } = await runBootstrap();
    expect(outcome).toBe("cleared_without_session");
    expect(setSession).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("");
  });

  it("reports no session when setSession is refused", async () => {
    returnTo("/onboarding", hashFor("signup"));
    const { outcome } = await runBootstrap(
      vi.fn(async () => ({ error: { message: "invalid" } })),
    );
    expect(outcome).toBe("cleared_without_session");
  });
});
