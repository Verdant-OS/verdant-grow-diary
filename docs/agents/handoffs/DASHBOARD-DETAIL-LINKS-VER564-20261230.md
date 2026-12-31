# DASHBOARD-DETAIL-LINKS-VER564-20261230

```text
TASK DASHBOARD-DETAIL-LINKS-VER564-20261230  priority: P2  status: OPEN
goal: Plant names and the selected tent heading on the redesigned Dashboard open the plant and tent detail pages.
why: VER-564. QA reproduced on desktop and mobile that these names look tappable but do nothing, so reaching a plant record takes extra steps through the tent page.
branch: posthog-self-driving/report-01a2c693-5e8abe
base: verdant-grow-diary at 06c66de (#3337)
checkout: git fetch origin posthog-self-driving/report-01a2c693-5e8abe verdant-grow-diary && git switch posthog-self-driving/report-01a2c693-5e8abe && git merge origin/verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3342
head_sha: 2f3feaaf92a4ca39bf5fe7af00db7b51cd1d556e (observed on the remote 2026-12-31 06:50 UTC, before the review repair). The repair is the one commit on top of it that carries this update; read the live head with: gh api repos/Verdant-OS/verdant-grow-diary/pulls/3342 --jq .head.sha
state: review repair pushed; the owner account marked the pull request ready for review 2026-12-31 06:33 UTC
current_step: Seat A failed 2f3feaaf (review 6567241890: P2 body overlap claim, P2 body test counts, P3 plant-link tap target, P3 link underline). All four are repaired; waiting on required CI and a fresh exact-head review.
next_action: ask Seat A for an exact-head review of the live head once required CI is green there. Do not queue or merge.
post_merge_check: After a confirmed publish, on the signed-in Dashboard at desktop and 393x852, tap a plant name (opens /plants/<id>?tentId=<tent>), tap the tent heading (opens /tents/<id>), tap a tent tab (switches context, no navigation), tap Note on a plant row (opens the note form for that plant).
active_writer: Claude session assigned by the owner 2026-12-31 06:33 UTC to repair the Seat A findings; it took over from the PostHog self-driving agent (Claude), 2026-12-30
decisions:
- Plant names link with plantDetailPath(plant.id, { tentId: tent.id }) so the plant page keeps its Back to tent context.
- The tent heading wraps its text in a Link to tentDetailPath(tent.id). The heading's accessible name stays the tent name, so existing heading queries still match.
- Tent tabs stay buttons with role tab. They switch Dashboard context and do not navigate.
- The Note button stays a separate control beside the plant link, not nested inside it.
- 2026-12-31 repair: the plant link covers the whole name and last-log block with a 44px minimum height (min-h-11), so the row's text is one tap target. Its accessible name stays the plant name; the last-log line is its description.
- 2026-12-31 repair: the plant name and the tent heading are underlined all the time, not only on hover, because phones have no hover.
tried_and_rejected:
- Editing src/test/dashboard-redesign-surface.test.tsx: it is a tracked scorer; a new test file covers the links instead.
commands: bunx vitest run src/test/dashboard-redesign-detail-links.test.tsx src/test/dashboard-redesign-link-affordance.test.tsx --reporter=dot (2 files, 9 tests pass) ; bunx vitest run src/test/*dashboard* src/test/*field-notebook* src/test/funnel-events-wiring.test.ts --reporter=dot (108 files, 1024 tests pass on the repair; 107 files, 1022 tests at 2f3feaaf) ; bun run typecheck (exit 0)
files_touched: src/components/DashboardRedesignSurface.tsx; src/test/dashboard-redesign-detail-links.test.tsx; src/test/dashboard-redesign-link-affordance.test.tsx; docs/agents/handoffs/DASHBOARD-DETAIL-LINKS-VER564-20261230.md
files_remaining: none
blockers: authenticated production check is BLOCKED without owner credentials; phone-size browser look at the repaired rows is NOT_MEASURED (no browser in the repair environment); merge and publish stay with the owner
open_questions: none
gotchas:
- Pull request #3344 also changes src/components/DashboardRedesignSurface.tsx. Whichever merges second needs its base merged in and a fresh exact-head review.
- GitHub comments need Matthew's approval, so this handoff lives in the repo and the pull request body.
links: https://linear.app/verdantgrowdiary/issue/VER-564
artifacts: none
reviewer_seat: Seat A
reviewer_sha: 2f3feaaf92a4ca39bf5fe7af00db7b51cd1d556e, FAIL (review 6567241890). No review covers the repaired head yet.
session_state: one Claude session, no routines; do not queue, merge, deploy, or publish
claimed_by: Claude session, 2026-12-31 06:33 UTC, on the owner's assignment
owner: Claude session for this slice
last_updated: 2026-12-31, by the Claude session
```
