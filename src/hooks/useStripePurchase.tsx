import { useCallback, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { startPurchase } from "@/lib/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import type { StripeSku } from "@/lib/billingCheckoutRules";
import { StripeCheckoutDialog } from "@/components/billing/StripeCheckoutDialog";

/**
 * One entry point for every new purchase (owner decision 2026-12-04):
 * opens Stripe checkout, or changes the existing Stripe plan
 * (upgrade now, downgrade at renewal).
 */
export function useStripePurchase(opts?: { onPlanChanged?: () => void }) {
  const start = useServerFn(startPurchase);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const purchase = useCallback(
    async (sku: StripeSku) => {
      setLoading(true);
      try {
        const environment = getStripeEnvironment();
        const returnUrl = `${window.location.origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}&sku=${sku}`;
        const result = await start({ data: { sku, environment, returnUrl } });
        switch (result.kind) {
          case "checkout":
            if (!result.clientSecret) throw new Error("Checkout could not start.");
            setClientSecret(result.clientSecret);
            break;
          case "changed_now":
            toast.success("Your plan was upgraded. The prorated difference was charged.");
            opts?.onPlanChanged?.();
            break;
          case "scheduled":
            toast.success(
              result.effectiveAt
                ? `Your plan will change on ${new Date(result.effectiveAt).toLocaleDateString()}. You keep your current plan until then.`
                : "Your plan will change at your next renewal.",
            );
            opts?.onPlanChanged?.();
            break;
          case "refused":
            toast.message(result.message);
            break;
          case "error":
            throw new Error(result.message);
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Checkout could not start.");
      } finally {
        setLoading(false);
      }
    },
    [start, opts],
  );

  const dialog = (
    <StripeCheckoutDialog clientSecret={clientSecret} onClose={() => setClientSecret(null)} />
  );
  return { purchase, loading, dialog };
}
