# PADDLE-DIRECT-API-20261226

```text
TASK PADDLE-DIRECT-API-20261226  priority: P1  status: OPEN
goal: Verdant's server functions call Matthew's own Paddle account directly instead of going through Lovable's connector gateway.
why: On 2026-12-26 checkout did not open in production. Per the coordinating session's read-only checks, Lovable's built-in payment provider is Stripe and neither Paddle API key secret exists, so every Paddle call through the gateway fails. Matthew, 2026-12-26 17:30 UTC: "Build the draft PR". That is a draft only: no ready mark, merge, deploy, secret, setting, provider or price change.
branch: claude/paddle-direct-api
base: verdant-grow-diary at f653f17d223cd25a4b4ab1d4db682929396e5ba6
checkout: git fetch origin claude/paddle-direct-api verdant-grow-diary && git switch claude/paddle-direct-api && git merge origin/verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3314 (ready for review, not a draft; marked ready by cheekhimself 2026-12-26 11:59 CT); its body names the head SHA and the CI runs
head_sha: the PR body names the full SHA
state: open and ready for review; not queued or merged; the Paddle hold remains
current_step: wording-only update of this file after the reviews at 1613528b9019f8ad6b27e00cd2f2691c72d00e69. Required CI finished at that head (38 passed, 1 skipped as expected). Results for a newer head are on the PR's checks.
next_action: independent Seat A and Seat C (not a session that wrote this) review the exact new head
post_merge_check: after the owner's steps in docs/paddle-paid-launch-runbook.md "Direct Paddle connection: order at the live switch", a signed-in Free account opens Pro Monthly and Pro Annual checkout and stops before paying. NOT_MEASURED until then.
active_writer: none after this update, made by Claude thread session (task mv1bb43cad286c2e2a86a5559e21a27bb4) on Matthew's "Fix the wording", 2026-12-27 11:59 CT. The code was written by task u2cd8995ed663aebc972dcc644699cbd6.
decisions:
- Secret names stay PADDLE_LIVE_API_KEY and PADDLE_SANDBOX_API_KEY. The code, the docs, the catalog preflight workflow and locked tests already use them. Risk: Lovable once managed these names and could overwrite or delete them on a provider change. A deleted key closes checkout; a Lovable key there would be sent to Paddle and refused.
- Paddle has no external_id filter on GET /prices (that was the gateway's), so the shared code lists active prices and matches import_meta.external_id. get-paddle-price/index.ts is unchanged, so its locked runtime test is unchanged.
- A subscription price is returned only if its product also has an external id, because payments-webhook skips the event with HTTP 200 without it: the buyer would pay and stay on Free. This is why the key needs product.read.
- A price is also returned only if it is billed the way its plan id says: monthly plans every 1 month, annual plans every 1 year, packs once. Otherwise the webhook skips the paid event with HTTP 200. Found by a fresh-context check run by the writer's own session on the first head (a721951c); that check is not an independent review.
- A key whose pdl_ prefix is for the other environment, or is not an API key, is refused before any request. A key with no prefix passes, because Paddle's keys from before May 6, 2025 have none and locked harnesses use synthetic ones.
- payments-webhook stores a short code for a failed Paddle call. The SDK (3.13.0) puts up to 500 characters of the response body in error.message, and that text went to last_error.
- The runbook checks the account, the webhook destination and the four prices before anything is switched, because saving the live key opens checkout to every signed-in visitor.
- The live key goes in last: function code from before this change sends whatever is saved under PADDLE_LIVE_API_KEY to Lovable's gateway.
tried_and_rejected:
- Only swapping the base URL: /prices?external_id= is not a documented Paddle filter.
- GET /prices/{configured id} from get-paddle-price: simpler, but the locked src/test/get-paddle-price-founder-retired-runtime.test.ts pins the call and path.
- New secret names: locked portal and webhook harnesses set the current ones.
- Granting Pro by configured price id when import_meta is absent: it changes who gets access, so it is the owner's decision and not in this PR.
commands: bunx vitest run src/test/paddle-direct-api.test.ts src/test/get-paddle-price-founder-retired-runtime.test.ts src/test/payments-webhook-raw-wire.test.ts src/test/edge-function-isolated-packaging.test.ts --reporter=dot ; node scripts/scorer-lock.mjs --report --strict
files_touched: supabase/functions/_shared/paddle.ts; supabase/functions/_shared/paddleDirectApi.ts (new); supabase/functions/_shared/paddleDirectTestHarness.ts (new); supabase/functions/payments-webhook/index.ts; src/test/paddle-direct-api.test.ts (new); docs/billing.md; docs/paddle-paid-launch-runbook.md; this file
files_remaining: the example env file: two comments still call the Paddle keys "gateway connection key" and one says "gateway selector". This session's commit guard refuses to stage that file, so it was left unchanged.
blockers: none for review. Local vitest, typecheck and lint were not run (dependencies not installed); CI is that evidence. Local runs used bun test.
open_questions:
- payments-webhook grants one pack or plan whatever the quantity, and Paddle's default maximum quantity is 100. This predates the change and is not enforced here; the runbook asks for a maximum of 1 on each live price.
- Do the live prices and products in Matthew's own Paddle account carry import_meta external ids? The archived 2026-10-29 catalog read says the retired Founder price did. NOT_MEASURED for the others. If they do not, checkout stays closed and payments-webhook needs a separately approved change.
- Existing subscriptions made in another Paddle account cannot be cancelled with this key, so account deletion for those users fails closed (409).
gotchas:
- Four functions need a deploy: get-paddle-price, paddle-portal-session, delete-account, payments-webhook.
- docs/architecture-contract.md still says the Paddle connector reads LOVABLE_API_KEY. It is a stamped record of an older tree, so it is left for its next re-stamp.
- scripts/verify-paddle-craft-catalog.ts also sends external_id to Paddle and reads a top-level row.external_id; neither is documented by Paddle. Not changed here.
- Monthly turning into Annual after sign-in is a separate bug and not in this PR.
links: https://developer.paddle.com/api-reference/prices/list-prices ; https://developer.paddle.com/api-reference/about/authentication ; https://developer.paddle.com/api-reference/about/permissions ; https://developer.paddle.com/api-reference/about/versioning
reviewer_seat: any eligible seat that did not write this; Matthew relays
reviewer_sha: 1613528b9019f8ad6b27e00cd2f2691c72d00e69 (Reviewer C PASS-with-P2; Seat A FAIL on this file's draft wording, no code finding). No review yet at a newer head.
session_state: no routines, no paused workflows
claimed_by: Claude thread session (task u2cd8995ed663aebc972dcc644699cbd6), 2026-12-26 17:45 UTC
owner: Claude thread session (task u2cd8995ed663aebc972dcc644699cbd6)
last_updated: 2026-12-27 12:02 CT, by Claude thread session (task mv1bb43cad286c2e2a86a5559e21a27bb4)
```
