# DASHBOARD-CONTEXT-REPAIR-20261230

```text
TASK DASHBOARD-CONTEXT-REPAIR-20261230  priority: P2  status: OPEN
goal: Make the redesigned Dashboard agree with the grower's selected context (VER-562, VER-563, VER-565, VER-566, VER-567).
why: After #3323, Photo and Problem spotted opened plant-only forms from a whole-tent target, save feedback showed above the tent tabs, alert rows had no date or range, loaded alerts sat next to "Attention status is not available", and Recent logs printed generated audit notes with internal ids.
branch: posthog-self-driving/report-01a2c693-c5fd5e
base: verdant-grow-diary at 06c66de7fb2600afca29096acfd54052aa2d9a23
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3344
head_sha: edd86f5fc7888e22d174769c9ee1391b5059dcc0 (observed on the remote 2026-12-31 14:08 UTC, before the review repair). The repair is the one commit on top of it that carries this update; read the live head with: gh api repos/Verdant-OS/verdant-grow-diary/pulls/3344 --jq .head.sha
state: review repair pushed; the owner account marked the pull request ready for review 2026-12-31 06:34 UTC
next_action: fresh exact-head reviews by Seat A and Seat C once required CI is green at the live head, then the owner's yes naming the pull request and SHA. Do not queue or merge before that.
post_merge_check: once /version.json reports the merge SHA, on desktop and 393x852 with the authorized QA account: Photo from the whole-tent bar asks for a plant; a saved note shows its confirmation inside the log bar; alert rows show First seen and a range or the not-recorded copy; Needs attention never shows the unavailable line beside listed alerts; Recent logs shows no "Created from persisted alert <id>" text. Missing QA access is NOT_MEASURED.
active_writer: Claude session assigned by the owner 2026-12-31 06:32 UTC, and again 14:06 UTC, to repair the Seat A findings; it took over from the PostHog self-driving cloud agent
decisions:
- Only photo and issue_observation ask for a plant; they open the legacy Quick Log form, which saves only to a plant. Water, note and feed keep whole-tent targets. No plant is auto-selected (only-plant auto-selection is banned).
- Save feedback renders inside the log bar with a Dismiss button. The top-of-page copy is gone.
- Alert first-seen comes from first_seen_at. The range is read out of the stored reason text, so only the wordings Verdant's alert rules write are recognised: "<stage> range" with a one-word or multi-word stage (late flower), "default range", and "configured target". It is shown in the grower's temperature unit. An alert stored in any other wording, or without a range, says "Target range not recorded" even if a target exists elsewhere.
- 2026-12-31 repair: a configured temperature target is stored with one unit ("20–26°C"). Both bounds get the unit before conversion, so a Fahrenheit grower sees "68°F–78.8°F", not "20–78.8°F".
- 2026-12-31 repair: starting a plant note closes the plant prompt, the prompt is a named group announced through an always-mounted polite live region, and its list scrolls inside a bounded height on phones.
- Needs attention coverage is computed per tent grow: complete, partial (alerts or suggestions), or unknown. Items from another grow are not counted. The mount reads pending suggestions for the grow on screen when the page scope differs (readDashboardPending is now exported).
- Recent logs rewrites only two system audit notes on action_event rows. Stored rows and grower notes are unchanged.
- Scorer lock: the owner unlocked one file for this pull request, in these words (Dec 31 2026, 8:01 AM CT): "Unlock src/test/dashboard-redesign-surface.test.tsx for PR #3344 only." The two renegotiated pins there stay. No other locked file is edited.
tried_and_rejected: putting src/test/dashboard-redesign-surface.test.tsx back to base makes 2 of its 6 tests fail ("More opens existing activities for the tent on screen", "places the confirmation above Recent logs and seals the log-bar gap"), because they check the behavior VER-562 and VER-567 replace.
commands: bunx vitest run src/test/dashboard-redesign-*.test.ts* --reporter=dot ; bunx vitest run src/test/*dashboard* src/test/*field-notebook* src/test/funnel-events-wiring.test.ts --reporter=dot (110 files, 1052 tests pass on the repair) ; bunx vitest run src/test/v0-operating-loop-contract.test.ts ; bun run typecheck ; node scripts/scorer-lock.mjs --report --strict --base 06c66de7fb2600afca29096acfd54052aa2d9a23
files_touched: src/components/DashboardRedesignSurface.tsx; src/components/DashboardRedesignMount.tsx; src/pages/Dashboard.tsx; src/hooks/useDashboardScopedData.ts; src/lib/dashboardRedesignRules.ts; src/constants/dashboardRedesignCopy.ts; src/test/dashboard-redesign-surface.test.tsx (two pins renegotiated); src/test/dashboard-redesign-context-repair.test.tsx (new); src/test/dashboard-redesign-alert-range-stages.test.ts (new); src/test/dashboard-redesign-pending-read.test.tsx (new); src/test/dashboard-redesign-plant-prompt.test.tsx (new)
files_remaining: none
blockers: browser verification of the signed-in dashboard needs owner-held credentials (BLOCKED here); phone-size look is NOT_MEASURED (no browser in the repair environment)
gotchas: vitest mocks throw when a missing export is read, so the mount reads readDashboardPending inside try/catch, like readDashboardRecent. Pull request #3342 also changes src/components/DashboardRedesignSurface.tsx; whichever merges second needs its base merged in and fresh exact-head reviews.
reviewer_seat: Seat A and Seat C (gated: the pull request edits a scorer-locked test)
reviewer_sha: edd86f5fc7888e22d174769c9ee1391b5059dcc0, Seat A FAIL (review 6567250453). No review covers the repaired head yet.
claimed_by: Claude session, 2026-12-31 06:32 UTC, on the owner's assignment
owner: Claude session for this slice
last_updated: 2026-12-31, by the Claude session
```
