```text
TASK SENSOR-CSV-SATURATED-RUN-ROW-SUSPECT  priority: other  status: OPEN
goal: Mark CSV preview rows inside a consecutive 0 or 100 humidity or soil-moisture run as quality suspect.
why: On base ff464222, saturated_reading_run already flags a 130-row rail at 0 and at 100, but CsvPreviewReviewGate skipped that flag for every row, so the rail stayed quality=ok.
branch: cursor/saturated-run-row-suspect-c39b
base: verdant-grow-diary
checkout: git fetch origin cursor/saturated-run-row-suspect-c39b verdant-grow-diary && git switch cursor/saturated-run-row-suspect-c39b && git merge --ff-only origin/cursor/saturated-run-row-suspect-c39b
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3198 ready for review, Fixes #3194
head_sha: the commit that adds this 2026-12-30 handoff update, on top of merge fb0a4e1c5b734217cfc8d61a9e1b28a7e0dd5e62. Previous remote head was e2e5f5172e5ee7d069073d2b2028a82464ee49d5. Re-verify the pushed SHA with git rev-parse before resuming. Current-head CI after this push is NOT_MEASURED in this handoff until the checks finish.
state: ready for review
current_step: 2026-12-30 merged origin/verdant-grow-diary at 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c with a normal merge commit. No conflicts. Base still skips saturated_reading_run for every preview row, so the PR is not superseded. Local typecheck, lint, the three saturated-reading-run tests, and CSV-related gate shards 7, 10, 11, 13, 24, 25 and 26 passed.
next_action: wait for required CI on the pushed head, then an independent reviewer reviews that exact head. Do not queue, merge, approve, or deploy from this seat.
post_merge_check: after merge, the saturated-run preview tests stay green on verdant-grow-diary. Live import is NOT_MEASURED; this change does not write production.
active_writer: Grok session on cursor/saturated-run-row-suspect-c39b
decisions: Soft-flag only the file row indexes SaturatedReadingRunRules.findRuns returns. Minimum length stays 12. Whole-column humidity_stuck and vwc_stuck stay error and still hard-block a file that is entirely 0 or 100. The import modal warning path is unchanged. A real 100% RH dome of 12 or more readings (12 minutes at a 1-minute cadence, one hour at the 5-minute GGS cadence) saves as quality=suspect with confidence 0.6. The rows stay accepted. Changing that threshold is a product call for Cheek, not this fix. The review-gate sample asserts the humidity=55 line is quality=ok and does not contain quality=suspect, and the humidity=100 line in the same sample is quality=suspect. Matthew approved pushing even if Secret scan is red from base files this PR does not own: supabase/migrations/20261205040000_sour_diesel_verified_profile_parity.sql from cb175d027f6ada9589da0c006509b394b3bcdf0a, and src/test/ecowitt-http-receiver-guard.test.ts from 8f3bc0ad97121bcf49d5c66cf0844436e5a3b751. Those files stay unchanged. No inline scanner allow comments were added.
tried_and_rejected: Applying the column flag to every row would mark the normal readings suspect. That is the bug #3059 avoided, and it is not this fix. Asserting quality=ok on the whole sample still passes when every humidity row is suspect, because the temperature lines stay quality=ok. Editing the unowned migration or the EcoWitt receiver-guard test to silence Secret scan was rejected.
commands: bun run typecheck; bun run lint; bunx vitest run src/test/saturated-reading-run-plan-boundaries.test.ts src/test/saturated-reading-run-review-gate.test.tsx src/test/saturated-reading-run-row-suspect.test.tsx --reporter=dot; CI-equivalent gate shards 7, 10, 11, 13, 24, 25, 26 as eight sequential vitest --shard=N/256 processes.
files_touched: src/lib/saturatedReadingRunRules.ts src/lib/csvSensorPreviewRules.ts src/components/CsvPreviewReviewGate.tsx src/test/saturated-reading-run-row-suspect.test.tsx src/test/saturated-reading-run-review-gate.test.tsx src/test/saturated-reading-run-plan-boundaries.test.ts docs/agents/handoffs/SENSOR-CSV-SATURATED-RUN-ROW-SUSPECT.md
files_remaining: none
blockers: none for this push. A red Secret scan caused only by the two base files named above is accepted for this push. Required checks are separate from Secret scan.
open_questions: Whether a real humidity dome of 12 readings at 100% RH should stay suspect is Cheek's product call. This change does not move minimumRunLength.
gotchas: The review-gate sample shows only the first 10 accepted writes, which include humidity=55, humidity=100, and temperature=70. Twelve readings is 12 minutes at a 1-minute cadence. VPD rows in the same file stay quality=ok; only the humidity or soil-moisture rows inside the run are suspect. Scorer unlock for the review-gate test is local and git-ignored. Secret scan on a push scans the commits brought in by that push, including base commits from a merge.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3198 https://github.com/Verdant-OS/verdant-grow-diary/issues/3194
artifacts: local typecheck PASS; lint PASS with 0 errors and 2486 warnings; PR tests 3 files, 10 passed; CSV-related gate shards 7/10/11/13/24/25/26 PASS. Shard 56 first failed because PostgreSQL server tools were missing locally; after installing postgresql, shard 56 passed and the shard run completed.
reviewer_seat: unassigned; exact-head review has not started
reviewer_sha: none
session_state: Cursor cloud agent. Ready for review. Not a draft. Merge of verdant-grow-diary completed locally on 2026-12-30.
claimed_by: Grok, 2026-12-30
owner: Grok
last_updated: 2026-12-30, by Grok
```
