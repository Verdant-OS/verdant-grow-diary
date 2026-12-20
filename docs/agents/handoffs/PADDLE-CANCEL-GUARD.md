# PADDLE-CANCEL-GUARD

```text
TASK PADDLE-CANCEL-GUARD  priority: P2  status: OPEN

goal: A late or retried Paddle subscription event can never turn a canceled subscription back to active.
why: Read-only security scan of the deploy branch at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b (2026-12-19) found that payments-webhook upserts every subscription.updated/activated/resumed row with onConflict paddle_subscription_id and no status check. Paddle retries events and does not promise order, so an active update that lands after subscription.canceled restores Pro until the old period end. The Stripe sink already guards this (updateRowUnlessCanceled). Matthew, 2026-12-19: "Build the fix" (draft PR with tests that fail first; nothing deploys or merges).
branch: claude/project-thread-82onvy
base: verdant-grow-diary @ 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin claude/project-thread-82onvy verdant-grow-diary && git switch claude/project-thread-82onvy
pr: see the draft PR from claude/project-thread-82onvy (number recorded on the PR)
head_sha: see the PR (live head; not pinned here)
state: Draft PR. RED commit moves the write into subscriptionWrite.ts unchanged and adds 8 tests (2 fail). GREEN commit adds the guard (8 pass).
current_step: Waiting for an independent exact-head review (edge function and billing path: Seat A or Seat C).
next_action: Reviewer seat reviews the exact head. Merge only through the Merge Steward with Matthew's per-item yes at that SHA. Nothing deploys from this PR on its own.
post_merge_check: After publish, a test-mode Paddle subscription that is canceled and then receives a replayed subscription.updated (active) keeps status canceled in public.subscriptions. NOT_MEASURED until done.
active_writer: Claude (Taproot thread)
decisions:
- Guard lives in the write path, not the event processor, so every caller of upsertSubscription (subscription events and the lifetime pseudo-subscription row) gets it.
- Filter stays on paddle_subscription_id only, as before. No user_id or environment filter added, so non-canceled rows update exactly as they did.
- A skipped write returns ok: true, so the event is marked processed and Paddle stops retrying it.
- No schema, RLS, migration or trigger change. No change to Stripe, credits or entitlement reads.
tried_and_rejected:
- A database trigger that blocks canceled to active: needs a migration and a production apply; the code guard closes the hole without one.
files_touched: supabase/functions/payments-webhook/subscriptionWrite.ts (new); supabase/functions/payments-webhook/index.ts; src/test/payments-webhook-canceled-subscription-guard.test.ts (new); this handoff (new)
files_remaining:
- none
blockers:
- Local vitest BLOCKED: bun install --frozen-lockfile fails (proxy 403 on the Lovable registry tarballs) and node_modules lacks pathe. The test file was run with bun test as a stand-in: RED 6 pass / 2 fail, GREEN 8 pass / 0 fail. Local typecheck BLOCKED (typescript not installed). CI is the real run.
open_questions:
- Free AI credit rule (separate P2 from the same scan) waits on Matthew's pick; not part of this task.
gotchas:
- index.ts is a Deno entry with npm: imports, so vitest cannot load it; the wiring is pinned by a source scan marked @source-scan-justified.
```
