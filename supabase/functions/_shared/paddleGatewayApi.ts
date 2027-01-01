/**
 * Connection to Paddle through Lovable's connector gateway, for the built-in
 * Lovable Payments account.
 *
 * Used only when `PADDLE_API_TRANSPORT` is exactly `gateway`
 * (`_shared/paddle.ts`). Every other value keeps the direct connection in
 * `_shared/paddleDirectApi.ts`, which sends our own Paddle key to Paddle.
 *
 * Pure: no Deno and no SDK import. Every failure is a constant code. No
 * message built here holds a key.
 */
import type { PaddleKeyFailure } from "./paddleDirectApi.ts";

export const PADDLE_API_TRANSPORT_ENV_NAME = "PADDLE_API_TRANSPORT";
export const PADDLE_GATEWAY_BASE_URL = "https://connector-gateway.lovable.dev/paddle";

export type PaddleApiTransport = "direct" | "gateway";

/** Only the exact value `gateway` selects the gateway. Anything else is direct. */
export function resolvePaddleApiTransport(raw: string | undefined): PaddleApiTransport {
  return raw === "gateway" ? "gateway" : "direct";
}

export type PaddleGatewayFailure = PaddleKeyFailure | "lovable_api_key_missing";

/** `fetch` puts an invalid header value in its error text, which would show the key. */
const HEADER_SAFE = /^[\x21-\x7e]+$/;

/**
 * The two gateway headers. A connection key is not a Paddle key, so it has no
 * Paddle prefix to check; it is refused only when missing or not header-safe.
 */
export function requirePaddleGatewayHeaders(input: {
  connectionKey: string | undefined;
  lovableKey: string | undefined;
}): Record<string, string> {
  const connectionKey = (input.connectionKey ?? "").trim();
  if (connectionKey.length === 0) {
    throw new Error("paddle_api_key_missing" satisfies PaddleGatewayFailure);
  }
  if (!HEADER_SAFE.test(connectionKey)) {
    throw new Error("paddle_api_key_malformed" satisfies PaddleGatewayFailure);
  }
  const lovableKey = (input.lovableKey ?? "").trim();
  if (lovableKey.length === 0 || !HEADER_SAFE.test(lovableKey)) {
    throw new Error("lovable_api_key_missing" satisfies PaddleGatewayFailure);
  }
  return { "X-Connection-Api-Key": connectionKey, "Lovable-API-Key": lovableKey };
}
