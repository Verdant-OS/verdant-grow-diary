# DASHBOARD-READING-VERDICTS-20261230

```text
TASK DASHBOARD-READING-VERDICTS-20261230  priority: P3  status: OPEN
goal: Show one word (In range, High or Low) beside the temperature, humidity and VPD numbers on the redesigned Dashboard, with the target it was compared with one tap away.
why: The tiles say how old a reading is, not whether it is good. Cheek picked this slice on 2026-12-30.
branch: claude/project-thread-5bg2k9
base: verdant-grow-diary at cf8c941bf6f974df37f2fbd3bb8da1a8800cf2b8 (#3342 and #3344 merged)
pr: opened as a draft from this branch; find it with: gh api "repos/Verdant-OS/verdant-grow-diary/pulls?head=Verdant-OS:claude/project-thread-5bg2k9&state=open"
head_sha: read the live head on the pull request
state: pushed as a draft; not reviewed
next_action: look at the tiles at 393x852, then exact-head review by Seat A. Ready, merge and deploy each wait for the owner's word.
post_merge_check: once /version.json reports the merge SHA, at 393x852 with the authorized QA account: each fresh TEMP, RH and VPD tile shows one word; a tap shows the target and whose it is; a stale tile shows no word; no sideways scroll. Missing QA access is NOT_MEASURED.
active_writer: Claude session (this branch only)
decisions:
- The word follows the alert path. Once a grower has set any target for the grow, only their targets are used, and a metric they left out gets no word. Otherwise the tent's stage target and its deadband are used. A test sweeps readings through buildEnvironmentAlerts and requires the same answer.
- One planned difference: a temperature under the stage target but inside the blueprint night target reads "Low if lights are on". Verdant does not know whether the lights are on.
- No word when the reading is stale, missing, not trusted, CSV or demo, when the stage is unknown or has no target, or before that tent's own grow targets have loaded.
- The unrounded number travels as an optional gradingValue. buildTentSnapshotView adds it only when asked (includeGradingValues), so the Tents list and other callers are unchanged.
- useGrowTargets also reports loadedGrowId, so targets are never applied to a tent in another grow.
- Light gets no word in this slice.
tried_and_rejected: reading the number back from the tile text (rounded, and in the display unit); loading targets inside the mount (two readers to keep in step after an edit)
commands: bunx vitest run src/test/dashboard-reading-verdict-rules.test.ts src/test/dashboard-reading-verdict-tiles.test.tsx src/test/dashboard-redesign-*.test.ts* src/test/field-notebook-*.test.ts* src/test/dashboard-target-comparison.test.ts src/test/grow-targets-editor.test.ts --reporter=dot ; bun run typecheck
files_touched: src/lib/dashboardReadingVerdictRules.ts (new); src/lib/dashboardEnvironmentSnapshotViewModel.ts; src/lib/fieldNotebookReadingSlotsRules.ts; src/lib/fieldNotebookViewModel.ts; src/hooks/useGrowTargets.ts; src/pages/Dashboard.tsx; src/components/DashboardRedesignMount.tsx; src/components/DashboardRedesignSurface.tsx; src/constants/dashboardRedesignCopy.ts; src/test/dashboard-reading-verdict-rules.test.ts (new); src/test/dashboard-reading-verdict-tiles.test.tsx (new)
files_remaining: none known
evidence: rules test 14 of 22 failing on an empty implementation, 22 of 22 passing after (bun test, no packages). Rerun on cf8c941b: 22 of 22. The packages are not installed in the build environment, so screen tests, the full typecheck and lint are read from ci.yml on the pull request's head, and a phone-size look is NOT_MEASURED.
blockers: the phone-size look needs the packages installed; the owner's word is needed for that
gotchas: do not run prettier --write on src/pages/Dashboard.tsx; it reflows the whole file
reviewer_seat: unassigned
reviewer_sha: none
claimed_by: Claude session, 2026-12-30
owner: Claude session for this slice
last_updated: 2026-12-31, by Claude session
```
