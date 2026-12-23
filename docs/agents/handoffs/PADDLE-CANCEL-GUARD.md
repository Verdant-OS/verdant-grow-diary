# PADDLE-CANCEL-GUARD

```text
TASK PADDLE-CANCEL-GUARD  priority: P2  status: OPEN

goal: A late or retried Paddle subscription event can never turn a canceled subscription back to active.
why: Read-only security scan of the deploy branch at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b (2026-12-19) found that payments-webhook upserts every subscription.updated/activated/resumed row with onConflict paddle_subscription_id and no status check. Paddle retries events and does not promise order, so an active update that lands after subscription.canceled restores Pro until the old period end. The Stripe sink already guards this (updateRowUnlessCanceled). Matthew, 2026-12-19: "Build the fix" (draft PR with tests that fail first; nothing deploys or merges).
branch: claude/project-thread-82onvy
base: verdant-grow-diary @ 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin claude/project-thread-82onvy verdant-grow-diary && git switch claude/project-thread-82onvy
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3272
head_sha: 6d094adfb8018625a3eddfbdb8c0393e71f918f5
verified_green_commit: 6d094adfb8018625a3eddfbdb8c0393e71f918f5 holds the delayed conflict-loser repair and the GREEN vitest run (guard tests 12/12 and raw-wire 46/46). This handoff receipt commit follows that SHA and does not change subscriptionWrite.ts or the guard tests.
state: PR #3272 is open. Original RED/GREEN commits pinned the canceled-row guard (8 tests). Codex r4991349847 and Copilot r4991361907 then found a concurrent unseen-id insert race. Repair commit 0148aa9a07c6e0146a90601af64009be660f5fed reapplied the canceled-guarded update after every upsert, which made CI shard 11 fail because src/test/payments-webhook-raw-wire.test.ts expects one recorded write. Follow-up commit 5cd3e886adb00bcfdec4caedad2bd61d672fb4d7 read the stored row after the insert and reapplied only when that row differed. Copilot r5027275038 then showed that a delayed inserter could still reapply an older status after a newer pause had already succeeded. Commit 33841c604f37e84c0c9bdbb3ed35f1c83c2edc79 returns the inserted id from upsert select and skips the reapply when this call inserted the row. Copilot r5027351370 then showed that a delayed ignored-conflict response could still reapply active after a later pause had finished. Commit 6d094adfb8018625a3eddfbdb8c0393e71f918f5 omits updated_at on insert so created_at and updated_at start equal, and the conflict loser reapplies only while that pair is still equal and updated_at is unchanged.
current_step: Delayed conflict-loser race repaired at 6d094adfb8018625a3eddfbdb8c0393e71f918f5. Waiting for hosted CI and an independent exact-head review of the new head (edge function and billing path: Seat A or Seat C).
next_action: Reviewer seat reviews the exact head after this handoff receipt is pushed. Merge only through the Merge Steward with Matthew's per-item yes at that SHA. Nothing deploys from this PR on its own.
post_merge_check: After publish, a test-mode Paddle subscription that is canceled and then receives a replayed subscription.updated (active) keeps status canceled in public.subscriptions. NOT_MEASURED until done.
active_writer: Grok repair session assigned to the unresolved P1 on PR #3272; branch name preserved.
decisions:
- Guard lives in the write path, not the event processor, so every caller of upsertSubscription (subscription events and the lifetime pseudo-subscription row) gets it.
- Filter stays on paddle_subscription_id only, as before. No user_id or environment filter added, so non-canceled rows update exactly as they did.
- A skipped write returns ok: true, so the event is marked processed and Paddle stops retrying it.
- No schema, RLS, migration or trigger change. No change to Stripe, credits or entitlement reads.
- After upsert(..., { onConflict: "paddle_subscription_id", ignoreDuplicates: true }), select the inserted id when the client supports it. A returned id means this call inserted the row, so return ok without reapplying. An empty select means the insert was ignored. The insert omits updated_at and sets defaultToNull false so created_at and updated_at start equal. The conflict loser reads the stored row and reapplies the canceled-guarded update only while those timestamps are still equal, and the reapply also requires updated_at to be unchanged. A later pause moves updated_at, so a delayed conflict loser leaves paused in place. Any database error still returns { ok: false, error }. When the client cannot select the upsert result, the same stored-row read keeps a single successful insert as one recorded write.
tried_and_rejected:
- A database trigger that blocks canceled to active: needs a migration and a production apply; the code guard closes the hole without one.
- Leaving ignoreDuplicates as the last write: concurrent unseen-id events can both miss the first update, the first insert wins, and the later event is dropped while returning ok: true.
- Reapplying the canceled-guarded update after every insert: fixes the race, but the raw-wire harness records that extra update and payments-webhook-raw-wire.test.ts then sees 2 writes instead of 1.
- Reading the stored row and reapplying whenever it differs: a delayed inserter can resume after a newer pause has already succeeded and restore the older status.
- Reapplying after every ignored conflict: a delayed conflict loser can resume after a later pause has finished and restore active.
- A conditional PostgREST upsert filtered by status: POST upsert ignores query filters, and a canceled-guarded SQL function would need a migration.
files_touched: supabase/functions/payments-webhook/subscriptionWrite.ts; supabase/functions/payments-webhook/index.ts; src/test/payments-webhook-canceled-subscription-guard.test.ts; this handoff
files_remaining:
- none
blockers:
- Independent exact-head review of the repair head is NOT_MEASURED. Hosted CI on 33841c604f37e84c0c9bdbb3ed35f1c83c2edc79 is NOT_MEASURED until the push lands.
- Dependency & Security CI on earlier heads failed at `bun run check:deps` with advisories on axios, domutils, hono, and parse5. bun.lock on this branch matches origin/verdant-grow-diary. Lockfile changes are out of scope for this repair.
- Aikido scan BLOCKED: Aikido MCP requires sign-in / AIKIDO_API_KEY, which this environment does not have.
test_evidence:
- Command: bunx vitest run src/test/payments-webhook-canceled-subscription-guard.test.ts --reporter=verbose
- RED before the race fix, with the new concurrent tests present and subscriptionWrite.ts still at f24604e4a4f1f8ff336e6a19486435a43c4f8d01: 1 failed | 9 passed (10). Failure: concurrent active+paused unseen-id interleaving left status active, expected paused. Existing 8 tests passed. Concurrent canceled+active (canceled inserts first) already stayed canceled.
- GREEN after the first race fix at 0148aa9a07c6e0146a90601af64009be660f5fed: 10 passed (10). Both concurrent calls return { ok: true }; final status is paused for active-then-paused, and canceled for canceled-then-active.
- CI regression on 0288940595c59f5dac6d417028a7cceafe481c95: bunx vitest run src/test/payments-webhook-raw-wire.test.ts --reporter=dot → 2 failed | 44 passed (46). Failures: keeps processed duplicates idempotent... and retains write-failure retry semantics, both expected writes length 1 and received 2.
- GREEN after the follow-up at 5cd3e886adb00bcfdec4caedad2bd61d672fb4d7: bunx vitest run src/test/payments-webhook-canceled-subscription-guard.test.ts src/test/payments-webhook-raw-wire.test.ts --reporter=verbose → 56 passed (56). Guard file 10/10, including both concurrent interleavings. Raw-wire file 46/46, including the two write-count assertions.
- RED before the delayed-inserter fix, with the new regression present and subscriptionWrite.ts still at 0ca6aaf342e9862062b2cb697429b8d0f5ab7a57: bunx vitest run src/test/payments-webhook-canceled-subscription-guard.test.ts --reporter=verbose → 1 failed | 10 passed (11). Failure: the active inserter resumed after the paused write finished and left status active, expected paused. The original 8 tests and the two earlier concurrent interleavings passed.
- GREEN after the delayed-inserter fix at 33841c604f37e84c0c9bdbb3ed35f1c83c2edc79: bunx vitest run src/test/payments-webhook-canceled-subscription-guard.test.ts src/test/payments-webhook-raw-wire.test.ts --reporter=verbose → 57 passed (57). Guard file 11/11, including the delayed resume where paused finishes before the active inserter continues. Raw-wire file 46/46.
- RED before the delayed conflict-loser fix, with the new regression present and subscriptionWrite.ts still at 1f5f66c155a64b98b506323d4c9fb9ec61704c95: bunx vitest run src/test/payments-webhook-canceled-subscription-guard.test.ts --reporter=verbose → 1 failed | 11 passed (12). Failure: the ignored-conflict active response resumed after the paused write finished and left status active, expected paused. The original 8 tests and the three earlier concurrent interleavings passed.
- GREEN after the delayed conflict-loser fix at 6d094adfb8018625a3eddfbdb8c0393e71f918f5: bunx vitest run src/test/payments-webhook-canceled-subscription-guard.test.ts src/test/payments-webhook-raw-wire.test.ts --reporter=verbose → 58 passed (58). Guard file 12/12, including the delayed conflict loser that resumes after the pause finished. Raw-wire file 46/46. The same guard file was re-run on that commit: 12 passed (12).
- Scorer-lock: node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary → exit 0; no tracked scorer modified, deleted, renamed or retyped relative to origin/verdant-grow-diary. The guard test file is new on this PR versus the deploy branch. Local unlock was declared only to edit that new file; the original 8 assertions were not weakened. src/test/payments-webhook-raw-wire.test.ts was not edited.
open_questions:
- Free AI credit rule (separate P2 from the same scan) waits on Matthew's pick; not part of this task.
gotchas:
- index.ts is a Deno entry with npm: imports, so vitest cannot load it; the wiring is pinned by a source scan marked @source-scan-justified.
- The concurrent fake parks update/upsert until the test releases them, so both first updates return 0 rows before either insert, then the first status inserts and the second write runs.
- The delayed-resume regression holds the active upsert result after the insert is visible, lets the paused write finish, then releases the active call. The production client returns the inserted id from upsert select; the raw-wire harness upsert has no select, so that sequential path still uses the stored-row read.
- The delayed conflict-loser regression lets the first active insert finish, holds the second active upsert response after that insert is ignored, lets a paused write finish, then releases the held response. The fake sets created_at equal to updated_at on insert and moves updated_at on update, matching the subscriptions defaults and the BEFORE UPDATE trigger.
```
