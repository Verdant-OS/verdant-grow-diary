import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type Stripe from "stripe";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createStripeClient, getStripeErrorMessage } from "./stripe.server";
import {
  loadSubscriptionRows,
  priceByLookupKey,
  resolveOrCreateCustomer,
  summarizePaidState,
} from "./payments.server";
import {
  PURCHASE_REFUSAL_MESSAGES,
  STRIPE_PACK_SKUS,
  STRIPE_SUBSCRIPTION_SKUS,
  decidePurchase,
  isStripePackSku,
} from "./billingCheckoutRules";

const envSchema = z.enum(["sandbox", "live"]);
const returnUrlSchema = z
  .string()
  .url()
  .refine((u) => u.startsWith("https://") || u.startsWith("http://localhost"), "Invalid return URL");

export type StartPurchaseResult =
  | { kind: "checkout"; clientSecret: string }
  | { kind: "changed_now"; sku: string }
  | { kind: "scheduled"; sku: string; effectiveAt: string | null }
  | { kind: "refused"; message: string }
  | { kind: "error"; message: string };

export const startPurchase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        sku: z.enum([...STRIPE_SUBSCRIPTION_SKUS, ...STRIPE_PACK_SKUS]),
        environment: envSchema,
        returnUrl: returnUrlSchema,
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<StartPurchaseResult> => {
    const { supabase, userId, claims } = context;
    const rows = await loadSubscriptionRows(supabase, userId, data.environment);
    const { state, stripeRow } = summarizePaidState(rows, new Date());
    const decision = decidePurchase(data.sku, state);
    if (decision.kind === "refuse") {
      return { kind: "refused", message: PURCHASE_REFUSAL_MESSAGES[decision.reason] };
    }
    try {
      const stripe = createStripeClient(data.environment);
      const price = await priceByLookupKey(stripe, data.sku);

      if (decision.kind === "new_checkout") {
        const email = typeof claims?.email === "string" ? claims.email : undefined;
        const customer = await resolveOrCreateCustomer(stripe, { email, userId });
        const isPack = isStripePackSku(data.sku);
        const product = price.product as Stripe.Product;
        const params = {
          line_items: [{ price: price.id, quantity: 1 }],
          mode: isPack ? "payment" : "subscription",
          ui_mode: "embedded_page",
          return_url: data.returnUrl,
          customer,
          metadata: { userId, sku: data.sku, managed_payments: "true" },
          ...(isPack
            ? { payment_intent_data: { description: product.name, metadata: { userId, sku: data.sku } } }
            : { subscription_data: { metadata: { userId } } }),
          managed_payments: { enabled: true },
        };
        const session = await stripe.checkout.sessions.create(
          params as unknown as Stripe.Checkout.SessionCreateParams,
        );
        return { kind: "checkout", clientSecret: session.client_secret ?? "" };
      }

      const subId = stripeRow?.stripe_subscription_id;
      if (!subId) return { kind: "error", message: "Could not find your subscription." };
      const sub = await stripe.subscriptions.retrieve(subId);
      const item = sub.items.data[0];
      if (!item) return { kind: "error", message: "Could not find your subscription." };

      if (decision.kind === "change_now") {
        // Upgrade: switch now and charge the prorated difference immediately.
        if (sub.schedule) {
          const scheduleId = typeof sub.schedule === "string" ? sub.schedule : sub.schedule.id;
          await stripe.subscriptionSchedules.release(scheduleId);
        }
        await stripe.subscriptions.update(subId, {
          items: [{ id: item.id, price: price.id }],
          proration_behavior: "always_invoice",
          cancel_at_period_end: false,
        });
        return { kind: "changed_now", sku: data.sku };
      }

      // Downgrade: keep the current plan until the paid period ends.
      const periodEnd = item.current_period_end;
      const scheduleId = sub.schedule
        ? typeof sub.schedule === "string"
          ? sub.schedule
          : sub.schedule.id
        : (await stripe.subscriptionSchedules.create({ from_subscription: subId })).id;
      const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);
      const current = schedule.phases[0];
      await stripe.subscriptionSchedules.update(scheduleId, {
        end_behavior: "release",
        phases: [
          {
            items: [{ price: item.price.id, quantity: 1 }],
            start_date: current?.start_date ?? item.current_period_start,
            end_date: periodEnd,
          },
          { items: [{ price: price.id, quantity: 1 }], proration_behavior: "none" },
        ],
      });
      return {
        kind: "scheduled",
        sku: data.sku,
        effectiveAt: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      };
    } catch (error) {
      return { kind: "error", message: getStripeErrorMessage(error) };
    }
  });

export type PortalResult =
  | { kind: "stripe"; url: string }
  | { kind: "paddle" }
  | { kind: "none" }
  | { kind: "error"; message: string };

/** Opens the billing portal for whichever provider bills this account. */
export const openBillingPortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ environment: envSchema, returnUrl: returnUrlSchema }).parse(d))
  .handler(async ({ data, context }): Promise<PortalResult> => {
    const rows = await loadSubscriptionRows(context.supabase, context.userId, data.environment);
    const { stripeRow, paddleRow } = summarizePaidState(rows, new Date());
    const customer =
      stripeRow?.stripe_customer_id ??
      (paddleRow ? null : rows.find((r) => r.billing_provider === "stripe" && r.stripe_customer_id)?.stripe_customer_id) ??
      null;
    if (customer) {
      try {
        const stripe = createStripeClient(data.environment);
        const portal = await stripe.billingPortal.sessions.create({
          customer,
          return_url: data.returnUrl,
        });
        return { kind: "stripe", url: portal.url };
      } catch (error) {
        return { kind: "error", message: getStripeErrorMessage(error) };
      }
    }
    if (paddleRow) return { kind: "paddle" };
    return { kind: "none" };
  });

/** Confirms a checkout session belongs to the caller and reports whether it is paid. */
export const getCheckoutSessionStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ sessionId: z.string().regex(/^cs_[A-Za-z0-9_]+$/), environment: envSchema }).parse(d),
  )
  .handler(
    async ({
      data,
      context,
    }): Promise<{ status: "paid" | "pending" | "open" | "unknown"; sku: string | null }> => {
      try {
        const stripe = createStripeClient(data.environment);
        const s = await stripe.checkout.sessions.retrieve(data.sessionId);
        if (s.metadata?.userId !== context.userId) return { status: "unknown", sku: null };
        const sku = s.metadata?.sku ?? null;
        if (s.status === "open") return { status: "open", sku };
        return { status: s.payment_status === "unpaid" ? "pending" : "paid", sku };
      } catch {
        return { status: "unknown", sku: null };
      }
    },
  );
