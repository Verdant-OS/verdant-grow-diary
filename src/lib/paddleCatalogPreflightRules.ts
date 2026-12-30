/**
 * What the Paddle catalog preflight expects of each paid id, as pure rules.
 * `scripts/verify-paddle-craft-catalog.ts` reads the catalog and prints.
 *
 * The expectations follow the release rules in docs/billing.md and
 * docs/paddle-paid-launch-runbook.md. Every id in PAID_PLAN_IDS is checked: one
 * with no entry here must be active.
 */
import type { PaidPlanId } from "./paidPlanAllowlist";

export type PaddleCatalogEnv = "sandbox" | "live";

export interface PaddleCatalogPrice {
  id: string;
  status: string;
  externalId: string | null;
}

/**
 * - `active`: buyers need it, so an active price must exist.
 * - `retired`: no longer sold, so no active price may exist. Paddle.js still
 *   sells an active price to anyone who passes its id.
 * - `not_sold_yet`: deliberately absent; an active price is fine too.
 */
export type PaddlePriceExpectation = "active" | "retired" | "not_sold_yet";

/**
 * Craft has no live Paddle product (docs/billing.md). When Craft goes on sale,
 * remove its `live` entries so a missing live price fails here again.
 */
const EXCEPTIONS: Readonly<
  Partial<Record<PaidPlanId, Partial<Record<PaddleCatalogEnv, PaddlePriceExpectation>>>>
> = {
  founder_lifetime: { sandbox: "retired", live: "retired" },
  craft_monthly: { live: "not_sold_yet" },
  craft_annual: { live: "not_sold_yet" },
};

export function paddlePriceExpectation(
  env: PaddleCatalogEnv,
  externalId: string,
): PaddlePriceExpectation {
  if (!Object.hasOwn(EXCEPTIONS, externalId)) return "active";
  return EXCEPTIONS[externalId as PaidPlanId]?.[env] ?? "active";
}

export type PaddlePriceCheck =
  | { status: "pass"; detail: string }
  | {
      status: "fail";
      detail: string;
      cause: { kind: "missing" } | { kind: "inactive" } | { kind: "still_active" };
    };

export function checkPaddlePrice(
  env: PaddleCatalogEnv,
  externalId: string,
  catalog: readonly PaddleCatalogPrice[],
): PaddlePriceCheck {
  const expectation = paddlePriceExpectation(env, externalId);
  const rows = catalog.filter((price) => price.externalId === externalId);
  const active = rows.find((price) => price.status === "active");

  if (expectation === "retired") {
    if (active) {
      return {
        status: "fail",
        detail: `retired price ${active.id} is still active in Paddle — archive it`,
        cause: { kind: "still_active" },
      };
    }
    return {
      status: "pass",
      detail: rows.length > 0 ? "retired, archived in Paddle" : "retired, no price in Paddle",
    };
  }
  if (active) return { status: "pass", detail: `active price ${active.id}` };
  if (expectation === "not_sold_yet") {
    return { status: "pass", detail: `not sold in ${env}, no active price` };
  }
  if (rows.length === 0) {
    return {
      status: "fail",
      detail: "no price entity found (checked active + archived)",
      cause: { kind: "missing" },
    };
  }
  return {
    status: "fail",
    detail: `found ${rows.length} entry/entries but none are active (status: ${rows
      .map((price) => price.status)
      .join(",")})`,
    cause: { kind: "inactive" },
  };
}
