TASK CSV-HUMIDITY-PERCENT-SOIL-EC-US priority: other status: OPEN
goal: Humidity (%) value 1 stays 1% RH; soil EC µS/cm converts to mS/cm and rejected EC is skipped.
why: Parser treated every 0–1 humidity cell as a fraction and stored µS/cm as mS/cm, dropping 1500 without a skip. Issue #3142.
branch: cursor/csv-humidity-percent-ec-us-f8c0
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3143
head_sha: tip of origin/cursor/csv-humidity-percent-ec-us-f8c0 after the unreadable-EC double-count repair. 4d9d679080da48c37fb489bf64ed18ce93bf6480 is the reviewed parent, not this head.
state: unreadable soil EC is counted apart from skipped rows; required checks on this head are not measured in this file
current_step: pull request 3143 is already open; do not open another
next_action: the PR needs a Seat A review and Cheek's own yes at the exact head SHA. Neither has happened.
post_merge_check: bunx vitest run src/test/csv-parser-percent-humidity-and-soil-ec-us.test.ts
active_writer: Grok (this cloud agent)
decisions: Explicit percent includes % , the word percent, and a pct token, and a cell that contains %. µS/cm divides by 1000 into mS/cm. An out-of-range soil EC value skips the row. An unreadable soil EC cell is null. The row still imports when another metric is readable, and that row is not a skipped row. The unreadable cell is counted on unreadableSoilEcCells. An EC-only unreadable row is one skipped row with reason invalid_soil_ec. Unlabeled 0–1 humidity without a percent sign still scales. AGENTS.md §11 opens pull requests as drafts. This block does not tell a later writer to open a non-draft pull request.
tried_and_rejected: none
commands: bunx vitest run src/test/csv-parser-percent-humidity-and-soil-ec-us.test.ts --reporter=verbose
files_touched: src/lib/csvParser.ts; src/test/csv-parser-percent-humidity-and-soil-ec-us.test.ts; src/test/csv-parser-percent-token-and-unreadable-ec.test.ts; this file
files_remaining: none
blockers: none
open_questions: none
gotchas: RED before this repair was 3 failed / 2 passed on csv-parser-percent-token-and-unreadable-ec.test.ts. That file was unlocked because it pinned the double count.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3142
artifacts: none
reviewer_seat:
reviewer_sha:
session_state: cloud agent
claimed_by: Grok, 2026-11-30 14:20 UTC
owner: Grok
last_updated: 2026-11-30 09:30 CT, by Grok
