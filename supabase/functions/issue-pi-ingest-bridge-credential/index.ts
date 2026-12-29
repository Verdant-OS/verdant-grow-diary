// Production wiring for issue-pi-ingest-bridge-credential. See handler.ts.
//
// The issuer and intake share the key provider in ../_shared/piIngestSecretKeys.ts.
// It reads PI_INGEST_SECRET_KEY_V{N} from the environment so both functions
// use the same key versions and format.
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireLiveSensorEntitlement } from "../_shared/liveSensorEntitlementGate.ts";
import { resolveServerBillingEnvironment } from "../_shared/unionEntitlementLookup.ts";
import {
  defaultEnvKeyProvider,
  normalizeKeyBytes,
  PI_INGEST_KNOWN_KEY_VERSIONS,
} from "../_shared/piIngestSecretKeys.ts";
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
