# BLUEPRINT-CHECK-FAILED-RETRY-20261204

```text
TASK BLUEPRINT-CHECK-FAILED-RETRY-20261204  priority: P2  status: OPEN
goal: On the plant page, a grower the client sees as Craft or Founder no longer gets the "Pro Blueprint, upgrade / see plans" card when the server plan check (getBlueprintAccess, #3094) errors or answers lookup_failed. They get "We couldn't confirm your plan" with Retry. A real no_blueprint_plan verdict still shows the upgrade card. Blueprint readings stay locked unless the server says allowed.
why: Dec 4 read-only QA passes (phone and desktop) on Matthew's Founder Lifetime account showed the upgrade card on Gelonade #1 while Settings shows Founder Lifetime with Blueprint included. Trace: useBlueprintServerAccess folded any server error into "locked", and PlantBlueprintOverlaySection rendered the paywall for any locked state. getBlueprintAccess is the only server function using requireSupabaseAuth and its #3094 post-merge check was never measured. Matthew said "Build it" (2026-12-04 10:12:57 UTC, timeline, to the coordinator's summary of this fix).
branch: claude/project-thread-ae7px5
base: verdant-grow-diary at 440e075d160b15c684d573d3d372632ac03cce39 (#3168)
checkout: git fetch origin claude/project-thread-ae7px5 && git switch claude/project-thread-ae7px5
pr: read from the branch (draft)
head_sha: read from the PR
state: commit 1 483b55b4 was tests + copy only. Red proof in CI at 483b55b4: tsgo and test:legal-seo failed with TS2339 'failed'/'retry' do not exist on BlueprintServerAccess, only in use-blueprint-server-access-failed.test.tsx (CI run 47314260788). The 32 test shards were skipped after that, so the section test file's runtime red is NOT_MEASURED. Commit 2 adds the fix.
current_step: fix pushed; waiting on CI at the new head
next_action: (1) CI red on commit 1 in the shards holding the two new test files; (2) push the fix; 35/35 required checks green at the head; (3) Seat A exact-head review (exclude this session, the author); (4) Matthew's per-item yes naming the PR and full SHA (billing-adjacent scope); UK Cheese merges.
post_merge_check: after live /version.json reports the merge SHA, open a plant page signed in as a Founder or Craft account. If the server check still fails, the card reads "We couldn't confirm your plan" with Retry, not the upgrade card. Also still owed and separate: which failure it is (see open_questions).
active_writer: Claude thread session for the "Find why Founder Lifetime sees the Pro Blueprint upsell" task
decisions: (1) The hook keeps its {allowed, pending} shape and adds failed/retry only on a failed check, because locked tests assert toEqual({allowed, pending}) and locked section tests mock the hook module with only useBlueprintServerAccess. (2) lookup_failed from the server counts as failed, not as no plan. (3) A failed check fires no paywall impression (the existing impression rule already keys on the client gate). (4) Copy lives in src/constants/blueprintAccessCopy.ts.
tried_and_rejected: a second export from the hook module (locked section tests mock the module with one export, so the section would crash under them).
not_in_scope: the cause of the server failure itself (host env, payments environment, or Matthew's Founder row shape), billing, Paddle/Stripe, entitlements resolver, schema, RLS, edge functions, Settings copy.
commands: bunx vitest run src/test/use-blueprint-server-access-failed.test.tsx src/test/plant-blueprint-overlay-check-failed.test.tsx src/test/use-blueprint-server-access.test.tsx src/test/use-blueprint-server-access-disable.test.tsx src/test/plant-blueprint-overlay-section.test.tsx src/test/plant-blueprint-overlay-server-pending.test.tsx src/test/blueprint-evidence-truth.test.tsx src/test/funnel-events-wiring.test.ts src/test/plant-blueprint-anchor.test.tsx --reporter=dot ; bun run typecheck ; node scripts/scorer-lock.mjs --report --strict
tests: new src/test/use-blueprint-server-access-failed.test.tsx (5) and src/test/plant-blueprint-overlay-check-failed.test.tsx (5). Local vitest and typecheck BLOCKED: the frozen install 403s on the Lovable registry mirror (europe-west4-npm.pkg.dev), no npm fallback per AGENTS.md section 16. prettier 3.7.3 --check PASS on the changed files. CI is the evidence.
files_touched: src/hooks/useBlueprintServerAccess.ts; src/components/PlantBlueprintOverlaySection.tsx; src/constants/blueprintAccessCopy.ts (new); the two new test files; this file
files_remaining: none for this slice
blockers: local checks BLOCKED as above.
open_questions: which server failure hits Matthew's account. Read-only discriminator: on Daily Check, the line "Blueprint scores this plant's readings against N ... targets" (TentAlertsBlueprintHint, client gate only). Hidden means the client sees Founder and the server check fails (all Craft and Founder users hit). Shown means his Founder row is not active with a null period end (only that row shape hit; fixing it is a production data change, Matthew's).
gotchas: src/test files that exist on the base are locked scorers; add new files only.
links: trace notes in the project folder .task-notes for this thread
artifacts: none
reviewer_seat: Seat A, routed by Matthew
reviewer_sha: none yet
session_state: no routines, no paused workflows. Pending human decisions: Matthew's merge yes; the Daily Check look.
claimed_by: Claude thread session for the "Find why Founder Lifetime sees the Pro Blueprint upsell" task, 2026-12-04 10:25 UTC
owner: Claude thread session for the "Find why Founder Lifetime sees the Pro Blueprint upsell" task
last_updated: 2026-12-04 10:20 UTC, by the Claude thread session for that task
```
