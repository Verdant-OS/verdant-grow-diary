# Billing and account audit — gaps and plan

Read-only source audit, 2026-12-04. Nothing was changed, run against providers, or tested live.

## How it works today
- **Catalog:** Free; Pro $12/mo or $99/yr; Craft $29/mo or $249/yr; credit packs 50/$9 and 150/$19; Founder Lifetime is retired (existing holders keep it).
- **Checkout:** `/pricing` can send Pro to Stripe; Craft, credit packs and all of `/upgrade` go to Paddle. If Stripe isn't configured, Pro quietly falls back to Paddle.
- **Access:** the subscriptions table is the only source of truth. Founder beats every other plan. `past_due` keeps access until the provider cancels.
- **Renewals:** Stripe subscription updates refresh the billing period. Paddle updates are applied in whatever order they arrive.

## Gaps (most serious first)
1. **Stripe customers can't manage or cancel**: "Manage subscription" only opens Paddle's portal.
2. **Stripe customers can't delete their account**: deletion only knows how to cancel Paddle, so it blocks safely.
3. **Paddle updates arriving out of order** can overwrite a newer cancel or plan change.
4. **No real plan change**: upgrading creates a new checkout, and Paddle doesn't stop a second paid plan, so double billing is possible.
5. **The success page says "confirmed" for anyone who already has a paid plan**, even if their new credit pack or upgrade hasn't landed.
6. **Refunds**: refunded credit packs aren't taken back, and the Stripe side ignores refunds.
7. **No Verdant order-confirmation email for Stripe purchases.**
8. **Founder plus a recurring plan**: Settings hides the manage button and says "nothing to cancel."
9. **Test-mode inconsistency**: a test subscription unlocks AI credits but not database-limited features like more grows or longer sensor history.
10. **Plan display can flash the previous account's plan** after switching users, and accounts with more than 20 subscription rows can show the wrong plan.
11. **Settings has no email change or password change.**

## Fix plan (build order, waits on approval)
1. Pick the payment provider for every product and use it on both `/pricing` and `/upgrade`.
2. Manage-subscription and account deletion each work out the provider and call Stripe or Paddle to match.
3. Block a second paid plan on every checkout; turn upgrades into plan changes on the existing subscription.
4. Ignore Paddle events older than what's already saved.
5. The success page checks for the specific purchase.
6. Handle refunds: take back refunded packs and process Stripe refund events.
7. Send the Stripe order-confirmation email.
8. Fix the Founder display, test-mode consistency, the account-switch race, and the 20-row limit.
9. Add email change and password change to Settings.
Each step gets tests that fail before the fix and pass after.

## Testing in the preview (after the build)
- Sign in with a throwaway account and buy Pro monthly. Test card **4242 4242 4242 4242**, any future expiry, any CVC, any ZIP.
- Check that Pro unlocks, then open Manage subscription and cancel. Access should last until the period ends.
- Declined card: **4000 0000 0000 0002**. Card that asks for extra verification: **4000 0025 0000 3155**.
- Buy a credit pack and check that the balance goes up only after the purchase lands.
- Delete the test account and check that the subscription is cancelled first.
