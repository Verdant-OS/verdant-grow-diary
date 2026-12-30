# DASHBOARD-CONTEXT-REPAIR-20261230

```text
TASK DASHBOARD-CONTEXT-REPAIR-20261230  priority: P2  status: OPEN
goal: Make the redesigned Dashboard agree with the grower's selected context (VER-562, VER-563, VER-565, VER-566, VER-567).
why: After #3323, Photo and Problem spotted opened plant-only forms from a whole-tent target, save feedback showed above the tent tabs, alert rows had no date or range, loaded alerts sat next to "Attention status is not available", and Recent logs printed generated audit notes with internal ids.
branch: posthog-self-driving/report-01a2c693-c5fd5e
base: verdant-grow-diary at 06c66de
pr: draft, see the PR on the branch
head_sha: see the PR head; confirm with git rev-parse origin/posthog-self-driving/report-01a2c693-c5fd5e
state: pushed draft
next_action: independent exact-head review; after a granted merge and publish, run the post_merge_check
post_merge_check: once /version.json reports the merge SHA, on desktop and 393x852 with the authorized QA account: Photo from the whole-tent bar asks for a plant; a saved note shows its confirmation inside the log bar; alert rows show First seen and a range or the not-recorded copy; Needs attention never shows the unavailable line beside listed alerts; Recent logs shows no "Created from persisted alert <id>" text. Missing QA access is NOT_MEASURED.
active_writer: PostHog self-driving cloud agent (this branch only)
decisions:
- Only photo and issue_observation ask for a plant; they open the legacy Quick Log form, which saves only to a plant. Water, note and feed keep whole-tent targets. No plant is auto-selected (only-plant auto-selection is banned).
- Save feedback renders inside the log bar with a Dismiss button. The top-of-page copy is gone.
- Alert first-seen comes from first_seen_at; the range is read from the stored reason, shown in the grower's temperature unit. Missing values say "not recorded".
- Needs attention coverage is computed per tent grow: complete, partial (alerts or suggestions), or unknown. Items from another grow are not counted. The mount reads pending suggestions for the grow on screen when the page scope differs (readDashboardPending is now exported).
- Recent logs rewrites only two system audit notes on action_event rows. Stored rows and grower notes are unchanged.
tried_and_rejected: none
commands: bunx vitest run src/test/dashboard-redesign-*.test.ts* --reporter=dot ; bun run typecheck
files_touched: src/components/DashboardRedesignSurface.tsx; src/components/DashboardRedesignMount.tsx; src/pages/Dashboard.tsx; src/hooks/useDashboardScopedData.ts; src/lib/dashboardRedesignRules.ts; src/constants/dashboardRedesignCopy.ts; src/test/dashboard-redesign-surface.test.tsx (two pins renegotiated); src/test/dashboard-redesign-context-repair.test.tsx (new)
files_remaining: none
blockers: browser verification of the signed-in dashboard needs owner-held credentials (BLOCKED here)
gotchas: vitest mocks throw when a missing export is read, so the mount reads readDashboardPending inside try/catch, like readDashboardRecent.
reviewer_seat: unassigned
reviewer_sha: none
claimed_by: PostHog self-driving cloud agent, 2026-12-30 11:30 UTC
owner: PostHog self-driving cloud agent for this slice
last_updated: 2026-12-30 05:30 CT, by PostHog self-driving cloud agent
```
