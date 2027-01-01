
## Payments: connect the existing checkout to the new Paddle setup (2027-01-01)

- [x] Add the site's plans to the test catalog: pro_monthly, pro_annual, craft_monthly, craft_annual, credit_pack_50, credit_pack_150.
- [x] Add explicit gateway transport to shared payment code, retaining direct transport by default; save PADDLE_API_TRANSPORT=gateway.
- [x] Save Craft monthly and annual price references.
- [x] Redirect test payment confirmations to the existing payments-webhook function.
- [x] Deploy get-paddle-price, payments-webhook, paddle-portal-session and delete-account with the updated shared code.
- [ ] BLOCKED: four existing Pro/credit-pack price references were not replaced; owner declined the secure update form. Do not retry without a new request.
- [ ] NOT_MEASURED: payments environment alignment, signed-in price lookup, full purchase, subscription changes and credit-pack grant. No further payment operations after the declined form.
- [ ] NOT_MEASURED: existing buy-button provider selection in the served app; no frontend checkout change was made.
- [ ] Owner decision: one active live subscription exists; its original payment-account ownership and ongoing notification compatibility are unverified.
