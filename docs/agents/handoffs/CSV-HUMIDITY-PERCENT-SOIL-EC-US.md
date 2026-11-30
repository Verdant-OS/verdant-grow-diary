TASK CSV-HUMIDITY-PERCENT-SOIL-EC-US  priority: other  status: OPEN
goal: Humidity (%) value 1 stays 1% RH; soil EC µS/cm converts to mS/cm and rejected EC is skipped.
why: Parser treated every 0–1 humidity cell as a fraction and stored µS/cm as mS/cm, dropping 1500 without a skip. Issue #3142.
branch: cursor/csv-humidity-percent-ec-us-f8c0
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3143
head_sha: f2ef07fa515acb5917c6bdd042b29aa4c800ef8a until the handoff edit lands
state: pushed; required checks running
current_step: pull request 3143 is already open; do not open another
next_action: read the required checks on the current head; do not open a pull request from this block
post_merge_check: bunx vitest run src/test/csv-parser-percent-humidity-and-soil-ec-us.test.ts
active_writer: Grok (this cloud agent)
decisions: Explicit percent headers are not scaled. µS/cm divides by 1000 into mS/cm. Out-of-range or unreadable soil EC skips the row as invalid_soil_ec. Unlabeled 0–1 humidity still scales. AGENTS.md §11 opens pull requests as drafts. This block does not tell a later writer to open a non-draft pull request.
tried_and_rejected: none
commands: bunx vitest run src/test/csv-parser-percent-humidity-and-soil-ec-us.test.ts --reporter=verbose
files_touched: src/lib/csvParser.ts; src/test/csv-parser-percent-humidity-and-soil-ec-us.test.ts; this file
files_remaining: none
blockers: none
open_questions: none
gotchas: RED before the parser edit was 3 failed / 1 passed on the new file. Scorer-lock report: no tracked scorer modified.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3142
artifacts: none
reviewer_seat:
reviewer_sha:
session_state: cloud agent
claimed_by: Grok, 2026-11-30 14:20 UTC
owner: Grok
last_updated: 2026-11-30 08:25 CT, by Grok
