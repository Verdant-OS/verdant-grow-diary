import type Stripe from "stripe";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { createStripeClient, type StripeEnv } from "./stripe.server";
import { isStripePackSku, isStripeSubscriptionSku } from "./billingCheckoutRules";

type Obj = Record<string, unknown>;

function mapStatus(s: string): string | null {
  if (["active", "trialing", "past_due", "canceled", "paused"].includes(s)) return s;
  if (s === "unpaid" || s === "incomplete_expired") return "expired";
  return null; // incomplete: first payment not through, record nothing
}

/**
 * Re-reads the subscription from Stripe and writes its current state, so
 * replays and out-of-order deliveries always land on the latest truth.
 */
export async function syncSubscription(subscriptionId: string, env: StripeEnv): Promise<void> {
  const stripe = createStripeClient(env);
  const sub = await stripe.subscriptions.retrieve(subscriptionId, { expand: ["items.data.price"] });
  const userId = sub.metadata?.userId;
  if (!userId) {
    console.error("stripe webhook: subscription without userId", sub.id);
    return;
  }
  const item = sub.items.data[0];
  const price = item?.price;
  const sku = price?.lookup_key ?? price?.metadata?.lovable_external_id ?? null;
  if (!isStripeSubscriptionSku(sku)) {
    console.error("stripe webhook: unmapped price", price?.id);
    return;
  }
  const status = mapStatus(sub.status);
  if (!status) return;
  const periodStart = item?.current_period_start;
  const periodEnd = item?.current_period_end;
  // Scheduled downgrade: the next phase's price, shown to the customer.
  let scheduledAction: string | null = null;
  let scheduledAt: string | null = null;
  if (sub.cancel_at_period_end && periodEnd) {
    scheduledAction = "cancel";
    scheduledAt = new Date(periodEnd * 1000).toISOString();
  } else if (sub.schedule) {
    const scheduleId = typeof sub.schedule === "string" ? sub.schedule : sub.schedule.id;
    const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId, {
      expand: ["phases.items.price"],
    });
    const next = schedule.phases.find((p) => p.start_date > Math.floor(Date.now() / 1000));
    const nextPrice = next?.items[0]?.price as Stripe.Price | string | undefined;
    const nextSku = typeof nextPrice === "object" ? nextPrice.lookup_key : null;
    if (next && nextSku && nextSku !== sku) {
      scheduledAction = `change:${nextSku}`;
      scheduledAt = new Date(next.start_date * 1000).toISOString();
    }
  }
  const productId = typeof price.product === "string" ? price.product : price.product.id;
  const { error } = await supabaseAdmin.from("subscriptions").upsert(
    {
      user_id: userId,
      billing_provider: "stripe",
      stripe_subscription_id: sub.id,
      stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
      paddle_subscription_id: null,
      paddle_customer_id: null,
      product_id: productId,
      price_id: sku,
      status,
      current_period_start: periodStart ? new Date(periodStart * 1000).toISOString() : null,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      cancel_at_period_end: sub.cancel_at_period_end ?? false,
      scheduled_change_action: scheduledAction,
      scheduled_change_at: scheduledAt,
      environment: env,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" },
  );
  if (error) throw new Error(`subscription upsert failed: ${error.message}`);
}

async function recordPack(
  env: StripeEnv,
  paymentIntentId: string,
  userId: string,
  sku: string,
  refunded: boolean,
): Promise<void> {
  const { error } = await supabaseAdmin.rpc("stripe_record_credit_payment" as never, {
    p_environment: env,
    p_payment_id: paymentIntentId,
    p_user_id: userId,
    p_price_id: sku,
    p_refunded: refunded,
  } as never);
  if (error) throw new Error(`credit pack record failed: ${error.message}`);
}

async function sendOrderEmail(
  userId: string,
  orderId: string,
  productName: string,
  amountCents: number | null,
  currency: string | null,
): Promise<void> {
  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
    const user = data?.user;
    const email = user?.email;
    if (!user || !email) return;
    const firstName = (user.user_metadata as Obj | undefined)?.first_name;
    const amountFormatted =
      amountCents != null && currency
        ? new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(
            amountCents / 100,
          )
        : undefined;
    const resp = await fetch(`${process.env.SUPABASE_URL}/functions/v1/send-transactional-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({
        templateName: "order-confirmation",
        recipientEmail: email,
        idempotencyKey: `order-confirm:${orderId}`,
        templateData: {
          firstName: typeof firstName === "string" ? firstName : undefined,
          productName,
          amountFormatted,
          orderId,
          dashboardUrl: "https://verdantgrowdiary.com/dashboard",
        },
      }),
    });
    if (!resp.ok) console.error("stripe webhook: order email non-2xx", resp.status);
  } catch (e) {
    console.error("stripe webhook: order email failed", e);
  }
}

async function fulfilSession(session: Obj, env: StripeEnv): Promise<void> {
  if (session.payment_status === "unpaid") return; // wait for async_payment_succeeded
  const meta = (session.metadata ?? {}) as Obj;
  const userId = typeof meta.userId === "string" ? meta.userId : null;
  const sku = typeof meta.sku === "string" ? meta.sku : null;
  if (!userId || !sku) return;
  const amount = typeof session.amount_total === "number" ? session.amount_total : null;
  const currency = typeof session.currency === "string" ? session.currency : null;
  if (session.mode === "payment" && isStripePackSku(sku)) {
    const pi = typeof session.payment_intent === "string" ? session.payment_intent : null;
    if (!pi) return;
    await recordPack(env, pi, userId, sku, false);
    await sendOrderEmail(userId, pi, sku === "credit_pack_50" ? "50 AI Doctor credits" : "150 AI Doctor credits", amount, currency);
    return;
  }
  if (session.mode === "subscription" && typeof session.subscription === "string") {
    await syncSubscription(session.subscription, env);
    const name = sku.startsWith("craft") ? "Verdant Craft" : "Verdant Pro";
    await sendOrderEmail(userId, String(session.id), name, amount, currency);
  }
}

async function handleRefund(charge: Obj, env: StripeEnv): Promise<void> {
  if (charge.refunded !== true) return; // partial refunds keep the pack
  const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : null;
  if (!pi) return;
  const stripe = createStripeClient(env);
  const intent = await stripe.paymentIntents.retrieve(pi);
  const userId = intent.metadata?.userId;
  const sku = intent.metadata?.sku;
  if (userId && isStripePackSku(sku)) await recordPack(env, pi, userId, sku, true);
}

export async function handleStripeEvent(
  event: { type: string; data: { object: Obj } },
  env: StripeEnv,
): Promise<void> {
  const obj = event.data.object;
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await fulfilSession(obj, env);
      break;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      if (typeof obj.id === "string") await syncSubscription(obj.id, env);
      break;
    case "invoice.paid": {
      const parent = obj.parent as Obj | undefined;
      const details = parent?.subscription_details as Obj | undefined;
      const subId = typeof details?.subscription === "string" ? details.subscription : null;
      if (subId) await syncSubscription(subId, env);
      break;
    }
    case "charge.refunded":
      await handleRefund(obj, env);
      break;
    default:
      console.log("stripe webhook: unhandled", event.type);
  }
}
