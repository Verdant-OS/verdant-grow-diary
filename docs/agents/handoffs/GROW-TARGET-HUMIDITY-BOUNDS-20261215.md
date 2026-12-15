# GROW-TARGET-HUMIDITY-BOUNDS-20261215

```text
TASK GROW-TARGET-HUMIDITY-BOUNDS-20261215  priority: P2  status: OPEN
goal: A grow's humidity targets cannot be saved outside 0 to 100 percent from the grow targets editor.
why: The 2026-12-14 morning QA run on prod build 7d5c55f5 (a QA-SYNTH grow) saved humidity targets -5 to 99999999999999999999 with no warning. The editor only checked min <= max (src/components/GrowTargetsEditor.tsx, the `invalid` memo at 87a09c5d). Impossible targets feed Target Comparison and alerts.
branch: claude/grow-target-humidity-bounds
base: verdant-grow-diary at 87a09c5de072624c485f700fbf992cafc0edc415 (#3145)
checkout: git fetch origin claude/grow-target-humidity-bounds && git switch claude/grow-target-humidity-bounds
pr: draft PR from claude/grow-target-humidity-bounds into verdant-grow-diary (URL in the PR list; opened by Cheek or a session with GitHub API access, see blockers)
head_sha: the commit that last edits this file (git log -1 --format=%H -- this file); read the remote branch head before relying on it
state: pushed; draft PR pending
current_step: implementation and local tests done
next_action: confirm the draft PR exists, then read CI at its head; on all required checks green, request one eligible independent review at that exact head. Keep draft.
post_merge_check: after live /version.json reports the merge SHA, open the grow targets dialog on the QA-SYNTH grow, enter humidity -5 and 101, and confirm Save stays disabled with "Humidity min/max must be between 0 and 100%"; enter 45 to 65 and confirm it saves. NOT_MEASURED until then.
active_writer: Claude thread session for task u6681f39600d35f6e4c3370647c7db806
decisions: (1) Bounds are 0..100 inclusive from RH_PCT_RANGE in src/constants/sensorTruthRanges.ts, the same physical bound sensor entry uses. (2) The rule lives in src/lib/growTargetRangeRules.ts (pure, typed, null-safe); the editor only renders its result. (3) The existing min <= max check moved into the same function with the same message and field order, so other fields behave as before. (4) Only humidity gets an entry bound: the task named humidity. Soil water (also %), VPD, EC, PPFD and temperature have no entry bound yet; that is the owner's call. (5) Stored rows are not rewritten. An old row with impossible humidity loads as stored, shows the message, and blocks the next save until the grower fixes it. (6) Blank and one-sided bounds stay allowed.
tried_and_rejected: a database CHECK constraint would also stop other writers, but needs a new migration, which is out of scope without Matthew's word. Clamping or clearing bad stored values on load was rejected: it would rewrite grower data silently.
behavior_change: Saving humidity min or max below 0 or above 100 is blocked in the grow targets dialog with "Humidity min must be between 0 and 100%" (or max). Nothing else changes.
not_in_scope: server-side or database enforcement; how Target Comparison and alerts treat an impossible stored humidity target; bounds for other fields; issue #2016's wider intent (its page could not be read in this session).
scorer_lock: no existing test or assertion changed.
tests: new src/test/grow-target-range-rules.test.ts (19 cases: reported values, edges 0 and 100, just outside, one-sided, blank, null-safe, min > max, order of checks, other fields unchanged, stored rows read unchanged); new src/test/grow-targets-humidity-bounds-behavior.test.tsx (4 cases: dialog blocks a stored -5..1e20 row, blocks typed 1e20, saves 45..65, allows 0..100). RED: on the unfixed editor the two blocking behavior cases fail (2 fail, 2 pass). GREEN: `npx vitest run src/test/grow-target-range-rules.test.ts src/test/grow-targets-humidity-bounds-behavior.test.tsx src/test/grow-targets-editor.test.ts` 66 pass, 0 fail.
environment: `bun install --frozen-lockfile` is BLOCKED here (bun.lock tarballs on a private registry return 403). Tests ran in a disposable copy outside the repo with dependencies from the public npm registry (vitest 4.1.12, prettier 3.10.3); that copy is supplemental evidence, not CI. Repo lockfile untouched.
not_measured: full unit suite, bun run lint, bun run build, e2e. Scoped eslint on the four files: 0 errors, 6 existing react-refresh warnings in GrowTargetsEditor.tsx. Full tsc in the disposable copy: 2 errors, both a missing private package (@lovable.dev/vite-tanstack-config) in vite.config.ts and a test that imports it; none in changed files.
commands: npx vitest run src/test/grow-target-range-rules.test.ts src/test/grow-targets-humidity-bounds-behavior.test.tsx src/test/grow-targets-editor.test.ts; bun run typecheck; bun run lint
files_touched: src/lib/growTargetRangeRules.ts; src/components/GrowTargetsEditor.tsx; src/test/grow-target-range-rules.test.ts; src/test/grow-targets-humidity-bounds-behavior.test.tsx; this file
files_remaining: none for this slice
blockers: this session's GitHub token is invalid for the API, so it cannot open the PR or read CI; git push works. A session with API access, or Cheek, opens the draft PR.
open_questions: should soil water get the same 0..100 bound? should Target Comparison and alerts ignore an impossible stored humidity target? should a database constraint back this up (migration, Matthew's call)?
collision_audit: no open handoff names grow target validation. Codex PR #2090 (branch codex/2016-grow-target-validation, head 939856ea6ba8f9261e101fefa074cdb556fedfb0) was closed by cheekhimself on 2026-11-02 with "Closing; intent preserved in #2016"; it is not reused and its branch is untouched. None of the 15 open PRs with a merge ref (2181 2347 3198 3224 3234 3238 3239 3240 3241 3242 3243 3244 3245 3246 3247) touches grow target files. Open PRs without a merge ref (conflicting) were not checked.
links: task u6681f39600d35f6e4c3370647c7db806
reviewer_seat: none requested; needs an eligible independent reviewer at the exact head (not this session)
reviewer_sha: NOT_MEASURED
session_state: no routines, no subscriptions. Pending human decisions: open the draft PR; merge yes at the exact head later.
claimed_by: Claude thread session for task u6681f39600d35f6e4c3370647c7db806, 2026-12-15 01:45 UTC
owner: Claude thread session for task u6681f39600d35f6e4c3370647c7db806
last_updated: 2026-12-15, by Claude thread session
```
