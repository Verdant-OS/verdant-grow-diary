/**
 * Read every price (active and archived) in a Paddle account. Read-only.
 *
 * Paddle's list-prices endpoint has no external id filter, and returns the id
 * as `import_meta.external_id`:
 * https://developer.paddle.com/api-reference/prices/list-prices
 */
import type { PaddleCatalogPrice } from "../../src/lib/paddleCatalogPreflightRules";

/** The largest page Paddle serves for prices, and a bound on how many we read. */
const PRICES_PER_PAGE = 200;
const MAX_PRICE_PAGES = 20;

export type PaddleCatalogRead =
  { ok: true; prices: PaddleCatalogPrice[] } | { ok: false; detail: string; httpStatus?: number };

interface PriceRow {
  id?: unknown;
  status?: unknown;
  import_meta?: { external_id?: unknown } | null;
}

/** A catalog that cannot be read to its end is a failure, never a partial list. */
export async function readPaddleCatalogPrices(input: {
  baseUrl: string;
  apiKey: string;
  fetchImpl: typeof fetch;
}): Promise<PaddleCatalogRead> {
  const prices: PaddleCatalogPrice[] = [];
  let after = "";
  for (let page = 0; page < MAX_PRICE_PAGES; page += 1) {
    const url = new URL("/prices", input.baseUrl);
    url.searchParams.set("status", "active,archived");
    url.searchParams.set("per_page", String(PRICES_PER_PAGE));
    if (after) url.searchParams.set("after", after);
    const res = await input.fetchImpl(url.toString(), {
      headers: { Authorization: `Bearer ${input.apiKey}`, "Paddle-Version": "1" },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return {
        ok: false,
        detail: `Paddle API ${res.status}: ${body.slice(0, 200)}`,
        httpStatus: res.status,
      };
    }
    const payload = (await res.json().catch(() => null)) as {
      data?: unknown;
      meta?: { pagination?: { has_more?: unknown } };
    } | null;
    const hasMore = payload?.meta?.pagination?.has_more;
    if (!Array.isArray(payload?.data) || typeof hasMore !== "boolean") {
      return { ok: false, detail: "unreadable price list from Paddle" };
    }
    for (const row of payload.data as PriceRow[]) {
      if (typeof row?.id !== "string" || typeof row.status !== "string") {
        return { ok: false, detail: "unreadable price in Paddle's list" };
      }
      const externalId = row.import_meta?.external_id;
      prices.push({
        id: row.id,
        status: row.status,
        externalId: typeof externalId === "string" ? externalId : null,
      });
    }
    if (!hasMore) return { ok: true, prices };
    const last = prices.at(-1)?.id;
    if (!last || last === after)
      return { ok: false, detail: "Paddle's price list did not advance" };
    after = last;
  }
  return { ok: false, detail: `more than ${MAX_PRICE_PAGES * PRICES_PER_PAGE} prices in Paddle` };
}
