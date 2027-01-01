# DASHBOARD-READING-VERDICTS-20261230

```text
TASK DASHBOARD-READING-VERDICTS-20261230  priority: P3  status: OPEN
goal: Show one word (In range, High or Low) beside the temperature, humidity and VPD numbers on the redesigned Dashboard, with the target it was compared with one tap away.
why: The tiles say how old a reading is, not whether it is good. Cheek picked this slice on 2026-12-30.
branch: claude/project-thread-5bg2k9
base: verdant-grow-diary at cf8c941bf6f974df37f2fbd3bb8da1a8800cf2b8 (#3342 and #3344 merged)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3350 (ready for review since 2026-12-31 1:43 PM CT)
head_sha: read the live head on the pull request
state: pushed and ready for review. Seat A reviewed cc31fe85012cadfafc59f4d8f5ee974dca8ae8c7: FAIL on one P2 in the wording of this note and the pull request description, no code findings. The commit after it changes this note only.
next_action: exact-head re-review by Seat A. This is a routine pull request with no gated path, so Seat C is not required. Reviews and approvals at cc31fe85012cadfafc59f4d8f5ee974dca8ae8c7 do not cover a later head. Merge and deploy each wait for the owner's word.
post_merge_check: once /version.json reports the merge SHA, at 393x852 with the authorized QA account: each fresh TEMP, RH and VPD tile that has a target (the grower's own, or the stage's when they set none) shows one word; a tap shows the target and whose it is; a stale tile shows no word; no sideways scroll. Missing QA access is NOT_MEASURED.
active_writer: Claude session (this branch only)
decisions:
- The word follows the alert path. Once a grower has set any target for the grow, only their targets are used, and a metric they left out gets no word. Otherwise the tent's stage target and its deadband are used. A test sweeps readings through buildEnvironmentAlerts for six named stages and requires the same answer.
- One planned difference: a temperature under the stage target but inside the blueprint night target reads "Low if lights are on". Verdant does not know whether the lights are on.
- The grower's own target does not depend on the stage. A fresh reading of a metric they set a target for gets a word in every stage, unknown and harvest included.
- Only when the grower has set no target for the grow does the stage decide, and then an unknown stage or a stage with no target (harvest) gets no word. If no stage is recorded at all, the alerts still use a general band, so an alert can show while the tile has no word.
- No word in any stage when the reading is stale, missing, not trusted, CSV or demo, or before that tent's own grow targets have loaded.
- The unrounded number travels as an optional gradingValue. buildTentSnapshotView adds it only when asked (includeGradingValues), so the Tents list and other callers are unchanged.
- useGrowTargets also reports loadedGrowId, so targets are never applied to a tent in another grow.
- Light gets no word in this slice.
tried_and_rejected: reading the number back from the tile text (rounded, and in the display unit); loading targets inside the mount (two readers to keep in step after an edit)
commands: bunx vitest run src/test/dashboard-reading-verdict-rules.test.ts src/test/dashboard-reading-verdict-tiles.test.tsx src/test/dashboard-redesign-*.test.ts* src/test/field-notebook-*.test.ts* src/test/dashboard-target-comparison.test.ts src/test/grow-targets-editor.test.ts --reporter=dot ; bun run typecheck
files_touched: src/lib/dashboardReadingVerdictRules.ts (new); src/lib/dashboardEnvironmentSnapshotViewModel.ts; src/lib/fieldNotebookReadingSlotsRules.ts; src/lib/fieldNotebookViewModel.ts; src/hooks/useGrowTargets.ts; src/pages/Dashboard.tsx; src/components/DashboardRedesignMount.tsx; src/components/DashboardRedesignSurface.tsx; src/constants/dashboardRedesignCopy.ts; src/test/dashboard-reading-verdict-rules.test.ts (new); src/test/dashboard-reading-verdict-tiles.test.tsx (new)
files_remaining: none known
evidence: rules test 14 of 22 failing on an empty implementation, 22 of 22 passing after (bun test, no packages). Rerun on cf8c941b, with one case added for the stage lookup: 23 of 23. The packages are not installed in the build environment, so screen tests, the full typecheck and lint are read from ci.yml on the pull request's head. Seat A saw no sideways scroll and verdict buttons at least 44px high at 375x812 in a harness at cc31fe85012cadfafc59f4d8f5ee974dca8ae8c7. The live site, and 393x852, are NOT_MEASURED.
blockers: none in the code; a Seat A pass and the owner's approval are needed at the current head
rollback: revert the merge commit. No schema, data, auth, edge function or stored state changes.
open_questions: Seat A's two optional P3s are not done: exact-bound tests (custom target minimum and maximum, night lower bound), and the tile name in each verdict button's accessible name
gotchas: do not run prettier --write on src/pages/Dashboard.tsx; it reflows the whole file
reviewer_seat: Seat A
reviewer_sha: cc31fe85012cadfafc59f4d8f5ee974dca8ae8c7 (FAIL, P2:1 P3:2); none for a later head
claimed_by: Claude session, 2026-12-30
owner: Claude session for this slice
last_updated: 2026-12-31, by Claude session
```
