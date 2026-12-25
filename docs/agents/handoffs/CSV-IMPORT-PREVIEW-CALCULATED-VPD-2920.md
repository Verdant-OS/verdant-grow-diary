# CSV-IMPORT-PREVIEW-CALCULATED-VPD-2920

```text
TASK CSV-IMPORT-PREVIEW-CALCULATED-VPD-2920  priority: other  status: OPEN
goal: Label derived VPD as calculated in the Sensor CSV import preview.
why: Issue #2920. When vpd_kpa is blank and temp/RH are valid, the preview computed VPD and rendered it identically to a supplied vpd_kpa cell.
branch: cursor/csv-import-preview-calculated-vpd-641c
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin cursor/csv-import-preview-calculated-vpd-641c verdant-grow-diary && git switch cursor/csv-import-preview-calculated-vpd-641c
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3284
pr_state: open, draft: false, auto_merge: null
head_sha: current PR head is tracked in the PR body and on the GitHub PR head. Implementation commit 382b2cb29ac6b944f5d32e8852f1d21ef22385e7. Prior paperwork head 23e7025f06b9c860f99edec3fb5cd87b38f6bbcd, where required CI ran green: 38 unique required checks success + Claude locked paths skipped.
state: open ready PR; Seat A exact-head review at 23e7025f06b9c860f99edec3fb5cd87b38f6bbcd was FAIL P2:2 for stale PR-state wording
current_step: paperwork repair of handoff and PR body; code and tests unchanged
next_action: Seat A exact-head re-review once required CI settles on the pushed head (no merge, no queue, no approve)
post_merge_check: src/test/csv-import-preview-calculated-vpd-2920.test.tsx stays green on verdant-grow-diary
active_writer: Grok cloud agent
decisions: Preview copy now reads vpd_source. Derived VPD keeps the existing kPa figure and appends (calculated). Supplied CSV VPD stays unlabeled. Missing VPD stays omitted. Parser, computeVpdKpa, persistence, and source tags are unchanged. Helper is class CsvPreviewVpdCopy with static functions.
tried_and_rejected: Editing existing scorer-locked CSV preview tests. Labeling supplied vpd_kpa as calculated. Changing the VPD formula.
commands: bunx vitest run src/test/csv-import-preview-calculated-vpd-2920.test.tsx --reporter=verbose
files_touched: src/lib/environmentCsvPreviewCopyRules.ts src/test/csv-import-preview-calculated-vpd-2920.test.tsx docs/agents/handoffs/CSV-IMPORT-PREVIEW-CALCULATED-VPD-2920.md
files_remaining: none
blockers: none
open_questions: none
gotchas: Invalid humidity or temperature cells skip the row. Blank temp or RH keep the row with vpd_kpa null and no calculated label. Existing copy tests pin "kPa VPD" on csv-sourced rows and still pass because the calculated suffix is derived-only.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2920 https://github.com/Verdant-OS/verdant-grow-diary/pull/3284
artifacts: /opt/cursor/artifacts/csv-preview-vpd-2920-red.log /opt/cursor/artifacts/csv-preview-vpd-2920-green.log /opt/cursor/artifacts/csv-preview-vpd-2920-mutation.log
reviewer_seat: Seat A (Sour Diesel)
reviewer_sha: 23e7025f06b9c860f99edec3fb5cd87b38f6bbcd FAIL P2:2; re-review required at the new head
session_state: open ready PR; auto_merge null; no merge, no queue, no approve
claimed_by: Grok, 2026-12-25
owner: Grok
last_updated: 2026-12-25 06:55 UTC, by Grok
```
