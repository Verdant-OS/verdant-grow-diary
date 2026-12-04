```text
TASK SENSOR-CSV-SATURATED-RUN-ROW-SUSPECT  priority: other  status: OPEN
goal: Mark CSV preview rows inside a consecutive 0 or 100 humidity or soil-moisture run as quality suspect.
why: On base ff464222, saturated_reading_run already flags a 130-row rail at 0 and at 100, but CsvPreviewReviewGate skipped that flag for every row, so the rail stayed quality=ok.
branch: cursor/saturated-run-row-suspect-c39b
base: verdant-grow-diary
checkout: git fetch origin cursor/saturated-run-row-suspect-c39b verdant-grow-diary && git switch cursor/saturated-run-row-suspect-c39b && git merge --ff-only origin/cursor/saturated-run-row-suspect-c39b
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3198 ready for review, Fixes #3194
head_sha: the review-fix commit on origin/cursor/saturated-run-row-suspect-c39b that contains this file. It supersedes 11c7eeb87cfd1e2bb99e5ee0bd81af5fabb66951 and dd4ea2dbba01583ece03e58ce302c798da9d96db. Read it with git rev-parse origin/cursor/saturated-run-row-suspect-c39b. The pull request body names that same SHA.
state: ready for review
current_step: review-fix commit pushed; required CI is the post-push evidence
next_action: Cheek posts his own file-scoped [UNLOCK] for src/test/saturated-reading-run-review-gate.test.tsx at the pushed SHA, then an independent reviewer reviews that exact head
post_merge_check: after merge, the saturated-run preview tests stay green on verdant-grow-diary. Live import is NOT_MEASURED; this change does not write production.
active_writer: Grok session on cursor/saturated-run-row-suspect-c39b
decisions: Soft-flag only the file row indexes SaturatedReadingRunRules.findRuns returns. Minimum length stays 12. Whole-column humidity_stuck and vwc_stuck stay error and still hard-block a file that is entirely 0 or 100. The import modal warning path is unchanged. A real 100% RH dome of 12 or more readings (12 minutes at a 1-minute cadence, one hour at the 5-minute GGS cadence) saves as quality=suspect with confidence 0.6. The rows stay accepted. Changing that threshold is a product call for Cheek, not this fix. The review-gate sample asserts the humidity=55 line is quality=ok and does not contain quality=suspect, and the humidity=100 line in the same sample is quality=suspect.
tried_and_rejected: Applying the column flag to every row would mark the normal readings suspect. That is the bug #3059 avoided, and it is not this fix. Asserting quality=ok on the whole sample still passes when every humidity row is suspect, because the temperature lines stay quality=ok.
commands: bunx vitest run src/test/saturated-reading-run-row-suspect.test.tsx src/test/saturated-reading-run-review-gate.test.tsx src/test/saturated-reading-run-plan-boundaries.test.ts src/test/saturated-reading-run-rules.test.ts src/test/saturated-reading-run-boundaries.test.ts src/test/csv-sensor-preview-rules.test.ts src/test/environment-csv-saturated-run-warning.test.tsx --reporter=dot
files_touched: src/lib/saturatedReadingRunRules.ts src/lib/csvSensorPreviewRules.ts src/components/CsvPreviewReviewGate.tsx src/test/saturated-reading-run-row-suspect.test.tsx src/test/saturated-reading-run-review-gate.test.tsx src/test/saturated-reading-run-plan-boundaries.test.ts docs/agents/handoffs/SENSOR-CSV-SATURATED-RUN-ROW-SUSPECT.md
files_remaining: none
blockers: The locked-test edit in src/test/saturated-reading-run-review-gate.test.tsx is pending Cheek's own file-scoped [UNLOCK] at the pushed SHA. The local scorer unlock is git-ignored and does not ship.
open_questions: Whether a real humidity dome of 12 readings at 100% RH should stay suspect is Cheek's product call. This change does not move minimumRunLength.
gotchas: The review-gate sample shows only the first 10 accepted writes, which include humidity=55, humidity=100, and temperature=70. Twelve readings is 12 minutes at a 1-minute cadence. VPD rows in the same file stay quality=ok; only the humidity or soil-moisture rows inside the run are suspect. Scorer unlock for the review-gate test is local and git-ignored.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3198 https://github.com/Verdant-OS/verdant-grow-diary/issues/3194
artifacts: local vitest, 7 files, 64 passed. RED before restoring the soft flag: 4 failed, 2 passed.
reviewer_seat: unassigned; exact-head review has not started
reviewer_sha: none
session_state: Cursor cloud agent. Ready for review. Not a draft.
claimed_by: Grok, 2026-12-04
owner: Grok
last_updated: 2026-12-04 16:56 CT, by Grok
```
