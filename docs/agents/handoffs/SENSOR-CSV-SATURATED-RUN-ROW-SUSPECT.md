```text
TASK SENSOR-CSV-SATURATED-RUN-ROW-SUSPECT  priority: other  status: OPEN
goal: Mark CSV preview rows inside a consecutive 0 or 100 humidity or soil-moisture run as quality suspect.
why: On base ff464222, saturated_reading_run already flags a 130-row rail at 0 and at 100, but CsvPreviewReviewGate skipped that flag for every row, so the rail stayed quality=ok.
branch: cursor/saturated-run-row-suspect-c39b
base: verdant-grow-diary
checkout: git fetch origin cursor/saturated-run-row-suspect-c39b verdant-grow-diary && git switch cursor/saturated-run-row-suspect-c39b
pr: draft against verdant-grow-diary, Fixes #3194
head_sha: dd4ea2dbba01583ece03e58ce302c798da9d96db
state: pushed draft
current_step: regression test green locally
next_action: push, open the draft PR, and read required CI
post_merge_check: after merge, the saturated-run preview tests stay green on verdant-grow-diary. Live import is NOT_MEASURED; this change does not write production.
active_writer: Grok session on cursor/saturated-run-row-suspect-c39b
decisions: Soft-flag only the file row indexes SaturatedReadingRunRules.findRuns returns. Minimum length stays 12. Whole-column humidity_stuck and vwc_stuck stay error and still hard-block a file that is entirely 0 or 100. The import modal warning path is unchanged.
tried_and_rejected: Applying the column flag to every row would mark the normal readings suspect. That is the bug #3059 avoided, and it is not this fix.
commands: bunx vitest run src/test/saturated-reading-run-row-suspect.test.tsx src/test/saturated-reading-run-review-gate.test.tsx src/test/saturated-reading-run-rules.test.ts src/test/saturated-reading-run-boundaries.test.ts src/test/csv-sensor-preview-rules.test.ts src/test/environment-csv-saturated-run-warning.test.tsx --reporter=dot
files_touched: src/lib/saturatedReadingRunRules.ts src/lib/csvSensorPreviewRules.ts src/components/CsvPreviewReviewGate.tsx src/test/saturated-reading-run-row-suspect.test.tsx src/test/saturated-reading-run-review-gate.test.tsx
files_remaining: none
blockers: none
open_questions: none
gotchas: The review-gate sample shows only the first 10 accepted writes. The new test also counts all 130 humidity writes through buildPlanFromPreview. Scorer unlock for the review-gate test is local and git-ignored.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3194
artifacts: local vitest, 6 files, 59 passed
reviewer_seat: none
reviewer_sha: none
session_state: Cursor cloud agent
claimed_by: Grok, 2026-12-04
owner: Grok
last_updated: 2026-12-04 15:10 CT, by Grok
```
