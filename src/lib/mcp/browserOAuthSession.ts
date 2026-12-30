/**
 * Sign-in ownership of the "Connect this browser" MCP pass.
 *
 * The pass, the pending PKCE record and the client registration all belong to
 * whoever is signed in to this tab. AuthProvider clears them when that person
 * signs out or changes. Any connect step already in flight must not write them
 * back afterwards, any MCP call in flight must not hand its answer on, and any
 * open view must stop showing what the pass returned.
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
const clearedListeners = new Set<() => void>();

/** Changes every time the pass is cleared. */
export function getMcpBrowserAuthGeneration(): number {
  return generation;
}

/** Called after every clear. Returns the unsubscribe function. */
export function subscribeMcpBrowserAuthCleared(listener: () => void): () => void {
  clearedListeners.add(listener);
  return () => {
    clearedListeners.delete(listener);
  };
}

/** Remove the pass and its connect state, and void every step and call in flight. */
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
  // Last: a view that re-reads the pass on this signal must find it gone.
  for (const listener of [...clearedListeners]) listener();
}

/** Thrown when a step or call outlives the sign-in it started under. */
export class McpBrowserAuthSupersededError extends Error {
  constructor() {
    super(MCP_BROWSER_AUTH_SUPERSEDED_MESSAGE);
    this.name = "McpBrowserAuthSupersededError";
  }
}

/**
 * Capture the current sign-in at the start of a connect step or MCP call. Call
 * the returned check after every await, before any storage write, redirect,
 * further request or returned answer.
 */
export function beginMcpBrowserAuthStep(): () => void {
  const startedAt = generation;
  return () => {
    if (startedAt !== generation) throw new McpBrowserAuthSupersededError();
  };
}
