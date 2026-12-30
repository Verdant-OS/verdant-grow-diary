# DASHBOARD-DETAIL-LINKS-VER564-20261230

```text
TASK DASHBOARD-DETAIL-LINKS-VER564-20261230  priority: P2  status: OPEN
goal: Plant names and the selected tent heading on the redesigned Dashboard open the plant and tent detail pages.
why: VER-564. QA reproduced on desktop and mobile that these names look tappable but do nothing, so reaching a plant record takes extra steps through the tent page.
branch: posthog-self-driving/report-01a2c693-5e8abe
base: verdant-grow-diary at 06c66de (#3337)
checkout: git fetch origin posthog-self-driving/report-01a2c693-5e8abe verdant-grow-diary && git switch posthog-self-driving/report-01a2c693-5e8abe && git merge origin/verdant-grow-diary
pr: draft, see the pull request from this branch
head_sha: the pull request head; this file is written before the first push
state: pushed draft
current_step: draft opened; waiting on independent review
next_action: gh pr checks <pr> after marking ready is approved by the owner, or dispatch ci.yml on the branch
post_merge_check: After a confirmed publish, on the signed-in Dashboard at desktop and 393x852, tap a plant name (opens /plants/<id>?tentId=<tent>), tap the tent heading (opens /tents/<id>), tap a tent tab (switches context, no navigation), tap Note on a plant row (opens the note form for that plant).
active_writer: PostHog self-driving agent (Claude), 2026-12-30
decisions:
- Plant names link with plantDetailPath(plant.id, { tentId: tent.id }) so the plant page keeps its Back to tent context.
- The tent heading wraps its text in a Link to tentDetailPath(tent.id). The heading's accessible name stays the tent name, so existing heading queries still match.
- Tent tabs stay buttons with role tab. They switch Dashboard context and do not navigate.
- The Note button stays a separate control beside the plant link, not nested inside it.
tried_and_rejected:
- Editing src/test/dashboard-redesign-surface.test.tsx: it is a tracked scorer; a new test file covers the links instead.
commands: bunx vitest run src/test/dashboard-redesign-detail-links.test.tsx --reporter=dot ; bunx vitest run src/test/*dashboard* src/test/*field-notebook* --reporter=dot ; bun run typecheck
files_touched: src/components/DashboardRedesignSurface.tsx; src/test/dashboard-redesign-detail-links.test.tsx; docs/agents/handoffs/DASHBOARD-DETAIL-LINKS-VER564-20261230.md
files_remaining: none
blockers: authenticated production check is BLOCKED without owner credentials; merge and publish stay with the owner
open_questions: none
gotchas:
- GitHub comments need Matthew's approval, so this handoff lives in the repo and the pull request body.
links: https://linear.app/verdantgrowdiary/issue/VER-564
artifacts: none
reviewer_seat: unassigned
reviewer_sha: none
session_state: PostHog self-driving run; no routines; do not mark ready, queue, merge, deploy, or publish
claimed_by: PostHog self-driving agent (Claude), 2026-12-30
owner: PostHog self-driving agent (Claude) for this slice
last_updated: 2026-12-30, by PostHog self-driving agent (Claude)
```
