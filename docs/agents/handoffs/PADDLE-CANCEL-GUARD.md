# PADDLE-CANCEL-GUARD

```text
TASK PADDLE-CANCEL-GUARD  priority: P2  status: OPEN

goal: A late or retried Paddle subscription event can never turn a canceled subscription back to active.
why: Read-only security scan of the deploy branch at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b (2026-12-19) found that payments-webhook upserts every subscription.updated/activated/resumed row with onConflict paddle_subscription_id and no status check. Paddle retries events and does not promise order, so an active update that lands after subscription.canceled restores Pro until the old period end. The Stripe sink already guards this (updateRowUnlessCanceled). Matthew, 2026-12-19: "Build the fix" (draft PR with tests that fail first; nothing deploys or merges).
branch: claude/project-thread-82onvy
base: verdant-grow-diary @ 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin claude/project-thread-82onvy verdant-grow-diary && git switch claude/project-thread-82onvy
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3272
head_sha: 0148aa9a07c6e0146a90601af64009be660f5fed
verified_green_commit: 0148aa9a07c6e0146a90601af64009be660f5fed holds the concurrent-insert race fix and the 10/10 GREEN vitest run. This handoff receipt commit follows that SHA and does not change subscriptionWrite.ts or the guard tests.
state: Draft PR. Original RED/GREEN commits pinned the canceled-row guard (8 tests). Codex r4991349847 and Copilot r4991361907 then found a concurrent unseen-id insert race. Repair commit 0148aa9a07c6e0146a90601af64009be660f5fed reapplies the canceled-guarded update after upsert ignoreDuplicates.
current_step: Concurrent-insert P1 repaired at 0148aa9a07c6e0146a90601af64009be660f5fed. Waiting for an independent exact-head review of the new head (edge function and billing path: Seat A or Seat C).
next_action: Reviewer seat reviews the exact head after this handoff receipt is pushed. Merge only through the Merge Steward with Matthew's per-item yes at that SHA. Nothing deploys from this PR on its own.
post_merge_check: After publish, a test-mode Paddle subscription that is canceled and then receives a replayed subscription.updated (active) keeps status canceled in public.subscriptions. NOT_MEASURED until done.
active_writer: Grok repair session assigned to the unresolved P1 on PR #3272; branch name preserved.
decisions:
- Guard lives in the write path, not the event processor, so every caller of upsertSubscription (subscription events and the lifetime pseudo-subscription row) gets it.
- Filter stays on paddle_subscription_id only, as before. No user_id or environment filter added, so non-canceled rows update exactly as they did.
- A skipped write returns ok: true, so the event is marked processed and Paddle stops retrying it.
- No schema, RLS, migration or trigger change. No change to Stripe, credits or entitlement reads.
- After upsert(..., { onConflict: "paddle_subscription_id", ignoreDuplicates: true }), reapply the same canceled-guarded update. Only a canceled row suppresses the incoming change. Any database error still returns { ok: false, error }.
tried_and_rejected:
- A database trigger that blocks canceled to active: needs a migration and a production apply; the code guard closes the hole without one.
- Leaving ignoreDuplicates as the last write: concurrent unseen-id events can both miss the first update, the first insert wins, and the later event is dropped while returning ok: true.
files_touched: supabase/functions/payments-webhook/subscriptionWrite.ts; supabase/functions/payments-webhook/index.ts; src/test/payments-webhook-canceled-subscription-guard.test.ts; this handoff
files_remaining:
- none
blockers:
- Independent exact-head review of the repair head is NOT_MEASURED. Hosted CI on the new head is NOT_MEASURED until the push lands.
- Aikido scan BLOCKED: Aikido MCP requires sign-in / AIKIDO_API_KEY, which this environment does not have.
test_evidence:
- Command: bunx vitest run src/test/payments-webhook-canceled-subscription-guard.test.ts --reporter=verbose
- RED before the race fix, with the new concurrent tests present and subscriptionWrite.ts still at f24604e4a4f1f8ff336e6a19486435a43c4f8d01: 1 failed | 9 passed (10). Failure: concurrent active+paused unseen-id interleaving left status active, expected paused. Existing 8 tests passed. Concurrent canceled+active (canceled inserts first) already stayed canceled.
- GREEN after the fix at 0148aa9a07c6e0146a90601af64009be660f5fed: 10 passed (10). Both concurrent calls return { ok: true }; final status is paused for active-then-paused, and canceled for canceled-then-active.
- Scorer-lock: node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary → exit 0; no tracked scorer modified, deleted, renamed or retyped relative to origin/verdant-grow-diary. The guard test file is new on this PR versus the deploy branch. Local unlock was declared only to add the concurrent regressions; the original 8 assertions were not weakened.
open_questions:
- Free AI credit rule (separate P2 from the same scan) waits on Matthew's pick; not part of this task.
gotchas:
- index.ts is a Deno entry with npm: imports, so vitest cannot load it; the wiring is pinned by a source scan marked @source-scan-justified.
- The concurrent fake parks update/upsert until the test releases them, so both first updates return 0 rows before either insert, then the first status inserts and the second write runs.
```
