# CSV-IMPORT-PREVIEW-CALCULATED-VPD-2920

```text
TASK CSV-IMPORT-PREVIEW-CALCULATED-VPD-2920  priority: other  status: OPEN
goal: Label derived VPD as calculated in the Sensor CSV import preview.
why: Issue #2920. When vpd_kpa is blank and temp/RH are valid, the preview computed VPD and rendered it identically to a supplied vpd_kpa cell.
branch: cursor/csv-import-preview-calculated-vpd-641c
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin cursor/csv-import-preview-calculated-vpd-641c verdant-grow-diary && git switch cursor/csv-import-preview-calculated-vpd-641c
pr: draft; URL recorded on the pull request after create
head_sha: 382b2cb29ac6b944f5d32e8852f1d21ef22385e7 is the implementation commit; the branch tip is this paperwork commit
state: local implementation; draft PR next
current_step: push and open draft PR
next_action: git fetch origin cursor/csv-import-preview-calculated-vpd-641c && git switch cursor/csv-import-preview-calculated-vpd-641c && bunx vitest run src/test/csv-import-preview-calculated-vpd-2920.test.tsx --reporter=dot
post_merge_check: src/test/csv-import-preview-calculated-vpd-2920.test.tsx stays green on verdant-grow-diary
active_writer: Grok cloud agent
decisions: Preview copy now reads vpd_source. Derived VPD keeps the existing kPa figure and appends (calculated). Supplied CSV VPD stays unlabeled. Missing VPD stays omitted. Parser, computeVpdKpa, persistence, and source tags are unchanged. Helper is class CsvPreviewVpdCopy with static functions.
tried_and_rejected: Editing existing scorer-locked CSV preview tests. Labeling supplied vpd_kpa as calculated. Changing the VPD formula.
commands: bunx vitest run src/test/csv-import-preview-calculated-vpd-2920.test.tsx --reporter=verbose
files_touched: src/lib/environmentCsvPreviewCopyRules.ts src/test/csv-import-preview-calculated-vpd-2920.test.tsx docs/agents/handoffs/CSV-IMPORT-PREVIEW-CALCULATED-VPD-2920.md
files_remaining: none after draft PR
blockers: none
open_questions: none
gotchas: Invalid humidity or temperature cells skip the row. Blank temp or RH keep the row with vpd_kpa null and no calculated label. Existing copy tests pin "kPa VPD" on csv-sourced rows and still pass because the calculated suffix is derived-only.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2920
artifacts: /opt/cursor/artifacts/csv-preview-vpd-2920-red.log /opt/cursor/artifacts/csv-preview-vpd-2920-green.log /opt/cursor/artifacts/csv-preview-vpd-2920-mutation.log
reviewer_seat:
reviewer_sha:
session_state: draft only; do not mark ready, approve, queue, or merge
claimed_by: Grok, 2026-12-25
owner: Grok
last_updated: 2026-12-25 06:22 UTC, by Grok
```
