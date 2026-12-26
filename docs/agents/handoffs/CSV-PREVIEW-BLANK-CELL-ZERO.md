```text
TASK CSV-PREVIEW-BLANK-CELL-ZERO  priority: other  status: OPEN
goal: Skip blank CSV cells before Number() in the sensor preview numeric sample.
why: Number("") is 0, so a blank cell was a zero reading in colValues and raised false pH and EC flags.
branch: cursor/csv-blank-cell-numeric-3275
base: verdant-grow-diary
checkout: git fetch origin cursor/csv-blank-cell-numeric-3275 verdant-grow-diary && git switch cursor/csv-blank-cell-numeric-3275
pr: draft for issue https://github.com/Verdant-OS/verdant-grow-diary/issues/3193
head_sha: c8820b92fe7ce2547f6d73ec51c18e70736ea508 is the implementation commit; the branch tip is this paperwork commit
state: pushed draft
current_step: fix and regression test
next_action: read the draft PR checks
post_merge_check: src/test/csv-sensor-preview-blank-cells.test.ts stays green on verdant-grow-diary
active_writer: Grok cloud agent
decisions: CsvSensorNumericSample.finiteNumber skips blank and whitespace-only cells and keeps a real 0. Saturated-run samples already returned null for blanks; they now share isBlank and still keep n/a as a gap that ends a run.
tried_and_rejected: Treating the soil-only humidity_stuck report as still firing on this base. detectFlags did not raise humidity_stuck for a blank humidity column because that check uses parseSaturatedCell.
commands: bunx vitest run src/test/csv-sensor-preview-blank-cells.test.ts src/test/csv-sensor-preview-rules.test.ts src/test/saturated-reading-run-rules.test.ts src/test/saturated-reading-run-boundaries.test.ts --reporter=dot
files_touched: src/lib/csvSensorPreviewRules.ts src/test/csv-sensor-preview-blank-cells.test.ts docs/agents/handoffs/CSV-PREVIEW-BLANK-CELL-ZERO.md
files_remaining: none
blockers: none
open_questions: none
gotchas: A fully blank line is dropped by parseCsvText before sampling. A blank cell in a row that has other columns is the case this fix covers.
links:
artifacts: /opt/cursor/artifacts/blank-cell-red.log /opt/cursor/artifacts/blank-cell-green.log
reviewer_seat:
reviewer_sha:
session_state: draft only; do not mark ready or merge
claimed_by: Grok, 2026-12-04
owner: Grok
last_updated: 2026-12-04 15:10 CT, by Grok
```
