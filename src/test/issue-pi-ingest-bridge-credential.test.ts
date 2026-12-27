import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { verifyBridgeRequest } from "@/lib/piIngestAuthRules";
import { signSensorPushEnvelope } from "@/lib/sensorPushSampleRules";
import {
  BRIDGE_ID_PREFIX,
  BRIDGE_SECRET_PREFIX,
  handleIssueBridgeCredentialRequest,
  ISSUE_BRIDGE_CREDENTIAL_TABLE,
  pickKeyVersion,
  type IssueBridgeCredentialDeps,
  type LiveSensorCheck,
} from "../../supabase/functions/issue-pi-ingest-bridge-credential/handler";
import {
  normalizeKeyBytes,
  PI_INGEST_KNOWN_KEY_VERSIONS,
} from "../../supabase/functions/_shared/piIngestSecretKeys";

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const TENT = "a76f5a69-0000-4000-8000-000000000001";
const FOREIGN_TENT = "a76f5a69-0000-4000-8000-000000000002";
const KEY_V1 = "11".repeat(32);
const KEY_V2 = "22".repeat(32);
const INGEST_URL = "https://example.supabase.co/functions/v1/pi-ingest-readings";

type Row = Record<string, unknown>;

function fakeClient(
  opts: {
    tentError?: boolean;
    insertError?: boolean;
    claimsSub?: string | null;
  } = {},
) {
  const inserts: Row[] = [];
  const tents: Record<string, { id: string; user_id: string }> = {
    [TENT]: { id: TENT, user_id: OWNER },
    [FOREIGN_TENT]: { id: FOREIGN_TENT, user_id: OTHER },
  };
  const client = {
    inserts,
    tables: [] as string[],
    auth: {
      getClaims: async (token: string) =>
        token === "good-jwt"
          ? { data: { claims: { sub: opts.claimsSub === undefined ? OWNER : opts.claimsSub } } }
          : { data: null, error: { message: "bad jwt" } },
    },
    from(table: string) {
      client.tables.push(table);
      if (table === "tents") {
        return {
          select: () => ({
            eq: (_col: string, id: string) => ({
              maybeSingle: async () =>
                opts.tentError
                  ? { data: null, error: { message: "boom" } }
                  : { data: tents[id] ?? null, error: null },
            }),
          }),
        };
      }
      if (table === ISSUE_BRIDGE_CREDENTIAL_TABLE) {
        return {
          insert: (row: Row) => {
            // Awaiting insert() stores the row. Adding .select() asks for it
            // back (RETURNING), which RLS rejects whole: no SELECT policy.
            const stored = async () => {
              if (opts.insertError) return { error: { message: "duplicate" } };
              inserts.push(row);
              return { error: null };
            };
            const denied = { data: null, error: { code: "42501", message: "row-level security" } };
            return {
              then: (...args: Parameters<Promise<{ error: unknown }>["then"]>) =>
                stored().then(...args),
              select: () => ({ single: async () => denied }),
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };
  return client;
}

const entitled: LiveSensorCheck = async () => ({ ok: true });

function deps(overrides: Partial<IssueBridgeCredentialDeps> = {}) {
  const client = fakeClient();
  const base: IssueBridgeCredentialDeps = {
    supabase: client,
    keyProvider: (v) => (v === 1 ? KEY_V1 : null),
    knownKeyVersions: PI_INGEST_KNOWN_KEY_VERSIONS,
    normalizeKey: normalizeKeyBytes,
    checkLiveSensorEntitlement: entitled,
    now: () => new Date("2026-12-15T05:30:00.000Z"),
  };
  return { client, deps: { ...base, ...overrides } };
}

function post(body: unknown, auth: string | null = "Bearer good-jwt", method = "POST") {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (auth) headers.Authorization = auth;
  return new Request("https://example.supabase.co/functions/v1/issue-pi-ingest-bridge-credential", {
    method,
    headers,
    body: method === "GET" ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("issue-pi-ingest-bridge-credential: issued credential works at the intake", () => {
  it("stores an encrypted, single-tent row and returns the secret once", async () => {
    const { client, deps: d } = deps();
    const res = await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.tent_id).toBe(TENT);
    expect(body.bridge_id).toMatch(new RegExp(`^${BRIDGE_ID_PREFIX}[0-9a-f]{32}$`));
    expect(body.secret).toMatch(new RegExp(`^${BRIDGE_SECRET_PREFIX}[A-Za-z0-9_-]{43}$`));

    expect(client.inserts).toHaveLength(1);
    const row = client.inserts[0];
    expect(row.user_id).toBe(OWNER);
    expect(row.bridge_id).toBe(body.bridge_id);
    expect(row.allowed_tent_ids).toEqual([TENT]);
    expect(row.is_active).toBe(true);
    expect(row.secret_status).toBe("active_encrypted");
    expect(row.secret_key_version).toBe(1);
    expect(row.secret_ciphertext).toMatch(/^\\x[0-9a-f]+$/);
    expect(row.secret_nonce).toMatch(/^\\x[0-9a-f]{24}$/);
    expect(row.secret_hash).toMatch(/^[0-9a-f]{64}$/);
    // Plaintext never stored.
    expect(JSON.stringify(row)).not.toContain(body.secret);
  });

  it("a request signed with the returned secret verifies for the issued tent only", async () => {
    // Decrypting the stored row is the intake's job; that round trip is
    // tested in supabase/functions/pi-ingest-readings/secretResolver.test.ts,
    // because src/ may not hold decrypt code or import the resolver.
    const { client, deps: d } = deps();
    const res = await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    const body = await res.json();
    const row = client.inserts[0];

    const digest = new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.secret)),
    );
    const hashHex = Array.from(digest, (x) => x.toString(16).padStart(2, "0")).join("");
    expect(row.secret_hash).toBe(hashHex);

    const now = new Date("2026-12-15T05:31:00.000Z");
    const signed = await signSensorPushEnvelope({
      envelope: { tent_id: TENT } as never,
      ingestUrl: INGEST_URL,
      bridgeId: body.bridge_id,
      bridgeSecret: body.secret,
      now,
    });
    const credential = {
      bridgeId: String(row.bridge_id),
      secret: body.secret,
      ownerUserId: OWNER,
      allowedTentIds: row.allowed_tent_ids as string[],
      isActive: true,
    };
    const request = {
      bridgeId: signed.headers["x-bridge-id"],
      signature: signed.headers["x-bridge-signature"],
      timestamp: signed.headers["x-bridge-timestamp"],
      method: "POST",
      path: "/pi-ingest-readings",
      rawBody: signed.body,
      tentId: TENT,
      now: now.getTime(),
    };
    const ok = await verifyBridgeRequest(request, [credential]);
    expect(ok.ok).toBe(true);

    const otherTent = await verifyBridgeRequest({ ...request, tentId: FOREIGN_TENT }, [credential]);
    expect(otherTent).toMatchObject({ ok: false, code: "tent_not_allowed" });
  });

  it("uses the highest key version whose key is set", async () => {
    const { client, deps: d } = deps({ keyProvider: (v) => (v === 1 ? KEY_V1 : KEY_V2) });
    await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    expect(client.inserts[0].secret_key_version).toBe(2);
  });

  it("makes a different id and secret on every call", async () => {
    const { client, deps: d } = deps();
    const a = await (await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d)).json();
    const b = await (await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d)).json();
    expect(a.bridge_id).not.toBe(b.bridge_id);
    expect(a.secret).not.toBe(b.secret);
    expect(client.inserts[0].secret_nonce).not.toBe(client.inserts[1].secret_nonce);
  });
});

describe("issue-pi-ingest-bridge-credential: refuses and stores nothing", () => {
  it.each([
    ["no bearer token", post({ tent_id: TENT }, null), 401, "unauthorized"],
    ["an invalid JWT", post({ tent_id: TENT }, "Bearer bad-jwt"), 401, "unauthorized"],
    ["a malformed tent id", post({ tent_id: "not-a-uuid" }), 400, "invalid_tent_id"],
    ["a missing tent id", post({}), 400, "invalid_tent_id"],
    ["invalid JSON", post("{nope"), 400, "invalid_json"],
    ["another grower's tent", post({ tent_id: FOREIGN_TENT }), 403, "forbidden_tent"],
    [
      "an unknown tent",
      post({ tent_id: "a76f5a69-0000-4000-8000-0000000000ff" }),
      403,
      "forbidden_tent",
    ],
  ])("%s", async (_label, req, status, error) => {
    const { client, deps: d } = deps();
    const res = await handleIssueBridgeCredentialRequest(req, d);
    expect(res.status).toBe(status);
    const body = await res.json();
    expect(body.error).toBe(error);
    expect(body.secret).toBeUndefined();
    expect(client.inserts).toHaveLength(0);
  });

  it("rejects methods other than POST", async () => {
    const { deps: d } = deps();
    const res = await handleIssueBridgeCredentialRequest(post(null, "Bearer good-jwt", "GET"), d);
    expect(res.status).toBe(405);
  });

  it("never takes the owner from the body", async () => {
    const { client, deps: d } = deps();
    const res = await handleIssueBridgeCredentialRequest(
      post({ tent_id: FOREIGN_TENT, user_id: OTHER }),
      d,
    );
    expect(res.status).toBe(403);
    expect(client.inserts).toHaveLength(0);
  });

  it("requires the live-sensor entitlement", async () => {
    const { client, deps: d } = deps({
      checkLiveSensorEntitlement: async () => ({ ok: false, reason: "upgrade_required" }),
    });
    const res = await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("upgrade_required");
    expect(client.tables).not.toContain(ISSUE_BRIDGE_CREDENTIAL_TABLE);
  });

  it("fails closed when the entitlement lookup fails", async () => {
    const { client, deps: d } = deps({
      checkLiveSensorEntitlement: async () => ({ ok: false, reason: "entitlement_lookup_failed" }),
    });
    const res = await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    expect(res.status).toBe(503);
    expect(client.inserts).toHaveLength(0);
  });

  it.each([
    ["unset", () => null],
    ["empty", () => ""],
    ["the wrong length", () => "abcd"],
  ])("stops before making a secret when the server key is %s", async (_label, provider) => {
    const { client, deps: d } = deps({ keyProvider: provider });
    const res = await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toBe("server_key_missing");
    expect(body.secret).toBeUndefined();
    expect(client.inserts).toHaveLength(0);
  });

  it("returns no secret when the tent lookup fails", async () => {
    const client = fakeClient({ tentError: true });
    const { deps: d } = deps({ supabase: client });
    const res = await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    expect(res.status).toBe(503);
    expect(client.inserts).toHaveLength(0);
  });

  it("returns no secret when the insert fails", async () => {
    const client = fakeClient({ insertError: true });
    const { deps: d } = deps({ supabase: client });
    const res = await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toBe("insert_failed");
    expect(body.secret).toBeUndefined();
  });

  it("returns 503 when the server client is missing", async () => {
    const { deps: d } = deps({ supabase: null });
    const res = await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    expect(res.status).toBe(503);
  });
});

/** Policies left on the credential table after every migration, in order. */
function finalCredentialPolicies(): Map<string, string> {
  const dir = resolve(__dirname, "../../supabase/migrations");
  const policies = new Map<string, string>();
  const statement =
    /\b(CREATE|DROP)\s+POLICY\s+(?:IF\s+EXISTS\s+)?"([^"]+)"\s+ON\s+(?:public\.)?pi_ingest_bridge_credentials\b([^;]*);/gi;
  for (const file of readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    const sql = readFileSync(resolve(dir, file), "utf8").replace(/--.*$/gm, "");
    for (const [, verb, name, rest] of sql.matchAll(statement)) {
      if (verb.toUpperCase() === "DROP") policies.delete(name);
      else policies.set(name, rest.replace(/\s+/g, " ").trim());
    }
  }
  return policies;
}

describe("issue-pi-ingest-bridge-credential: matches the committed table policies", () => {
  // The fake above rejects insert().select() because of this policy state.
  it("signed-in users can insert a row for their own tent but never read one", () => {
    const policies = [...finalCredentialPolicies().values()];
    const insert = policies.filter((policy) => /^FOR INSERT TO authenticated\b/i.test(policy));
    expect(insert).toHaveLength(1);
    expect(insert[0]).toMatch(/auth\.uid\(\) = user_id/);
    expect(insert[0]).toMatch(/t\.id = tid AND t\.user_id = auth\.uid\(\)/);
    // A policy with no FOR clause covers ALL commands, SELECT included.
    expect(policies.filter((policy) => !/^FOR (INSERT|UPDATE|DELETE)\b/i.test(policy))).toEqual([]);
  });

  it("issues without asking the database to return the stored row", async () => {
    const { client, deps: d } = deps();
    const res = await handleIssueBridgeCredentialRequest(post({ tent_id: TENT }), d);
    expect(res.status).toBe(200);
    expect(client.inserts).toHaveLength(1);
    expect(Object.keys(await res.json()).sort()).toEqual([
      "bridge_id",
      "ok",
      "secret",
      "shown_once",
      "tent_id",
    ]);
  });
});

describe("pickKeyVersion", () => {
  it("prefers the highest usable version and skips a malformed one", () => {
    const provider = (v: number) => (v === 2 ? "bad" : KEY_V1);
    const skipsMalformed = pickKeyVersion(provider, [1, 2], normalizeKeyBytes);
    expect(skipsMalformed).toMatchObject({ version: 1 });
    expect(pickKeyVersion(() => null, [1, 2], normalizeKeyBytes)).toBeNull();
    expect(
      pickKeyVersion(
        () => {
          throw new Error("env");
        },
        [1, 2],
        normalizeKeyBytes,
      ),
    ).toBeNull();
  });
});
