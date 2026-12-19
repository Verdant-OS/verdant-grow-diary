// Owner-only issuer for pi-ingest-readings bridge credentials.
//
// A signed-in grower asks for one credential for one tent they own. The
// handler makes a random bridge id and secret, encrypts the secret with the
// server key that pi-ingest-readings decrypts with (AES-GCM, key
// PI_INGEST_SECRET_KEY_V{N}), stores the encrypted row through the caller's
// own RLS-scoped client, and returns the plaintext secret once.
//
// - The owner comes only from the verified JWT claims, never from the body.
// - The tent must belong to that owner (checked here and by the INSERT policy).
// - The live-sensor entitlement is required, as pi-ingest-readings requires it.
// - Without a usable server key the handler stops before it makes a secret,
//   so nothing is stored that the intake could never decrypt.
// - The secret, ciphertext, nonce and key bytes are never logged.
//
// Receive-only: this issues an ingest credential. It sends nothing to a
// device and changes no environment setting.

export const ISSUE_BRIDGE_CREDENTIAL_TABLE = "pi_ingest_bridge_credentials" as const;
export const BRIDGE_ID_PREFIX = "pib_";
export const BRIDGE_SECRET_PREFIX = "pis_";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type LiveSensorCheck = (
  client: unknown,
  userId: string,
  now: Date,
) => Promise<
  { ok: true } | { ok: false; reason: "upgrade_required" | "entitlement_lookup_failed" }
>;

export type KeyProvider = (version: number) => string | Uint8Array | null | undefined;

export interface IssueBridgeCredentialClient {
  auth: {
    getClaims(token: string): PromiseLike<{
      data?: { claims?: { sub?: string | null } | null } | null;
      error?: unknown;
    }>;
  };
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
}

export interface IssueBridgeCredentialDeps {
  /** Caller-JWT client: every read and the insert run under the caller's RLS. */
  supabase: IssueBridgeCredentialClient | null;
  /** Returns raw key material for a key version (same contract as the intake). */
  keyProvider: KeyProvider;
  /** Key versions the intake can decrypt; the highest usable one is used. */
  knownKeyVersions: readonly number[];
  /** Normalizes key material to 32 bytes, or null (the intake's own parser). */
  normalizeKey: (raw: string | Uint8Array | null | undefined) => Uint8Array | null;
  checkLiveSensorEntitlement: LiveSensorCheck;
  now?: () => Date;
  randomBytes?: (length: number) => Uint8Array;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function defaultRandomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  crypto.getRandomValues(out);
  return out;
}

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Postgres bytea hex input form, which PostgREST stores as raw bytes. */
export function toByteaHex(bytes: Uint8Array): string {
  return "\\x" + toHex(bytes);
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return toHex(new Uint8Array(digest));
}

/** Highest known key version whose key is set and well formed, or null. */
export function pickKeyVersion(
  keyProvider: KeyProvider,
  knownKeyVersions: readonly number[],
  normalizeKey: (raw: string | Uint8Array | null | undefined) => Uint8Array | null,
): { version: number; key: Uint8Array } | null {
  const versions = [...knownKeyVersions].sort((a, b) => b - a);
  for (const version of versions) {
    let raw: string | Uint8Array | null | undefined;
    try {
      raw = keyProvider(version);
    } catch {
      raw = null;
    }
    const key = normalizeKey(raw);
    if (key) return { version, key };
  }
  return null;
}

export async function handleIssueBridgeCredentialRequest(
  req: Request,
  deps: IssueBridgeCredentialDeps,
): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return json({ error: "unauthorized" }, 401);

  const supabase = deps.supabase;
  if (!supabase) return json({ error: "server_misconfigured" }, 503);

  let userId: string;
  try {
    const { data, error } = await supabase.auth.getClaims(token);
    const sub = data?.claims?.sub;
    if (error || typeof sub !== "string" || sub.length === 0) {
      return json({ error: "unauthorized" }, 401);
    }
    userId = sub;
  } catch {
    return json({ error: "unauthorized" }, 401);
  }

  const now = deps.now?.() ?? new Date();

  let access: Awaited<ReturnType<LiveSensorCheck>>;
  try {
    access = await deps.checkLiveSensorEntitlement(supabase, userId, now);
  } catch {
    return json({ error: "entitlement_lookup_failed" }, 503);
  }
  if (!access.ok) {
    const status = access.reason === "entitlement_lookup_failed" ? 503 : 403;
    return json({ error: access.reason }, status);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const rawTentId =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>).tent_id
      : undefined;
  const tentId = typeof rawTentId === "string" ? rawTentId.trim().toLowerCase() : "";
  if (!UUID_RE.test(tentId)) return json({ error: "invalid_tent_id" }, 400);

  // Ownership check (defense in depth; the INSERT policy enforces it too).
  let tentRow: { id?: unknown; user_id?: unknown } | null;
  try {
    const { data, error } = await supabase
      .from("tents")
      .select("id, user_id")
      .eq("id", tentId)
      .maybeSingle();
    if (error) return json({ error: "tent_lookup_failed" }, 503);
    tentRow = data ?? null;
  } catch {
    return json({ error: "tent_lookup_failed" }, 503);
  }
  if (!tentRow || tentRow.user_id !== userId) return json({ error: "forbidden_tent" }, 403);

  // Stop before making a secret when the intake could never decrypt it.
  const picked = pickKeyVersion(deps.keyProvider, deps.knownKeyVersions, deps.normalizeKey);
  if (!picked) return json({ error: "server_key_missing" }, 503);

  const randomBytes = deps.randomBytes ?? defaultRandomBytes;
  const bridgeId = BRIDGE_ID_PREFIX + toHex(randomBytes(16));
  const secret = BRIDGE_SECRET_PREFIX + toBase64Url(randomBytes(32));
  const nonce = randomBytes(12);

  let ciphertext: Uint8Array;
  try {
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      picked.key as unknown as BufferSource,
      { name: "AES-GCM" },
      false,
      ["encrypt"],
    );
    const sealed = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce as unknown as BufferSource },
      cryptoKey,
      new TextEncoder().encode(secret),
    );
    ciphertext = new Uint8Array(sealed);
  } catch {
    return json({ error: "encrypt_failed" }, 503);
  }

  let inserted: { bridge_id?: unknown; allowed_tent_ids?: unknown; created_at?: unknown } | null;
  try {
    const { data, error } = await supabase
      .from(ISSUE_BRIDGE_CREDENTIAL_TABLE)
      .insert({
        user_id: userId,
        bridge_id: bridgeId,
        secret_hash: await sha256Hex(secret),
        allowed_tent_ids: [tentId],
        is_active: true,
        secret_status: "active_encrypted",
        secret_ciphertext: toByteaHex(ciphertext),
        secret_nonce: toByteaHex(nonce),
        secret_key_version: picked.version,
      })
      .select("bridge_id, allowed_tent_ids, created_at")
      .single();
    if (error || !data) return json({ error: "insert_failed" }, 503);
    inserted = data;
  } catch {
    return json({ error: "insert_failed" }, 503);
  }
  if (!inserted || inserted.bridge_id !== bridgeId) return json({ error: "insert_failed" }, 503);

  return json(
    {
      ok: true,
      bridge_id: bridgeId,
      secret,
      tent_id: tentId,
      created_at: typeof inserted.created_at === "string" ? inserted.created_at : null,
      shown_once: true,
    },
    200,
  );
}
