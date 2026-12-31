import { useSyncExternalStore } from "react";
import {
  getMcpBrowserAuthGeneration,
  subscribeMcpBrowserAuthCleared,
} from "@/lib/mcp/browserOAuthSession";

/**
 * A number that changes whenever the MCP pass is cleared (sign-out, a changed
 * person, or Disconnect). Use it as the `key` of a view that shows the pass or
 * anything fetched with it: these pages stay mounted across an account switch,
 * and a new key drops the earlier person's state in the same render.
 */
export function useMcpBrowserSignIn(): number {
  return useSyncExternalStore(subscribeMcpBrowserAuthCleared, getMcpBrowserAuthGeneration, () => 0);
}
