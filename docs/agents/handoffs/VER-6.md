```text
TASK VER-6  priority: other  status: OPEN
goal: SensorPush OAuth Phase 2 isolated mock connection harness and synthetic regression tests only.
why: Assigned by UK Cheese on Cheek card t2334s11629. Prove simulated OAuth lifecycle, callback URI guards, isolation, redaction, polling truth, and receive-only behavior with zero network and zero production UI.
branch: cursor/ver-6-sensorpush-oauth-phase2-mock-tests-d13b
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3259
head_sha: read the PR head after push; follow-up holds fake refresh on refreshGate so disconnect regressions start after refresh begins
verified_local: 2026-12-18T11:29Z; RED 2 failed / 47 passed (49); GREEN 4 files, 49 passed; typecheck PASS; eslint PASS; prettier PASS; scorer-lock PASS
state: PR open; founder approved 323ba51f7a8c94d5a9ee37110c84bdf41f6e35b7; four Copilot fixes landed on 1bf7fed62dfb630afe820c4fff1e1badd89ddb94; post-await disconnect fence landed on d63e1555dbf447af95a1caaeb66db7038bbacef6; not merged
current_step: hold fake refresh on refreshGate so disconnect regressions start after refresh begins; independent review must cover the new head SHA
next_action: reviewer inspects PR #3259 at the new head; do not merge, enqueue, rebase, force-push, or deploy
post_merge_check: NOT_APPLICABLE until merge; this slice has no live/hosted verification
active_writer: Sour Tangie · Sensors Builder
decisions: (1) Harness lives only under src/test/. (2) Import existing pure helpers from sensorPushSampleRules.ts and vpdRules.ts without modifying those files. (3) All public state labeled simulated. (4) Fake provider never calls fetch. (5) Tokens keyed by provider account so concurrent refresh coalesces. (6) Wrong-session callback does not consume the initiator state nonce. (7) listSensors consumes the shared 61s per-account limiter and 429 backoff; bind validates cached discovery only and never calls the provider. (8) Denial errors are redacted before audit. (9) Disconnected connections cannot list sensors. (10) Bind and overlapping polls are rejected while a poll is in flight. (11) Truncated cursors keep nextSensorPushCursor's ceiling at the captured poll time. (12) Coalesced refresh callers share the simulated failure result. (13) listSensors checks entitlement, awaits ensureAccessToken, then meters the provider call. (14) refreshIfExpired rejects a disconnected connection before touching the shared account token. (15) The account limiter stores lastCallAtMs as null until the first call, so epoch 0 is a real timestamp. (16) After awaiting ensureAccessToken, listSensors and refreshIfExpired reject when the connection generation is no longer active. (17) The fake provider refresh is async and can wait on refreshGate so a regression can disconnect after refresh has started.
tried_and_rejected: Compacting the harness below 800 lines with packed object literals; Prettier expanded that form past the cap. Rewrote logical structure instead. The four Copilot fixes leave the harness at 805 lines.
commands: bunx vitest run src/test/sensorpush-oauth-phase2-callback-uri.test.ts src/test/sensorpush-oauth-phase2-lifecycle.test.ts src/test/sensorpush-oauth-phase2-security.test.ts src/test/sensorpush-oauth-phase2-polling.test.ts --reporter=dot; bun run typecheck; bunx eslint <touched files>; bunx prettier --check <touched files>; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched: src/test/helpers/sensorPushMockOAuthHarness.ts; src/test/sensorpush-oauth-phase2-callback-uri.test.ts; src/test/sensorpush-oauth-phase2-lifecycle.test.ts; src/test/sensorpush-oauth-phase2-security.test.ts; src/test/sensorpush-oauth-phase2-polling.test.ts; docs/agents/handoffs/VER-6.md
files_remaining: none for this slice
blockers: none for this mock slice; #3261 is already merged into the base
open_questions: none
gotchas: node scripts/scorer-lock.mjs --strict --base origin/verdant-grow-diary prints usage; the working form is --report --strict --base origin/verdant-grow-diary. Do not rebase, force-push, or rewrite history. Do not touch #3253, production UI, entitlements, supabase, or scorer-locked files. Scorer-lock unlocks were renewed for the harness and the three edited phase 2 test files before these edits. A new head invalidates the approval on 323ba51f7a8c94d5a9ee37110c84bdf41f6e35b7. listSensors is async because discovery now awaits the access-token path.
links: Cheek card t2334s11629; PR #3259; gated vite fix PR #3261
reviewer_seat: cheekhimself approved 323ba51f7a8c94d5a9ee37110c84bdf41f6e35b7; that verdict does not cover this review-fix head
reviewer_sha: 323ba51f7a8c94d5a9ee37110c84bdf41f6e35b7
session_state: no merge, no deploy, no live verification
claimed_by: Sour Tangie · Sensors Builder, 2026-12-18
owner: Sour Tangie · Sensors Builder
last_updated: 2026-12-18, by Sour Tangie
```
