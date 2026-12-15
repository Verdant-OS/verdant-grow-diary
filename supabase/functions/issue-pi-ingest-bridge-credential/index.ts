// Production wiring for issue-pi-ingest-bridge-credential. See handler.ts.
//
// The key provider is the intake's own (pi-ingest-readings/secretResolver.ts),
// so the PI_INGEST_SECRET_KEY_V{N} env read stays in that one file and the
// issuer and the intake always agree on key versions and key format.
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireLiveSensorEntitlement } from "../_shared/liveSensorEntitlementGate.ts";
import { resolveServerBillingEnvironment } from "../_shared/unionEntitlementLookup.ts";
import {
  defaultEnvKeyProvider,
  normalizeKeyBytes,
  PI_INGEST_KNOWN_KEY_VERSIONS,
} from "../pi-ingest-readings/secretResolver.ts";
import { handleIssueBridgeCredentialRequest, type IssueBridgeCredentialClient } from "./handler.ts";

function callerClient(req: Request): IssueBridgeCredentialClient | null {
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authHeader = req.headers.get("Authorization");
  if (!url || !anonKey || !authHeader) return null;
  return createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as IssueBridgeCredentialClient;
}

Deno.serve((req) =>
  handleIssueBridgeCredentialRequest(req, {
    supabase: callerClient(req),
    keyProvider: defaultEnvKeyProvider,
    knownKeyVersions: PI_INGEST_KNOWN_KEY_VERSIONS,
    normalizeKey: normalizeKeyBytes,
    checkLiveSensorEntitlement: (client, userId, now) =>
      requireLiveSensorEntitlement(client, userId, resolveServerBillingEnvironment(), now),
  }),
);
