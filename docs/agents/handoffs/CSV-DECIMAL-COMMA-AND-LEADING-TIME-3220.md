# CSV-DECIMAL-COMMA-AND-LEADING-TIME-3220

```text
TASK CSV-DECIMAL-COMMA-AND-LEADING-TIME-3220  priority: other  status: OPEN
goal: Stop CSV import from inflating a quoted decimal-comma soil EC cell, and keep later valid rows when a standalone Time column starts with an invalid timestamp.
why: Issue #3220. parseNumber stripped every comma, so quoted "1,5" under Soil EC (mS/cm) became 15. CsvStandaloneTimeColumn.holdsDateTime inspected only the first non-empty Time cell, so a leading N/A made the file return no_sensor_data and dropped the later valid row.
branch: cursor/csv-decimal-comma-leading-time-503f
base: verdant-grow-diary
checkout: git fetch origin cursor/csv-decimal-comma-leading-time-503f verdant-grow-diary && git switch cursor/csv-decimal-comma-leading-time-503f && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA" && git merge origin/verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3278
head_sha: 16f503839a59d92ef3ff1ec4cd6bb1a39abfa50d
state: review follow-up
current_step: Seat A FAIL at 24ae48313f93058009b3badf34e0fa073b19f6c7 found standalone Time date-only cells such as 2026-06-01 and 06/01/2026 were parsed as midnight when a later or earlier full datetime enabled the column. The row loop now requires looksLikeDateTime for a standalone Time cell before interpretCsvTimestamp. Date-only cells skip as invalid_timestamp. Later valid datetime rows stay importable. Non-empty invalid text such as N/A still skips as invalid_timestamp.
next_action: push this follow-up, wait for required checks at the new head, and keep the PR unmerged
post_merge_check: after the merge is live (/version.json reports the merge SHA), import a synthetic CSV with Soil EC (mS/cm) "1,5" and confirm the preview names row 1 and does not save EC 15; import a Time,Temp,Humidity file whose first Time cell is N/A and confirm the later valid row remains importable; import a Time file with 2026-06-01 and 2026-06-02T10:00:00Z and confirm the date-only row is skipped and is not saved at midnight. NOT_MEASURED until then.
active_writer: Cursor cloud agent on cursor/csv-decimal-comma-leading-time-503f
decisions: Reject ambiguous comma grouping instead of guessing a locale, because the environment CSV parser has no locale flag. Thousands grouping requires a first group of 1-3 digits with no leading zero, later groups of exactly three digits, and an optional leading + or -. Keep well-formed thousands groups, including quoted "1,500" and "+1,500" µS/cm -> 1.5 mS/cm. Keep the existing unreadable-EC contract: a row with another readable metric still imports, soil_ec stays null, and the parser plus preview name the row with ambiguous_comma_grouping. The same row warning is shown on the import error phase when an EC-only file cannot proceed. Scan every standalone Time cell for a datetime so a leading N/A does not hide a later valid row. For a standalone Time column, require looksLikeDateTime on each non-empty cell before interpreting it, so a date-only cell is skipped as invalid_timestamp instead of becoming midnight. Date plus clock-only Time columns still combine.
tried_and_rejected: Parsing "1,5" as 1.5 under an implicit European locale was rejected; no locale flag exists, and silent reinterpretation would hide the ambiguous cell. Editing csvSensorPreviewRules.ts was rejected because open PR #3198 already holds that file. Editing the original #3220 test file after it became scorer-locked was rejected; the review regressions live in new test files. Restoring the base missing_timestamp skip for date-only standalone Time cells was rejected in favor of invalid_timestamp, because the cell is present and unreadable as a clock time, matching N/A.
commands: bunx vitest run src/test/csv-parser-standalone-time-date-only-3220.test.ts --reporter=dot; bunx vitest run src/test/csv-parser-standalone-time-date-only-3220.test.ts src/test/csv-parser-decimal-comma-and-leading-time-3220.test.ts src/test/csv-parser-comma-grouping-review-3220.test.ts src/test/csv-import-comma-grouping-error-phase-3220.test.tsx src/test/csv-parser.test.ts src/test/csv-parser-percent-humidity-and-soil-ec-us.test.ts src/test/csv-parser-percent-token-and-unreadable-ec.test.ts src/test/csv-import-ggs-app-export.test.ts src/test/environment-csv-import-ui.test.tsx --reporter=dot; bun run typecheck; bun run lint; bun run build; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched: src/lib/csvParser.ts src/lib/environmentCsvImportViewModel.ts src/lib/environmentCsvPreviewCopyRules.ts src/components/EnvironmentCsvImportModal.tsx src/test/csv-parser-decimal-comma-and-leading-time-3220.test.ts src/test/csv-parser-comma-grouping-review-3220.test.ts src/test/csv-import-comma-grouping-error-phase-3220.test.tsx src/test/csv-parser-standalone-time-date-only-3220.test.ts docs/agents/handoffs/CSV-DECIMAL-COMMA-AND-LEADING-TIME-3220.md
files_remaining: none
blockers: none
open_questions: none
gotchas: Quoted "1,5" is required; an unquoted 1,5 is two CSV cells. Thousands grouping must keep groups of exactly three digits and must not treat a leading-zero first group as thousands. A standalone Time cell must look like a full datetime; a date-only cell is not midnight. Do not edit scorer-locked tests. Environment import lives on authenticated /sensors; /sensors/csv-preview is a separate public preview path.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3220
artifacts: local vitest output
reviewer_seat: Seat A (Sour Diesel) FAIL at 24ae48313f93058009b3badf34e0fa073b19f6c7; a new head needs a new exact-head review
reviewer_sha: 24ae48313f93058009b3badf34e0fa073b19f6c7
session_state: Cursor cloud agent; no routines; GitHub issue comments were not posted
claimed_by: Cursor cloud agent, 2026-12-25
owner: Cursor cloud agent
last_updated: 2026-12-25 06:40 UTC, by Cursor cloud agent
```
