import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook, type StripeEnv } from "@/lib/stripe.server";
import { handleStripeEvent } from "@/lib/stripeWebhookHandlers.server";

// Public by design: every request is authenticated by its Stripe signature.
export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          return Response.json({ received: true, ignored: "invalid env" });
        }
        const env: StripeEnv = rawEnv;
        let event;
        try {
          event = await verifyWebhook(request, env);
        } catch (e) {
          console.error("stripe webhook: signature rejected", e);
          return new Response("Invalid signature", { status: 400 });
        }
        try {
          await handleStripeEvent(event, env);
          return Response.json({ received: true });
        } catch (e) {
          console.error("stripe webhook: handler error", e);
          return new Response("Webhook error", { status: 500 });
        }
      },
    },
  },
});
