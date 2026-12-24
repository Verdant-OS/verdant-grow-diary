# CSV-DECIMAL-COMMA-AND-LEADING-TIME-3220

```text
TASK CSV-DECIMAL-COMMA-AND-LEADING-TIME-3220  priority: other  status: OPEN
goal: Stop CSV import from inflating a quoted decimal-comma soil EC cell, and keep later valid rows when a standalone Time column starts with an invalid timestamp.
why: Issue #3220. parseNumber stripped every comma, so quoted "1,5" under Soil EC (mS/cm) became 15. CsvStandaloneTimeColumn.holdsDateTime inspected only the first non-empty Time cell, so a leading N/A made the file return no_sensor_data and dropped the later valid row.
branch: cursor/csv-decimal-comma-leading-time-503f
base: verdant-grow-diary
checkout: git fetch origin cursor/csv-decimal-comma-leading-time-503f verdant-grow-diary && git switch cursor/csv-decimal-comma-leading-time-503f && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA" && git merge origin/verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3278
head_sha: 75a23994b4313fc84815470f5085c96f6d379015 (code commit; this handoff update will move the head)
state: pushed / CI
current_step: ready-for-review PR open; wait for required checks at the exact head
next_action: read https://github.com/Verdant-OS/verdant-grow-diary/pull/3278 Checks tab; if required checks fail, fix on this branch
post_merge_check: after the merge is live (/version.json reports the merge SHA), import a synthetic CSV with Soil EC (mS/cm) "1,5" and confirm the preview names row 1 and does not save EC 15; import a Time,Temp,Humidity file whose first Time cell is N/A and confirm the later valid row remains importable. NOT_MEASURED until then.
active_writer: Cursor cloud agent on cursor/csv-decimal-comma-leading-time-503f
decisions: Reject ambiguous comma grouping instead of guessing a locale, because the environment CSV parser has no locale flag. Keep well-formed thousands groups, including quoted "1,500" µS/cm -> 1.5 mS/cm. Keep the existing unreadable-EC contract: a row with another readable metric still imports, soil_ec stays null, and the parser plus preview now name the row with ambiguous_comma_grouping. Scan every standalone Time cell for a datetime, and treat a non-empty invalid Time cell as invalid_timestamp.
tried_and_rejected: Parsing "1,5" as 1.5 under an implicit European locale was rejected; no locale flag exists, and silent reinterpretation would hide the ambiguous cell. Editing csvSensorPreviewRules.ts was rejected because open PR #3198 already holds that file.
commands: bunx vitest run src/test/csv-parser-decimal-comma-and-leading-time-3220.test.ts --reporter=dot; bunx vitest run src/test/csv-parser.test.ts src/test/csv-parser-percent-humidity-and-soil-ec-us.test.ts src/test/csv-parser-percent-token-and-unreadable-ec.test.ts src/test/csv-import-ggs-app-export.test.ts --reporter=dot; bun run typecheck; bun run lint; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched: src/lib/csvParser.ts src/lib/environmentCsvImportViewModel.ts src/lib/environmentCsvPreviewCopyRules.ts src/components/EnvironmentCsvImportModal.tsx src/test/csv-parser-decimal-comma-and-leading-time-3220.test.ts docs/agents/handoffs/CSV-DECIMAL-COMMA-AND-LEADING-TIME-3220.md
files_remaining: none
blockers: none
open_questions: none
gotchas: Quoted "1,5" is required; an unquoted 1,5 is two CSV cells. Thousands grouping must keep groups of exactly three digits. Do not edit scorer-locked tests. Environment import lives on authenticated /sensors; /sensors/csv-preview is a separate public preview path.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3220
artifacts: local vitest output
reviewer_seat:
reviewer_sha:
session_state: Cursor cloud agent; no routines; GitHub issue comments were not posted
claimed_by: Cursor cloud agent, 2026-12-24
owner: Cursor cloud agent
last_updated: 2026-12-24 13:43 UTC, by Cursor cloud agent
```
