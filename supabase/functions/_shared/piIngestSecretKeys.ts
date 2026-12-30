// Server-only key material access for pi-ingest bridge secrets.
//
// The one place in the Edge Function code that reads the
// PI_INGEST_SECRET_KEY_V{N} environment variables. Two functions use it:
// - pi-ingest-readings (secretResolver.ts) decrypts a stored bridge secret;
// - issue-pi-ingest-bridge-credential encrypts a new one.
// Both must agree on key versions and key format, so both read this file.
//
// MUST NOT be imported from src/ application code. MUST NOT log key
// material, env names, or anything derived from them. Never returns a key
// to a client.
//
// See docs/pi-ingest-secret-key-management.md.

/**
 * Injectable provider that returns raw key material for a given key
 * version. The provider hides env-var access from the resolver so the
 * resolver can be unit-tested without env mutation.
 *
 * Allowed return shapes:
 * - 32 raw bytes (Uint8Array) — used directly
 * - base64-encoded 32 bytes (string)
 * - 64-char hex string (32 bytes)
 * Anything else (null/undefined/empty/wrong-length) is treated as a
 * missing env key and the caller fails closed.
 */
export type PiIngestSecretKeyProvider = (version: number) => string | Uint8Array | null | undefined;

/**
 * Key versions the intake can decrypt. The credential issuer encrypts with
 * the highest of these whose key is set.
 */
export const PI_INGEST_KNOWN_KEY_VERSIONS: readonly number[] = [1, 2];

function envKeyNameForVersion(version: number): string | null {
  if (!Number.isInteger(version) || version < 1) return null;
  return `PI_INGEST_SECRET_KEY_V${version}`;
}

/**
 * Default key provider that reads PI_INGEST_SECRET_KEY_V{N} from the
 * Edge Function runtime environment. Returns null when the env var is
 * unset or empty. This is the ONLY place in the Edge Function code
 * that reads these env vars.
 */
export const defaultEnvKeyProvider: PiIngestSecretKeyProvider = (version) => {
  const name = envKeyNameForVersion(version);
  if (!name) return null;
  // @ts-ignore Deno global is provided by the Edge Function runtime.
  const denoEnv = typeof Deno !== "undefined" ? Deno.env : undefined;
  if (!denoEnv || typeof denoEnv.get !== "function") return null;
  const value = denoEnv.get(name);
  return value && value.length > 0 ? value : null;
};

function base64ToBytes(b64: string): Uint8Array | null {
  try {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** Normalize key material to exactly 32 bytes, or null. */
export function normalizeKeyBytes(raw: string | Uint8Array | null | undefined): Uint8Array | null {
  if (raw == null) return null;
  if (raw instanceof Uint8Array) {
    return raw.byteLength === 32 ? raw : null;
  }
  if (typeof raw !== "string" || raw.length === 0) return null;
  // Try base64 first.
  const b64 = base64ToBytes(raw);
  if (b64 && b64.byteLength === 32) return b64;
  // Then hex.
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    const out = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      out[i] = parseInt(raw.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }
  return null;
}
