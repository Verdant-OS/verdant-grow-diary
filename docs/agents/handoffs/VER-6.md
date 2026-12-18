```text
TASK VER-6  priority: other  status: OPEN
goal: SensorPush OAuth Phase 2 isolated mock connection harness and synthetic regression tests only.
why: Assigned by UK Cheese on Cheek card t2334s11629. Prove simulated OAuth lifecycle, callback URI guards, isolation, redaction, polling truth, and receive-only behavior with zero network and zero production UI.
branch: cursor/ver-6-sensorpush-oauth-phase2-mock-tests-d13b
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3259 (draft)
head_sha: read the current draft PR head; follow-up discovery-rate fix is the latest commit on this branch
state: draft PR open; follow-up metering listSensors and bind-from-cache; not reviewed, not merged; do not rebase until gated vite fix PR #3261 merges
current_step: leave DRAFT; independent review at exact head
next_action: reviewer inspects draft PR #3259; do not mark ready, merge, enqueue, rebase, force-push, or deploy
post_merge_check: NOT_APPLICABLE until merge; this slice has no live/hosted verification
active_writer: Sour Tangie · Sensors Builder
decisions: (1) Harness lives only under src/test/. (2) Import existing pure helpers from sensorPushSampleRules.ts and vpdRules.ts without modifying those files. (3) All public state labeled simulated. (4) Fake provider never calls fetch. (5) Tokens keyed by provider account so concurrent refresh coalesces. (6) Wrong-session callback does not consume the initiator state nonce. (7) listSensors consumes the shared 61s per-account limiter and 429 backoff; bind validates cached discovery only and never calls the provider.
tried_and_rejected: Compacting the harness below 800 lines with packed object literals; Prettier expanded that form past the cap. Rewrote logical structure instead. Did not rebase onto verdant-grow-diary while waiting for #3261.
commands: bunx vitest run src/test/sensorpush-oauth-phase2-callback-uri.test.ts src/test/sensorpush-oauth-phase2-lifecycle.test.ts src/test/sensorpush-oauth-phase2-security.test.ts src/test/sensorpush-oauth-phase2-polling.test.ts --reporter=dot; bun run typecheck; bunx eslint <touched files>; bunx prettier --check <touched files>; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched: src/test/helpers/sensorPushMockOAuthHarness.ts; src/test/sensorpush-oauth-phase2-callback-uri.test.ts; src/test/sensorpush-oauth-phase2-lifecycle.test.ts; src/test/sensorpush-oauth-phase2-security.test.ts; src/test/sensorpush-oauth-phase2-polling.test.ts; docs/agents/handoffs/VER-6.md
files_remaining: none for this slice
blockers: rebase onto verdant-grow-diary waits for gated vite fix PR #3261
open_questions: none
gotchas: node scripts/scorer-lock.mjs --strict --base origin/verdant-grow-diary prints usage; the working form is --report --strict --base origin/verdant-grow-diary. Keep PR DRAFT. Do not rebase, force-push, or rewrite history. Do not touch #3253, production UI, entitlements, supabase, or scorer-locked files. Scorer-lock unlocks were declared for the harness and the three edited phase 2 test files before the follow-up edits.
links: Cheek card t2334s11629; draft PR #3259; gated vite fix PR #3261
reviewer_seat: none yet
reviewer_sha: none yet
session_state: draft only; no merge, no deploy, no live verification; no rebase until #3261
claimed_by: Sour Tangie · Sensors Builder, 2026-12-18
owner: Sour Tangie · Sensors Builder
last_updated: 2026-12-18, by Sour Tangie
```
