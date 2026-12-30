// Deno tests for the server-only bridge secret resolver.
//
// These tests run the resolver against synthetic AES-256-GCM
// ciphertexts produced inline. They do NOT touch Supabase, the
// database, env vars (the key provider is injected), or the
// pi-ingest-readings HTTP handler.
import { assert, assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  defaultEnvKeyProvider,
  normalizeKeyBytes,
  PI_INGEST_KNOWN_KEY_VERSIONS,
  type PiIngestSecretKeyProvider,
  resolveBridgeSecret,
} from "./secretResolver.ts";
import {
  handleIssueBridgeCredentialRequest,
  ISSUE_BRIDGE_CREDENTIAL_TABLE,
} from "../issue-pi-ingest-bridge-credential/handler.ts";
import type { ResolveBridgeSecretInput } from "../_shared/lib/lib/piIngestServerSecretResolverTypes.ts";

const PLAINTEXT_SECRET = "in-memory-only-hmac-secret-material";
const BRIDGE_ID = "bridge-abc-123";

function randomBytes(len: number): Uint8Array {
  const b = new Uint8Array(len);
  crypto.getRandomValues(b);
  return b;
}

async function encryptForTest(
  plaintext: string,
  keyBytes: Uint8Array,
): Promise<{ ciphertext: Uint8Array; nonce: Uint8Array }> {
  const nonce = randomBytes(12);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes as unknown as BufferSource,
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce as unknown as BufferSource },
    cryptoKey,
    new TextEncoder().encode(plaintext) as unknown as BufferSource,
  );
  return { ciphertext: new Uint8Array(ct), nonce };
}

function fixedKeyProvider(bytes: Uint8Array, version: number): PiIngestSecretKeyProvider {
  return (v) => (v === version ? bytes : null);
}

function baseInput(overrides: Partial<ResolveBridgeSecretInput> = {}): ResolveBridgeSecretInput {
  return {
    bridgeId: BRIDGE_ID,
    secretCiphertext: new Uint8Array([1, 2, 3]),
    secretNonce: new Uint8Array([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]),
    secretKeyVersion: 1,
    secretStatus: "active_encrypted",
    ...overrides,
  };
}

// ---------- Happy path ----------

Deno.test("resolves active_encrypted credential with valid V1 key (Uint8Array input)", async () => {
  const key = randomBytes(32);
  const { ciphertext, nonce } = await encryptForTest(PLAINTEXT_SECRET, key);
  const result = await resolveBridgeSecret(
    baseInput({ secretCiphertext: ciphertext, secretNonce: nonce }),
    fixedKeyProvider(key, 1),
  );
  assertEquals(result.ok, true);
  if (result.ok) {
    assertEquals(result.bridgeId, BRIDGE_ID);
    assertEquals(result.secret, PLAINTEXT_SECRET);
  }
});

Deno.test("resolves active_encrypted credential with valid V2 key", async () => {
  const key = randomBytes(32);
  const { ciphertext, nonce } = await encryptForTest(PLAINTEXT_SECRET, key);
  const result = await resolveBridgeSecret(
    baseInput({
      secretCiphertext: ciphertext,
      secretNonce: nonce,
      secretKeyVersion: 2,
    }),
    fixedKeyProvider(key, 2),
  );
  assertEquals(result.ok, true);
});

Deno.test("accepts base64-encoded ciphertext, nonce, and key", async () => {
  const key = randomBytes(32);
  const { ciphertext, nonce } = await encryptForTest(PLAINTEXT_SECRET, key);
  const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
  const result = await resolveBridgeSecret(
    baseInput({
      secretCiphertext: toB64(ciphertext),
      secretNonce: toB64(nonce),
    }),
    () => toB64(key),
  );
  assertEquals(result.ok, true);
  if (result.ok) assertEquals(result.secret, PLAINTEXT_SECRET);
});

Deno.test("accepts hex-encoded 32-byte key string", async () => {
  const key = randomBytes(32);
  const { ciphertext, nonce } = await encryptForTest(PLAINTEXT_SECRET, key);
  const hex = Array.from(key)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const result = await resolveBridgeSecret(
    baseInput({ secretCiphertext: ciphertext, secretNonce: nonce }),
    () => hex,
  );
  assertEquals(result.ok, true);
});

// ---------- Status gates ----------

Deno.test("pending_rotation → inactive_credential", async () => {
  const r = await resolveBridgeSecret(baseInput({ secretStatus: "pending_rotation" }), () =>
    randomBytes(32),
  );
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "inactive_credential");
});

Deno.test("disabled → inactive_credential", async () => {
  const r = await resolveBridgeSecret(baseInput({ secretStatus: "disabled" }), () =>
    randomBytes(32),
  );
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "inactive_credential");
});

Deno.test("unknown secret_status → invalid_secret_status", async () => {
  const r = await resolveBridgeSecret(
    // deno-lint-ignore no-explicit-any
    baseInput({ secretStatus: "bogus" as any }),
    () => randomBytes(32),
  );
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "invalid_secret_status");
});

// ---------- Field gates ----------

Deno.test("empty bridgeId → missing_credential", async () => {
  const r = await resolveBridgeSecret(baseInput({ bridgeId: "   " }), () => randomBytes(32));
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "missing_credential");
});

Deno.test("empty ciphertext → missing_ciphertext", async () => {
  const r = await resolveBridgeSecret(baseInput({ secretCiphertext: new Uint8Array() }), () =>
    randomBytes(32),
  );
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "missing_ciphertext");
});

Deno.test("empty nonce → missing_nonce", async () => {
  const r = await resolveBridgeSecret(baseInput({ secretNonce: new Uint8Array() }), () =>
    randomBytes(32),
  );
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "missing_nonce");
});

Deno.test("non-positive key version → missing_key_version", async () => {
  const r = await resolveBridgeSecret(baseInput({ secretKeyVersion: 0 }), () => randomBytes(32));
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "missing_key_version");
});

// ---------- Key resolution ----------

Deno.test("unknown key version (>=3) → unknown_key_version", async () => {
  const r = await resolveBridgeSecret(baseInput({ secretKeyVersion: 99 }), () => randomBytes(32));
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "unknown_key_version");
});

Deno.test("known version but provider returns null → missing_env_key", async () => {
  const r = await resolveBridgeSecret(baseInput(), () => null);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "missing_env_key");
});

Deno.test("known version but provider returns wrong-length bytes → missing_env_key", async () => {
  const r = await resolveBridgeSecret(baseInput(), () => randomBytes(16));
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "missing_env_key");
});

Deno.test("key provider throw → missing_env_key", async () => {
  const r = await resolveBridgeSecret(baseInput(), () => {
    throw new Error("env access denied");
  });
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "missing_env_key");
});

// ---------- Decryption ----------

Deno.test("tampered ciphertext → decrypt_failed", async () => {
  const key = randomBytes(32);
  const { ciphertext, nonce } = await encryptForTest(PLAINTEXT_SECRET, key);
  const tampered = new Uint8Array(ciphertext);
  tampered[0] ^= 0xff;
  const r = await resolveBridgeSecret(
    baseInput({ secretCiphertext: tampered, secretNonce: nonce }),
    fixedKeyProvider(key, 1),
  );
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "decrypt_failed");
});

Deno.test("wrong key → decrypt_failed", async () => {
  const key = randomBytes(32);
  const wrongKey = randomBytes(32);
  const { ciphertext, nonce } = await encryptForTest(PLAINTEXT_SECRET, key);
  const r = await resolveBridgeSecret(
    baseInput({ secretCiphertext: ciphertext, secretNonce: nonce }),
    fixedKeyProvider(wrongKey, 1),
  );
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.reason, "decrypt_failed");
});

// ---------- Output hygiene ----------

Deno.test("failure result never contains secret/ciphertext/nonce/key material", async () => {
  const key = randomBytes(32);
  const { ciphertext, nonce } = await encryptForTest(PLAINTEXT_SECRET, key);
  const tampered = new Uint8Array(ciphertext);
  tampered[0] ^= 0xff;
  const r = await resolveBridgeSecret(
    baseInput({ secretCiphertext: tampered, secretNonce: nonce }),
    fixedKeyProvider(key, 1),
  );
  const json = JSON.stringify(r);
  for (const forbidden of [
    PLAINTEXT_SECRET,
    btoa(String.fromCharCode(...key)),
    btoa(String.fromCharCode(...nonce)),
    btoa(String.fromCharCode(...tampered)),
    "PI_INGEST_SECRET_KEY",
  ]) {
    assert(!json.includes(forbidden), `failure result leaked forbidden token: ${forbidden}`);
  }
});

Deno.test("success result exposes secret only, not ciphertext/nonce/key", async () => {
  const key = randomBytes(32);
  const { ciphertext, nonce } = await encryptForTest(PLAINTEXT_SECRET, key);
  const r = await resolveBridgeSecret(
    baseInput({ secretCiphertext: ciphertext, secretNonce: nonce }),
    fixedKeyProvider(key, 1),
  );
  assert(r.ok);
  if (r.ok) {
    const json = JSON.stringify(r);
    for (const forbidden of [
      btoa(String.fromCharCode(...key)),
      btoa(String.fromCharCode(...nonce)),
      btoa(String.fromCharCode(...ciphertext)),
      "secret_ciphertext",
      "secret_nonce",
      "secret_key_version",
      "PI_INGEST_SECRET_KEY",
    ]) {
      assert(!json.includes(forbidden), `success result leaked forbidden token: ${forbidden}`);
    }
    assertNotEquals(r.secret, "");
  }
});

// ---------- Source guardrails ----------

Deno.test("secretResolver.ts source contains no forbidden surfaces", async () => {
  const src = await Deno.readTextFile(new URL("./secretResolver.ts", import.meta.url));
  const forbidden: Array<[string, RegExp]> = [
    ["createClient", /\bcreateClient\s*\(/],
    ["service_role", /service_role/i],
    ["supabase-js import", /from\s+["'][^"']*supabase-js[^"']*["']/],
    ["sensor_readings", /\bsensor_readings\b/],
    ["pi_ingest_idempotency_keys", /\bpi_ingest_idempotency_keys\b/],
    ["alerts table from()", /from\(\s*["']alerts["']\s*\)/],
    ["action_queue table from()", /from\(\s*["']action_queue["']\s*\)/],
    ["secret_hash → secret", /secret\s*:\s*[A-Za-z_.]*\.?secret_hash\b/],
    ["secret_ciphertext → secret", /secret\s*:\s*[A-Za-z_.]*\.?secret_ciphertext\b/],
    ["console.log of secret", /console\.(log|info|warn|error)\s*\([^)]*\bsecret\b/i],
    ["React import", /from\s+["']react["']/],
  ];
  for (const [label, re] of forbidden) {
    assert(!re.test(src), `secretResolver.ts contains forbidden surface: ${label}`);
  }
});

Deno.test("index.ts imports the resolver behind the auth gate", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(/from\s+["']\.\/secretResolver(\.ts)?["']/.test(src));
  assert(/resolveBridgeSecret\s*\(/.test(src));
});

// ---------- Default env provider ----------

Deno.test("defaultEnvKeyProvider returns null for invalid versions", () => {
  assertEquals(defaultEnvKeyProvider(0), null);
  assertEquals(defaultEnvKeyProvider(-1), null);
  assertEquals(defaultEnvKeyProvider(1.5), null);
});

Deno.test("defaultEnvKeyProvider returns null when env var unset", () => {
  const original = Deno.env.get("PI_INGEST_SECRET_KEY_V1");
  Deno.env.delete("PI_INGEST_SECRET_KEY_V1");
  try {
    assertEquals(defaultEnvKeyProvider(1), null);
  } finally {
    if (original !== undefined) Deno.env.set("PI_INGEST_SECRET_KEY_V1", original);
  }
});

Deno.test("defaultEnvKeyProvider returns value when env var set", () => {
  const original = Deno.env.get("PI_INGEST_SECRET_KEY_V1");
  Deno.env.set("PI_INGEST_SECRET_KEY_V1", "test-marker-value");
  try {
    assertEquals(defaultEnvKeyProvider(1), "test-marker-value");
  } finally {
    if (original !== undefined) {
      Deno.env.set("PI_INGEST_SECRET_KEY_V1", original);
    } else {
      Deno.env.delete("PI_INGEST_SECRET_KEY_V1");
    }
  }
});

// ---------------------------------------------------------------------------
// PostgREST bytea hex, and a credential minted by the issuer function.
//
// PostgREST returns bytea columns as "\x…" hex text, which is also the form
// issue-pi-ingest-bridge-credential writes. These tests live here, not in
// src/test, because src/ may not import this resolver or hold decrypt code.
// ---------------------------------------------------------------------------

const KEY_V1_HEX = "11".repeat(32);
const KEY_V2_HEX = "22".repeat(32);
const ISSUER_OWNER = "11111111-1111-4111-8111-111111111111";
const ISSUER_TENT = "a76f5a69-0000-4000-8000-000000000001";

function toPgHex(bytes: Uint8Array): string {
  return "\\x" + Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.test("resolveBridgeSecret decrypts ciphertext and nonce given as \\x hex text", async () => {
  const keyBytes = normalizeKeyBytes(KEY_V1_HEX);
  assert(keyBytes);
  const { ciphertext, nonce } = await encryptForTest("pis_example", keyBytes);
  const out = await resolveBridgeSecret(
    {
      bridgeId: "b",
      secretCiphertext: toPgHex(ciphertext),
      secretNonce: toPgHex(nonce),
      secretKeyVersion: 1,
      secretStatus: "active_encrypted",
    },
    () => KEY_V1_HEX,
  );
  assertEquals(out, { ok: true, bridgeId: "b", secret: "pis_example" });
});

for (const bad of ["\\x", "\\xabc", "\\xzz"]) {
  Deno.test(`resolveBridgeSecret rejects malformed hex ${JSON.stringify(bad)}`, async () => {
    const out = await resolveBridgeSecret(
      {
        bridgeId: "b",
        secretCiphertext: bad,
        secretNonce: "\\x07",
        secretKeyVersion: 1,
        secretStatus: "active_encrypted",
      },
      () => KEY_V1_HEX,
    );
    assertEquals(out.ok, false);
  });
}

function issuerFakeClient() {
  const inserts: Record<string, unknown>[] = [];
  const client = {
    inserts,
    auth: {
      getClaims: async (token: string) =>
        token === "good-jwt"
          ? { data: { claims: { sub: ISSUER_OWNER } } }
          : { data: null, error: { message: "bad jwt" } },
    },
    from(table: string) {
      if (table === "tents") {
        return {
          select: () => ({
            eq: (_col: string, id: string) => ({
              maybeSingle: async () => ({
                data: id === ISSUER_TENT ? { id, user_id: ISSUER_OWNER } : null,
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === ISSUE_BRIDGE_CREDENTIAL_TABLE) {
        return {
          // Insert only: the table has no SELECT policy for signed-in users.
          insert: async (row: Record<string, unknown>) => {
            inserts.push(row);
            return { error: null };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };
  return client;
}

async function issueOnce(keyProvider: PiIngestSecretKeyProvider) {
  const client = issuerFakeClient();
  const res = await handleIssueBridgeCredentialRequest(
    new Request("https://example.supabase.co/functions/v1/issue-pi-ingest-bridge-credential", {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: "Bearer good-jwt" },
      body: JSON.stringify({ tent_id: ISSUER_TENT }),
    }),
    {
      supabase: client as never,
      keyProvider,
      knownKeyVersions: PI_INGEST_KNOWN_KEY_VERSIONS,
      normalizeKey: normalizeKeyBytes,
      checkLiveSensorEntitlement: async () => ({ ok: true }),
    },
  );
  assertEquals(res.status, 200);
  return { body: await res.json(), row: client.inserts[0] };
}

Deno.test("a credential minted by the issuer decrypts to the secret it returned", async () => {
  const { body, row } = await issueOnce((v) => (v === 1 ? KEY_V1_HEX : null));
  const out = await resolveBridgeSecret(
    {
      bridgeId: String(row.bridge_id),
      secretCiphertext: String(row.secret_ciphertext),
      secretNonce: String(row.secret_nonce),
      secretKeyVersion: Number(row.secret_key_version),
      secretStatus: "active_encrypted",
    },
    (v) => (v === 1 ? KEY_V1_HEX : null),
  );
  assertEquals(out, { ok: true, bridgeId: body.bridge_id, secret: body.secret });
});

Deno.test("a credential minted with key v2 needs key v2 to decrypt", async () => {
  const { row } = await issueOnce((v) => (v === 1 ? KEY_V1_HEX : KEY_V2_HEX));
  assertEquals(row.secret_key_version, 2);
  const out = await resolveBridgeSecret(
    {
      bridgeId: String(row.bridge_id),
      secretCiphertext: String(row.secret_ciphertext),
      secretNonce: String(row.secret_nonce),
      secretKeyVersion: 2,
      secretStatus: "active_encrypted",
    },
    (v) => (v === 1 ? KEY_V1_HEX : null),
  );
  assertEquals(out.ok, false);
  if (!out.ok) assertEquals(out.reason, "missing_env_key");
});
