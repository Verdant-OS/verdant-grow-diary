import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import type { StripeEnv } from "./stripe.server";
import {
  isStripeSubscriptionSku,
  type CurrentPaidState,
  type StripeSubscriptionSku,
} from "./billingCheckoutRules";

export interface SubRow {
  billing_provider: string | null;
  price_id: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  paddle_subscription_id: string | null;
  created_at: string;
}

/** Same access rule as the entitlement resolver: still paid right now. */
export function rowEntitles(row: SubRow, now: Date): boolean {
  const end = row.current_period_end ? Date.parse(row.current_period_end) : null;
  if (row.price_id === "founder_lifetime") return row.status === "active";
  if (["active", "trialing", "past_due"].includes(row.status)) return end === null || end > now.getTime();
  if (row.status === "canceled") return end !== null && end > now.getTime();
  return false;
}

export async function loadSubscriptionRows(
  supabase: SupabaseClient,
  userId: string,
  env: StripeEnv,
): Promise<SubRow[]> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select(
      "billing_provider,price_id,status,current_period_end,cancel_at_period_end,stripe_subscription_id,stripe_customer_id,paddle_subscription_id,created_at",
    )
    .eq("user_id", userId)
    .eq("environment", env)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true });
  if (error) throw new Error("Could not read your subscription");
  return (data ?? []) as SubRow[];
}

export function summarizePaidState(rows: SubRow[], now: Date): {
  state: CurrentPaidState;
  stripeRow: SubRow | null;
  paddleRow: SubRow | null;
} {
  const live = rows.filter((r) => rowEntitles(r, now));
  const stripeRow =
    live.find(
      (r) => r.billing_provider === "stripe" && r.stripe_subscription_id && isStripeSubscriptionSku(r.price_id),
    ) ?? null;
  const paddleRow =
    live.find((r) => (r.billing_provider ?? "paddle") === "paddle" && r.price_id !== "founder_lifetime") ??
    null;
  return {
    stripeRow,
    paddleRow,
    state: {
      stripeSku: stripeRow ? (stripeRow.price_id as StripeSubscriptionSku) : null,
      stripeCancelAtPeriodEnd: stripeRow?.cancel_at_period_end ?? false,
      hasPaddleRecurring: paddleRow !== null,
      hasFounderLifetime: live.some((r) => r.price_id === "founder_lifetime"),
    },
  };
}

/** Find or create the Stripe customer carrying metadata.userId. */
export async function resolveOrCreateCustomer(
  stripe: Stripe,
  options: { email?: string; userId: string },
): Promise<string> {
  if (!/^[a-zA-Z0-9_-]+$/.test(options.userId)) throw new Error("Invalid userId");
  const found = await stripe.customers.search({
    query: `metadata['userId']:'${options.userId}'`,
    limit: 1,
  });
  if (found.data.length) return found.data[0].id;
  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    if (existing.data.length) {
      const customer = existing.data[0];
      if (customer.metadata?.userId !== options.userId) {
        await stripe.customers.update(customer.id, {
          metadata: { ...customer.metadata, userId: options.userId },
        });
      }
      return customer.id;
    }
  }
  const created = await stripe.customers.create({
    ...(options.email && { email: options.email }),
    metadata: { userId: options.userId },
  });
  return created.id;
}

export async function priceByLookupKey(stripe: Stripe, key: string): Promise<Stripe.Price> {
  const prices = await stripe.prices.list({ lookup_keys: [key], expand: ["data.product"] });
  const price = prices.data[0];
  if (!price) throw new Error("Price not found");
  return price;
}
