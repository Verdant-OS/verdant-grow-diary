/**
 * Sign-in ownership of the "Connect this browser" MCP pass.
 *
 * The pass, the pending PKCE record and the client registration all belong to
 * whoever is signed in to this tab. AuthProvider clears them when that person
 * signs out or changes, and any connect step already in flight must not write
 * them back afterwards.
 *
 * Kept apart from browserOAuthClient so the app shell can clear the pass
 * without loading the OAuth client.
 */
export const MCP_BROWSER_AUTH_KEYS = {
  client: "verdant.mcp.oauth.clientRegistration.v1",
  pkce: "verdant.mcp.oauth.pkce.v1",
  token: "verdant.mcp.oauth.token.v1",
} as const;

export const MCP_BROWSER_AUTH_SUPERSEDED_MESSAGE =
  "Connection stopped because the signed-in account changed";

let generation = 0;

/** Remove the pass and its connect state, and void every connect step in flight. */
export function clearMcpBrowserAuth(): void {
  // Bump first: an unreadable store must still stop a late write.
  generation += 1;
  for (const key of Object.values(MCP_BROWSER_AUTH_KEYS)) {
    try {
      if (typeof window !== "undefined") window.sessionStorage.removeItem(key);
    } catch {
      /* storage unavailable: nothing readable to leave behind */
    }
  }
}

/**
 * Capture the current sign-in at the start of a connect step. Call the returned
 * check after every await and before every storage write or redirect.
 */
export function beginMcpBrowserAuthStep(): () => void {
  const startedAt = generation;
  return () => {
    if (startedAt !== generation) throw new Error(MCP_BROWSER_AUTH_SUPERSEDED_MESSAGE);
  };
}
