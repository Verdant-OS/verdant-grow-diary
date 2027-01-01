/**
 * Direct connection to Paddle's own API (no Lovable gateway).
 *
 * Pure: no Deno and no SDK import, so the caller passes the key and `fetch`.
 * `_shared/paddle.ts` reads the secrets and is the only production caller.
 *
 * Every failure is a constant code. No message, log line or response built here
 * holds the API key or Paddle's response body.
 */
import type { PaidPlanId } from "./lib/lib/paidPlanAllowlist.ts";

export type PaddleApiEnvironment = "sandbox" | "live";

export const PADDLE_API_BASE_URLS: Readonly<Record<PaddleApiEnvironment, string>> = {
  sandbox: "https://sandbox-api.paddle.com",
  live: "https://api.paddle.com",
};

/** Paddle's API version, pinned so an account default cannot change responses. */
export const PADDLE_API_VERSION = "1";

/** Paddle's own key prefixes. Keys made before May 6, 2025 carry no prefix. */
const API_KEY_PREFIXES: Readonly<Record<PaddleApiEnvironment, string>> = {
  sandbox: "pdl_sdbx_apikey_",
  live: "pdl_live_apikey_",
};

/** The largest page Paddle serves for prices, and a bound on how many we read. */
const PRICES_PER_PAGE = 200;
const MAX_PRICE_PAGES = 10;

export type PaddleKeyFailure =
  "paddle_api_key_missing" | "paddle_api_key_malformed" | "paddle_api_key_environment_mismatch";

const KEY_FAILURES: ReadonlySet<string> = new Set<PaddleKeyFailure>([
  "paddle_api_key_missing",
  "paddle_api_key_malformed",
  "paddle_api_key_environment_mismatch",
]);

/**
 * Check a configured key before it is used in any request.
 *
 * A key whose prefix names the other environment, or any other `pdl_` secret
 * (for example a webhook secret), is refused here. A key with no prefix is
 * passed on, because Paddle's older keys have none; Paddle refuses it if it is
 * not valid for the environment's own host.
 */
export function requirePaddleApiKey(env: PaddleApiEnvironment, value: string | undefined): string {
  const key = (value ?? "").trim();
  if (key.length === 0) throw new Error("paddle_api_key_missing" satisfies PaddleKeyFailure);
  // `fetch` puts an invalid header value in its error text, which would show the key.
  if (!/^[\x21-\x7e]+$/.test(key)) {
    throw new Error("paddle_api_key_malformed" satisfies PaddleKeyFailure);
  }
  if (key.startsWith("pdl_") && !key.startsWith(API_KEY_PREFIXES[env])) {
    throw new Error("paddle_api_key_environment_mismatch" satisfies PaddleKeyFailure);
  }
  return key;
}

/**
 * A short code for a failed Paddle call that is safe to log or store. Paddle's
 * SDK puts up to 500 characters of the response body in `error.message`, so the
 * message itself is never used.
 */
export function paddleFailureCode(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  if (typeof message === "string" && KEY_FAILURES.has(message)) return message;
  if (typeof code === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(code)) return `paddle_${code}`;
  return "paddle_request_failed";
}

/**
 * How each plan id must be billed; `null` is a one-time price. The webhook grants
 * plans from subscription events and packs from one-time transactions, so a price
 * billed the other way is paid for and grants nothing. Typed by plan id, so a new
 * plan without an entry here does not compile.
 */
const BILLING_INTERVALS: Readonly<Record<PaidPlanId, "month" | "year" | null>> = {
  pro_monthly: "month",
  pro_annual: "year",
  craft_monthly: "month",
  craft_annual: "year",
  founder_lifetime: null,
  credit_pack_50: null,
  credit_pack_150: null,
};

type PriceRow = {
  id?: unknown;
  status?: unknown;
  billing_cycle?: { interval?: unknown; frequency?: unknown } | null;
  import_meta?: { external_id?: unknown } | null;
  product?: { import_meta?: { external_id?: unknown } | null } | null;
};

/**
 * True when `payments-webhook` can turn a purchase of this price into access and
 * the price is billed the way its plan id says.
 *
 * The webhook reads the external id from the price, and for subscriptions from
 * the product too. Without them it records the event and grants nothing, so the
 * buyer would be charged and stay on Free. Such a price must not reach checkout.
 */
function priceCanGrant(price: PriceRow, externalId: string): boolean {
  if (price.status !== "active" || price.import_meta?.external_id !== externalId) return false;
  const interval = Object.hasOwn(BILLING_INTERVALS, externalId)
    ? BILLING_INTERVALS[externalId as PaidPlanId]
    : undefined;
  if (interval === undefined) return false;
  const cycle = price.billing_cycle;
  if (interval === null) return cycle === null;
  if (cycle?.interval !== interval || cycle.frequency !== 1) return false;
  const productExternalId = price.product?.import_meta?.external_id;
  return typeof productExternalId === "string" && productExternalId.length > 0;
}

/** Same status, no body: the caller only needs to know that it failed. */
const failed = (status: number) => new Response(null, { status });

/**
 * Find the active prices whose `import_meta.external_id` is `externalId`.
 *
 * Paddle's list-prices endpoint has no external id filter (the gateway added
 * one), so this reads the active prices and matches them here. It answers with
 * `{ data: [{ id }] }`, the part of the gateway's answer that callers use. An
 * upstream error keeps its status and loses its body. An answer that cannot be
 * read to the end is 502, never a partial result.
 */
export async function findPaddlePricesByExternalId(input: {
  env: PaddleApiEnvironment;
  apiKey: string;
  externalId: string;
  fetchImpl: typeof fetch;
  /**
   * Set only for the Lovable gateway (`_shared/paddleGatewayApi.ts`): its base
   * URL and headers replace Paddle's own host and the bearer key. The answer is
   * read and matched the same way, so a price that cannot grant is still refused.
   */
  gateway?: { baseUrl: string; headers: Record<string, string> };
}): Promise<Response> {
  const { env, apiKey, externalId, fetchImpl, gateway } = input;
  const baseUrl = gateway ? gateway.baseUrl : PADDLE_API_BASE_URLS[env];
  const headers = gateway
    ? gateway.headers
    : { Authorization: `Bearer ${apiKey}`, "Paddle-Version": PADDLE_API_VERSION };
  const matches: Array<{ id: string }> = [];
  let after = "";
  for (let page = 0; page < MAX_PRICE_PAGES; page += 1) {
    const url = new URL(`${baseUrl}/prices`);
    // The gateway can filter by external id; Paddle's own API cannot.
    if (gateway) url.searchParams.set("external_id", externalId);
    url.searchParams.set("status", "active");
    url.searchParams.set("include", "product");
    url.searchParams.set("per_page", String(PRICES_PER_PAGE));
    if (after) url.searchParams.set("after", after);

    const response = await fetchImpl(url.toString(), { headers });
    if (!response.ok) return failed(response.status);

    const body = (await response.json().catch(() => null)) as {
      data?: unknown;
      meta?: { pagination?: { has_more?: unknown } };
    } | null;
    const hasMore = body?.meta?.pagination?.has_more;
    if (!Array.isArray(body?.data) || typeof hasMore !== "boolean") return failed(502);

    const prices = body.data as PriceRow[];
    for (const price of prices) {
      if (typeof price?.id === "string" && priceCanGrant(price, externalId)) {
        matches.push({ id: price.id });
      }
    }
    if (!hasMore) {
      return new Response(JSON.stringify({ data: matches }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    const last = prices.at(-1)?.id;
    if (typeof last !== "string" || last === after) return failed(502);
    after = last;
  }
  return failed(502);
}
