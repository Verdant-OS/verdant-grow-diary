# GGS-CSV-CONFLICT-WARNING-20270101

```text
TASK GGS-CSV-CONFLICT-WARNING-20270101  priority: P2  status: OPEN
goal: Before Confirm, warn a grower when a sensor CSV has readings that clash with saved readings, or with an earlier row in the same file. Never count those as duplicates. Label controller-level soil.
why: The dedupe key is tent + source + metric + time. It holds no value and no probe, so a second probe's readings were dropped and reported as "duplicate" or "already exist".
branch: claude/csv-import-conflict-warning-ic6lkd
base: verdant-grow-diary at 6a14b8818ffc7a7c5750880f673be84f7995b32a
pr: the open draft PR from this branch
head_sha: see that PR
state: implemented, draft PR, awaiting independent review
current_step: Seat A and Seat C re-review at the new head. At a628737ed3cdceccbd230f490921c0cb70dda0c5, Seat A PASS (review 6581738093) and Seat C FAIL P1:1 (review 6581736399, warning text unreadable on the default dark theme); the P1 is repaired in the next commit and both verdicts are void there
next_action: Seats A and C review the full diff at the PR head. Findings go back to the active writer.
post_merge_check: with a fixture grow that holds one probe's CSV readings, preview a second probe's CSV for the same times. The amber warning shows before Confirm and the finish message says "Kept your existing readings." NOT_MEASURED until merged and live.
active_writer: Claude thread session on this branch (Cheek: "You build it", 2027-01-01 12:04 AM CT; UK Cheese confirmed sole writer)
decisions: warning only, Confirm is never refused and saved rows are never changed (Cheek). The new read lives in csvImportConflictLookup.ts, outside the dedupe path, whose query still selects no value and no raw_payload (Cheek). "Could not compare" is its own outcome (Cheek). soil_probe_scope is controller_level or single_probe; an average is never claimed (Cheek). One message: a conflict warning replaces the separate room and device warnings and names the other device in one line. A Confirm tap made before the comparison finishes waits for it: with a conflict the warning shows and a second tap imports, otherwise the import goes ahead. Same value with a probe named on only one side is "could not compare", except controller soil against a single probe, which is a conflict. Fix both phone-size faults in this PR: warning text color and a dialog that scrolls (Cheek: "Fix both in #3356", 2027-01-01 1:02 AM CT).
tried_and_rejected: disabling Confirm during the comparison (existing mounting tests click Confirm as soon as the preview appears). Adding value to the dedupe select (that file's rule forbids it).
commands: bunx vitest run src/test/csv-import-conflict-warning.test.tsx src/test/csv-import-conflict-rules.test.ts --reporter=dot
files_touched: src/lib/csvImportConflictRules.ts (new); src/lib/csvImportConflictLookup.ts (new); src/lib/environmentCsvImportPersistence.ts; src/lib/environmentCsvImportViewModel.ts; src/components/EnvironmentCsvImportModal.tsx; src/components/EnvironmentCsvImportLauncher.tsx; src/components/ImportedSensorHistoryPanel.tsx; src/hooks/useImportedSensorHistory.ts; src/lib/importedSensorHistoryViewModel.ts; src/lib/timelineBoundedRead.ts; src/test/csv-import-conflict-warning.test.tsx (new); src/test/csv-import-conflict-rules.test.ts (new); this file
files_remaining: none in scope. Item B (vendor label for the soil export) is a separate PR and waits for this one's review.
blockers: none
open_questions: none
gotchas: rows a grower's history window hides can't be read, so a clash with one is "could not compare" or the import's existing "couldn't verify" error. Rows saved before this change have no soil_probe_scope and show no label. The app is dark without ever setting a `dark` class, so `dark:` text colors never apply. The reviewers' optional P3s are done: a second-time-zone test for the rows-identity guard (reachable through "Change time zone"), a test that air metrics get no scope, and the device note now shows once the comparison ends. A Confirm tap queued before the device check finished used to be dropped; it now waits for both. In tests, use confirmReady(): the device check turns Confirm off just after the preview appears. Do not edit src/test/guide-import-grow-sensor-csv.test.tsx or src/test/import-grow-sensor-csv-parser-copy.test.ts (locked, open in #3347).
links: see the PR
artifacts: none
reviewer_seat: Seats A and C, routed by UK Cheese
reviewer_sha: a628737ed3cdceccbd230f490921c0cb70dda0c5 (superseded)
session_state: no production access; ready, merge and publish wait for Cheek
claimed_by: Claude thread session, 2027-01-01 06:04 UTC
owner: Claude thread session on this branch
last_updated: 2027-01-01 01:28 CT, by Claude
```
