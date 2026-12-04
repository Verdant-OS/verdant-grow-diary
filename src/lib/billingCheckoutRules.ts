/**
 * Pure rules for built-in Stripe purchases (owner decisions 2026-12-04):
 *  - Every new purchase (Pro, Craft, credit packs) goes through Stripe.
 *  - Upgrades apply immediately with proration; downgrades start at renewal.
 *  - Buying the plan you already have is refused, so nobody pays twice.
 *  - Credit packs need an active paid plan.
 * No I/O, no clock.
 */

export const STRIPE_SUBSCRIPTION_SKUS = [
  "pro_monthly",
  "pro_annual",
  "craft_monthly",
  "craft_annual",
] as const;
export const STRIPE_PACK_SKUS = ["credit_pack_50", "credit_pack_150"] as const;

export type StripeSubscriptionSku = (typeof STRIPE_SUBSCRIPTION_SKUS)[number];
export type StripePackSku = (typeof STRIPE_PACK_SKUS)[number];
export type StripeSku = StripeSubscriptionSku | StripePackSku;

export function isStripeSubscriptionSku(v: unknown): v is StripeSubscriptionSku {
  return typeof v === "string" && (STRIPE_SUBSCRIPTION_SKUS as readonly string[]).includes(v);
}
export function isStripePackSku(v: unknown): v is StripePackSku {
  return typeof v === "string" && (STRIPE_PACK_SKUS as readonly string[]).includes(v);
}
export function isStripeSku(v: unknown): v is StripeSku {
  return isStripeSubscriptionSku(v) || isStripePackSku(v);
}

const SKU_TIER: Record<StripeSubscriptionSku, number> = {
  pro_monthly: 1,
  pro_annual: 1,
  craft_monthly: 2,
  craft_annual: 2,
};

export interface CurrentPaidState {
  /** Current entitling recurring Stripe subscription, if any. */
  stripeSku: StripeSubscriptionSku | null;
  /** True when that Stripe subscription is set to cancel at period end. */
  stripeCancelAtPeriodEnd: boolean;
  /** True when an entitling recurring Paddle subscription exists. */
  hasPaddleRecurring: boolean;
  /** True when the account holds Founder Lifetime. */
  hasFounderLifetime: boolean;
}

export type PurchaseDecision =
  | { kind: "new_checkout" }
  | { kind: "change_now"; from: StripeSubscriptionSku } // upgrade, prorated
  | { kind: "change_at_renewal"; from: StripeSubscriptionSku } // downgrade
  | { kind: "refuse"; reason: PurchaseRefusal };

export type PurchaseRefusal =
  | "unknown_sku"
  | "already_on_plan"
  | "manage_existing_paddle"
  | "pack_requires_paid_plan";

/**
 * Upgrade = higher tier, or same tier moving monthly → annual.
 * Everything else (lower tier, annual → monthly) is a downgrade.
 */
export function isUpgrade(from: StripeSubscriptionSku, to: StripeSubscriptionSku): boolean {
  if (SKU_TIER[to] !== SKU_TIER[from]) return SKU_TIER[to] > SKU_TIER[from];
  return from.endsWith("_monthly") && to.endsWith("_annual");
}

export function decidePurchase(sku: unknown, state: CurrentPaidState): PurchaseDecision {
  if (!isStripeSku(sku)) return { kind: "refuse", reason: "unknown_sku" };
  const hasPaid = state.stripeSku !== null || state.hasPaddleRecurring || state.hasFounderLifetime;
  if (isStripePackSku(sku)) {
    return hasPaid ? { kind: "new_checkout" } : { kind: "refuse", reason: "pack_requires_paid_plan" };
  }
  if (state.hasPaddleRecurring) return { kind: "refuse", reason: "manage_existing_paddle" };
  if (state.stripeSku === null) return { kind: "new_checkout" };
  if (state.stripeSku === sku) {
    return { kind: "refuse", reason: "already_on_plan" };
  }
  return isUpgrade(state.stripeSku, sku)
    ? { kind: "change_now", from: state.stripeSku }
    : { kind: "change_at_renewal", from: state.stripeSku };
}

/** Plain-language message for each refusal. */
export const PURCHASE_REFUSAL_MESSAGES: Record<PurchaseRefusal, string> = {
  unknown_sku: "That plan isn't available.",
  already_on_plan: "You're already on this plan.",
  manage_existing_paddle:
    "Your current subscription is billed through our previous provider. Change or cancel it from Settings → Manage subscription first.",
  pack_requires_paid_plan: "Credit packs are available on a paid plan.",
};

/**
 * Success-page confirmation for a Stripe return. Only the purchase just made
 * counts: an existing paid plan never confirms a new pack or plan change.
 */
export function isStripePurchaseConfirmed(input: {
  sessionStatus: "paid" | "pending" | "open" | "unknown" | null;
  sku: string | null;
  currentPlanId: string | null;
}): boolean {
  if (input.sessionStatus !== "paid" || !isStripeSku(input.sku)) return false;
  if (isStripePackSku(input.sku)) return true;
  return input.currentPlanId === input.sku;
}
