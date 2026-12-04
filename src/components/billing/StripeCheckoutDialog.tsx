import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getStripe } from "@/lib/stripe";

interface Props {
  clientSecret: string | null;
  onClose: () => void;
}

/** Inline Stripe payment form in a dialog. Mounts once per client secret. */
export function StripeCheckoutDialog({ clientSecret, onClose }: Props) {
  return (
    <Dialog open={clientSecret !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Checkout</DialogTitle>
          <DialogDescription>Payments are processed securely by Stripe.</DialogDescription>
        </DialogHeader>
        {clientSecret && (
          <EmbeddedCheckoutProvider
            key={clientSecret}
            stripe={getStripe()}
            options={{ fetchClientSecret: () => Promise.resolve(clientSecret) }}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        )}
      </DialogContent>
    </Dialog>
  );
}
