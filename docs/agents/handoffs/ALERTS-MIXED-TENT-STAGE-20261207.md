# ALERTS-MIXED-TENT-STAGE-20261207

```text
TASK ALERTS-MIXED-TENT-STAGE-20261207  priority: P2  status: OPEN
goal: a reading that names no single tent, in a grow whose tents sit at different stages, is not judged by the grow row's leftover stage.
why: Vegetation Alpha (live EcoWitt, Veg tent) was reported flagging 55% RH against the seedling range (65-75%). resolveAlertContextStage let mixed-stage tents abstain and the grow row govern; a grow row still on its "seedling" creation default (cf. #3126) then judged Veg readings by seedling bands. Reproduced in code; the live rows were not read (prod read refused in this session).
fix: src/lib/alertStageResolution.ts rule 9: recognized tent stages that disagree resolve to null (no stage, nothing graded). Harvest-capped tents are left out of the disagreement check, so the existing harvest cap holds.
branch: claude/project-thread-ic6zvo (name set by the session harness)
base: verdant-grow-diary at fa4d642
pr: draft; the PR body carries the head SHA
state: pushed draft
next_action: dispatch ci.yml on the branch (draft PRs skip the shards), then request one independent exact-head review (Seat A).
post_merge_check: once live /version.json reports the merged SHA, on the disposable fixture account: a grow with two tents at different stages (e.g. Veg and Seedling), grow row Seedling, log a tent-less or cross-tent reading of RH 55%; /alerts shows "No active stage target set" and saves no "Humidity below stage range" alert. A reading tied to the Veg tent still grades against Veg. NOT_MEASURED until then.
decisions: (1) Fix in the resolver, not in the scope helper, so the Alerts page and the scoped Dashboard keep one rule. (2) Null rather than "most advanced tent": a reading that spans tents has no honest single band. (3) Existing open alert rows are not closed or rewritten.
tried_and_rejected: letting the most advanced tent win in grow-wide scope (would judge a Seedling tent's reading by Flower bands).
tests: src/test/alert-stage-resolution.test.ts (mixed-tent pin renegotiated to null, harvest-cap cases added); src/test/alert-snapshot-stage-scope.test.ts (new "Vegetation Alpha" describe, 3 tests).
red_green: RED on base: 2 fail. GREEN: 10 stage files incl. v0-operating-loop-contract 133 pass. Runner was bun test 1.4.4 (vitest, react, tsc not installable here: bun frozen install 403s on the Lovable registry). 554 related .test.ts files: 98 runner-incompatibility fails identical before and after, 0 new. .tsx tests, typecheck, lint: NOT_MEASURED here; CI runs them.
commands: bun test src/test/alert-stage-resolution.test.ts src/test/alert-snapshot-stage-scope.test.ts
files_touched: src/lib/alertStageResolution.ts; the two tests above; this file
files_remaining: none planned
not_in_scope: grow page stage control (#3126); closing existing false alert rows; schema, RLS, auth, edge, migrations.
blockers: none in code
reviewer_seat: one eligible independent reviewer at the exact head (not this session)
reviewer_sha: none yet
session_state: Claude thread session for task "Trace Vegetation Alpha's wrong humidity range"; no routines, no paused workflows
claimed_by: Claude (thread session), 2026-12-07 20:20 UTC
owner: Claude (thread session)
last_updated: 2026-12-07 20:20 UTC, by Claude (holder)
```
