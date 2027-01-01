/**
 * Shared Paddle utility for the canonical payments lane: price lookup, the SDK
 * client and webhook verification.
 *
 * By default calls go straight to Paddle's own API with the account's own API
 * key (_shared/paddleDirectApi.ts): no Lovable key is sent to Paddle and no
 * Paddle key is sent to Lovable.
 *
 * When PADDLE_API_TRANSPORT is exactly `gateway`, the built-in Lovable Payments
 * account is in use: PADDLE_*_API_KEY then hold Lovable connection keys, which
 * Paddle itself refuses, so calls go through Lovable's connector gateway
 * (_shared/paddleGatewayApi.ts). The two are never mixed in one request.
 *
 * The legacy BYO `paddle-webhook/` edge function is separate and keeps its own
 * PADDLE_* secrets.
 *
 * Webhook verification uses the pure HMAC verifier
 * (_shared/verifyPaddleSignature.ts, also re-exported at
 * paddle-webhook/verifyPaddleSignature.ts) so secrets never need a full SDK
 * client just to fail-closed on a bad signature.
 */
import { type Environment, Paddle, EventName } from "npm:@paddle/paddle-node-sdk";
import {
  findPaddlePricesByExternalId,
  PADDLE_API_VERSION,
  requirePaddleApiKey,
} from "./paddleDirectApi.ts";
import {
  PADDLE_API_TRANSPORT_ENV_NAME,
  PADDLE_GATEWAY_BASE_URL,
  requirePaddleGatewayHeaders,
  resolvePaddleApiTransport,
} from "./paddleGatewayApi.ts";
import { verifyPaddleWebhookSignature } from "./verifyPaddleSignature.ts";

const getEnv = (key: string): string => {
  const value = Deno.env.get(key);
  if (!value) throw new Error(`${key} is not configured`);
  return value;
};

export { EventName };

export type PaddleEnv = "sandbox" | "live";

/** Replay window aligned with BYO paddle-webhook production bounds. */
export const PAYMENTS_WEBHOOK_MAX_AGE_SECONDS = 5 * 60;
export const PAYMENTS_WEBHOOK_MAX_FUTURE_SKEW_SECONDS = 60;

/** The SDK's own environment values; it maps them to the same two hosts. */
const SDK_ENVIRONMENTS: Readonly<Record<PaddleEnv, string>> = {
  sandbox: "sandbox",
  live: "production",
};

/** The account's own Paddle API key. Throws a constant code, never the key. */
function getPaddleApiKey(env: PaddleEnv): string {
  return requirePaddleApiKey(
    env,
    Deno.env.get(env === "sandbox" ? "PADDLE_SANDBOX_API_KEY" : "PADDLE_LIVE_API_KEY"),
  );
}

const apiKeyEnvName = (env: PaddleEnv) =>
  env === "sandbox" ? "PADDLE_SANDBOX_API_KEY" : "PADDLE_LIVE_API_KEY";

/** Gateway headers when the gateway is selected, otherwise null (direct). */
function getGatewayHeaders(env: PaddleEnv): Record<string, string> | null {
  if (resolvePaddleApiTransport(Deno.env.get(PADDLE_API_TRANSPORT_ENV_NAME)) !== "gateway") {
    return null;
  }
  return requirePaddleGatewayHeaders({
    connectionKey: Deno.env.get(apiKeyEnvName(env)),
    lovableKey: Deno.env.get("LOVABLE_API_KEY"),
  });
}

export function getPaddleClient(env: PaddleEnv): Paddle {
  const gatewayHeaders = getGatewayHeaders(env);
  if (gatewayHeaders) {
    return new Paddle(gatewayHeaders["X-Connection-Api-Key"] ?? "", {
      environment: PADDLE_GATEWAY_BASE_URL as unknown as Environment,
      customHeaders: gatewayHeaders,
    });
  }
  return new Paddle(getPaddleApiKey(env), {
    environment: SDK_ENVIRONMENTS[env] as Environment,
    customHeaders: { "Paddle-Version": PADDLE_API_VERSION },
  });
}

/**
 * Price lookup by external id: `/prices?external_id=<plan>`.
 *
 * The name and path are the gateway's, kept so `get-paddle-price` is unchanged.
 * Paddle itself has no such filter, so this is the only path served.
 */
export async function gatewayFetch(env: PaddleEnv, path: string): Promise<Response> {
  const gatewayHeaders = getGatewayHeaders(env);
  const apiKey = gatewayHeaders ? "" : getPaddleApiKey(env);
  const externalId = path.startsWith("/prices?")
    ? new URLSearchParams(path.slice("/prices?".length)).get("external_id")
    : null;
  if (!externalId) throw new Error("paddle_path_not_supported");
  return await findPaddlePricesByExternalId({
    env,
    apiKey,
    externalId,
    fetchImpl: fetch,
    ...(gatewayHeaders
      ? { gateway: { baseUrl: PADDLE_GATEWAY_BASE_URL, headers: gatewayHeaders } }
      : {}),
  });
}

export function getWebhookSecret(env: PaddleEnv): string {
  return env === "sandbox"
    ? getEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET")
    : getEnv("PAYMENTS_LIVE_WEBHOOK_SECRET");
}

export type VerifyPaymentsWebhookFailureReason =
  | "webhook_secret_not_configured"
  | "missing_header"
  | "invalid_signature_header"
  | "signature_mismatch"
  | "timestamp_stale"
  | "timestamp_future"
  | "invalid_json";

export type VerifyPaymentsWebhookResult =
  | { ok: true; rawBody: string; event: unknown }
  | { ok: false; reason: VerifyPaymentsWebhookFailureReason };

/**
 * Fail-closed Paddle webhook verification for payments-webhook.
 *
 * 1. Resolve env-scoped secret (missing → not_configured, never compare).
 * 2. HMAC-verify raw body + paddle-signature (constant-time, multi-h1).
 * 3. JSON.parse only after signature succeeds.
 *
 * Does not call the Paddle SDK (no LOVABLE_API_KEY required for verify).
 * Never returns secret or signature material in reasons.
 */
export async function verifyPaymentsWebhookRequest(
  req: Request,
  env: PaddleEnv,
  opts?: { nowSeconds?: number },
): Promise<VerifyPaymentsWebhookResult> {
  let secret: string;
  try {
    secret = getWebhookSecret(env);
  } catch {
    return { ok: false, reason: "webhook_secret_not_configured" };
  }

  // Exact raw bytes — never re-serialize.
  const rawBody = await req.text();
  const header = req.headers.get("paddle-signature");

  const verification = await verifyPaddleWebhookSignature(secret, header, rawBody, {
    maxAgeSeconds: PAYMENTS_WEBHOOK_MAX_AGE_SECONDS,
    maxFutureSkewSeconds: PAYMENTS_WEBHOOK_MAX_FUTURE_SKEW_SECONDS,
    nowSeconds: opts?.nowSeconds,
  });
  if (!verification.ok) {
    return { ok: false, reason: verification.reason };
  }

  try {
    const event = JSON.parse(rawBody) as unknown;
    return { ok: true, rawBody, event };
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
}

/**
 * @deprecated Prefer verifyPaymentsWebhookRequest — kept for call sites that
 * still expect throw-on-fail + SDK-shaped events.
 */
export async function verifyWebhook(req: Request, env: PaddleEnv) {
  const result = await verifyPaymentsWebhookRequest(req, env);
  if (!result.ok) {
    throw new Error(result.reason);
  }
  return result.event;
}
