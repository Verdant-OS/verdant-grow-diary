# CSV-PREVIEW-ROW-QUALITY-3194

```text
TASK CSV-PREVIEW-ROW-QUALITY-3194  priority: other  status: OPEN
goal: Show a per-row suspect/ok quality label on the live CSV import previews for a saturated 0 or 100 humidity or soil-moisture run.
why: Issue #3194 asked for those labels. PR #3198 put the labels in CsvPreviewReviewGate, but that component is imported only by tests and is not mounted on /sensors#csv-import or /sensors/csv-preview. Post-merge QA on prod a0975be13bb7212a6c7ebee049bcc926e434fd68 saw only the run-level warning.
branch: cursor/csv-preview-row-quality-labels-7daa
base: verdant-grow-diary
checkout: git fetch origin cursor/csv-preview-row-quality-labels-7daa verdant-grow-diary && git switch cursor/csv-preview-row-quality-labels-7daa && git merge --ff-only origin/cursor/csv-preview-row-quality-labels-7daa
pr: draft PR opening against verdant-grow-diary
head_sha: ea38755337ca8c3abd64f0f98e7f443c7a265aef was the pushed head at 2026-12-30 01:32 CT. This handoff edit creates a newer commit; re-verify the remote head with git rev-parse origin/cursor/csv-preview-row-quality-labels-7daa before resuming.
state: pushed draft pending
current_step: Branch pushed. Per-row labels are wired into CsvSensorPreviewPanel and EnvironmentCsvImportModal. New tests failed 4/4 before the wiring and passed 4/4 after. Typecheck passed. Full lint exited 0 with 0 errors and 4002 warnings.
next_action: open the draft PR against verdant-grow-diary if it is not open, then wait for required CI on the current head. Do not queue, merge, approve, deploy, or mark the draft ready.
post_merge_check: after merge and publish, /sensors/csv-preview and signed-in /sensors#csv-import show suspect on the run rows and ok outside them, the saturated_reading_run warning remains, and import is not blocked. Live measurement is NOT_MEASURED until that publish.
active_writer: Grok session on cursor/csv-preview-row-quality-labels-7daa
decisions: Do not mount CsvPreviewReviewGate on the public preview; the locked polish test requires csv-preview-review-gate to stay absent there. Public labels read saturated_reading_run rowIndexes already produced by SaturatedReadingRunRules.findRuns. Signed-in labels read EnvironmentCsvSaturatedRunRules.suspectRowNumbers, which calls the same findRuns used for the modal warning. The signed-in row list now shows every valid row so a run that starts after row 5 is visible. Labels show the words ok and suspect, with aria-label Row quality: ok or Row quality: suspect. The run stays a warning and does not hard-block import. Preview still writes nothing. fileRowIndex is optional on timeline rows so existing locked tests that construct timeline fixtures still typecheck; the builder always sets it.
tried_and_rejected: Mounting the full review gate on /sensors/csv-preview would fail src/test/csv-preview-report-polish.test.tsx, which is scorer-locked. Making fileRowIndex required broke src/test/csv-sensor-preview-rules.test.ts, which is also locked, so the field stayed optional. Editing existing src/test files was rejected.
commands: bun run typecheck; bun run lint; bunx vitest run src/test/csv-preview-public-saturated-row-quality-3194.test.tsx src/test/csv-import-signed-in-saturated-row-quality-3194.test.tsx --reporter=dot
files_touched: src/constants/csvPreviewRowQualityCopy.ts src/lib/csvPreviewRowQualityRules.ts src/components/CsvPreviewRowQualityLabel.tsx src/lib/csvSensorPreviewRules.ts src/lib/environmentCsvSaturatedRunRules.ts src/components/CsvSensorPreviewPanel.tsx src/components/EnvironmentCsvImportModal.tsx src/test/csv-preview-public-saturated-row-quality-3194.test.tsx src/test/csv-import-signed-in-saturated-row-quality-3194.test.tsx docs/agents/handoffs/CSV-PREVIEW-ROW-QUALITY-3194.md
files_remaining: none for the label wiring
blockers: none for the draft PR. Signed-in browser verification needs an owner session and is NOT_MEASURED here. Aikido scan is BLOCKED until Aikido sign-in.
open_questions: Run-range timezone was not changed. The warning range on both surfaces still comes from SaturatedReadingRunRules.describe(), which prints the raw timestamp cells. Public timeline rows also print the raw cell. Signed-in row preview times use Date.toLocaleString(). Those displays live in different components, so this slice left them as they are.
gotchas: Public flag rowIndexes are 0-based file indexes. Modal suspect row numbers are 1-based rowNumber values. A soil-only file is rejected by the signed-in parser, so the signed-in soil fixture also includes temperature and humidity. Existing src/test files were not edited.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3194 https://github.com/Verdant-OS/verdant-grow-diary/pull/3198
artifacts: local typecheck PASS; lint PASS with 0 errors; new tests RED 4 failed then GREEN 4 passed; related CSV preview tests 116 passed
reviewer_seat: unassigned
reviewer_sha: none
session_state: Cursor cloud agent. Draft PR pending. Not queued, merged, or deployed.
claimed_by: Grok, 2026-12-30 01:31 CT
owner: Grok
last_updated: 2026-12-30 01:32 CT, by Grok (push recorded)
```
