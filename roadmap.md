
## Payments: connect the existing checkout to the new Paddle setup (2027-01-01)

- [x] Add the site's plans to the test catalog: pro_monthly, pro_annual, craft_monthly, craft_annual, credit_pack_50, credit_pack_150.
- [ ] Waits on owner approval: point the shared payment code at the new connection (today it calls the provider directly with an account key of the old account).
- [ ] Waits on owner approval: set the stored price references for the six prices (Craft ones are missing), and confirm the payments environment setting.
- [ ] Waits on owner approval: send test payment confirmations to the existing `payments-webhook` function (the new setup targets a page address this app does not have).
- [ ] Waits on owner approval: deploy the affected payment functions to the backend, then test a purchase in the preview.
- [ ] Owner decision: the one existing live subscriber belongs to the previous payment account; its renewals and cancellations may no longer be accepted.
