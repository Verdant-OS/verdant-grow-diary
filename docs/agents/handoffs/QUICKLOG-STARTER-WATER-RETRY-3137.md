```text
TASK QUICKLOG-STARTER-WATER-RETRY-3137  priority: P2  status: OPEN
goal: A public-starter watering whose first Quick Log V2 save fails and whose retry succeeds consumes that starter revision once; a restored or newer revision is left intact. Pin the AppShell starter wiring.
why: Reviewer C on #3137 at b03c8649 (review 6104487450) P2-4: the clear decision read "was a watering submission already pending" at save time, so the failed first attempt made its own retry look like an older submission and the starter kept offering a watering that was already logged. P2-3: AppShell's seedWaterVolumeMl/starterDraftId props and the sheet's clear call were unpinned.
branch: claude/project-thread-3wvss7
base: verdant-grow-diary
pr: #3140 https://github.com/Verdant-OS/verdant-grow-diary/pull/3140
head_sha: recorded on the PR; confirm with git rev-parse origin/claude/project-thread-3wvss7
state: open, out of draft (Matthew took it out of draft at 2026-11-30 05:04 UTC); Seat A fix-forward pushed
current_step: the sheet fix and its tests are in #3140; the Seat A findings at 52b6f05c (P2-2, P3-1, P3-2) are fixed in one push and wait on a Seat A re-check at the new head
next_action: independent exact-head review by Seat A of the PR head; do not merge from this seat
post_merge_check: on the live SHA, a starter watering whose first save fails and retry succeeds no longer shows the starter resume card; NOT_MEASURED until a signed-in walk on the fixture grow
active_writer: Claude (thread session for task "Fix Quick Log retry after #3137")
decisions: Ownership moved from Grok to Claude for this fix on Matthew's own words "Take it over" (2026-11-30 04:28 UTC, reply to the coordinator's question naming Grok's #3136 claim). The sheet records the starter revision a watering submission was first locked against during this mount; a submission restored from storage or another tab carries none and never clears a draft. The existing pure rule shouldClearPublicStarterDraftAfterWaterSave is unchanged and still used. Scorer-locked tests are untouched; only new test files were added.
tried_and_rejected: Snapshotting "pending at open" alone: a close and reopen from a newer starter revision would then let the older locked retry clear the newer revision.
commands: bunx vitest run src/test/quick-log-v2-starter-water-retry-consumes-revision.test.tsx src/test/app-shell-public-starter-water-handoff-3137.test.tsx src/test/public-starter-draft-clear-after-water-3136.test.ts --reporter=dot
files_touched: src/components/QuickLogV2Sheet.tsx, src/lib/publicQuickLogHandoffRules.ts (comment only), src/test/quick-log-v2-starter-water-retry-consumes-revision.test.tsx, src/test/app-shell-public-starter-water-handoff-3137.test.tsx, this file
files_remaining: none in this slice
blockers: local bun install is BLOCKED in the builder's cloud session (bun.lock tarballs on a registry host the session proxy refuses, 403); CI is the test runner
open_questions: Reviewer C P3-1/P3-2 and the #3137 gate findings (P1-1, P2-1, P2-2) are not in this slice
gotchas: the four scorer-locked files named on #3136 are not edited
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3136 https://github.com/Verdant-OS/verdant-grow-diary/pull/3137
artifacts: none
reviewer_seat: Seat A (Sour Diesel), PASS-with-P2 0/2/2
reviewer_sha: 52b6f05c77b0b683732999221877597972257fb7 (superseded by the fix-forward head; re-check owed)
session_state: Claude thread session; no routines
claimed_by: Claude, 2026-11-30 04:45 UTC
owner: Claude
last_updated: 2026-11-30 06:30 UTC, by Claude
```
