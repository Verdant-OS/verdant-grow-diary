# TIMELINE-UNLOGGED-GAP-MISSING-ACTIVITY-COUNT-20261226

```text
TASK TIMELINE-UNLOGGED-GAP-MISSING-ACTIVITY-COUNT-20261226  priority: P2  status: OPEN
goal: on unfiltered /timeline, two neighbouring diary entries more than 48 hours apart show the "N days unlogged" line when the Quick Log activity read returned a short page and no exact count.
why: QA 2/2 on production 70e23eacfbac721410e00829adf8b393ac3574e6. Header "Detailed diary: showing 100 of 144 entries (100 loaded)". Watering at Dec 24, 2026, 07:42 AM sat next to a tent note at Dec 15, 2026, 10:03 AM with no gap line. Dec 16-23 were skipped.
branch: cursor/timeline-unlogged-gap-prod-repro-8e56
base: verdant-grow-diary at 70e23eacfbac721410e00829adf8b393ac3574e6
checkout: git fetch origin cursor/timeline-unlogged-gap-prod-repro-8e56 verdant-grow-diary && git switch cursor/timeline-unlogged-gap-prod-repro-8e56
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3315 (open, non-draft)
head_sha: the commit that last edits this file, unless the PR says a later one
state: pushed; PR #3315 open and non-draft
current_step: handoff status corrected; required CI at the new head is pending until checks report
next_action: required checks at the PR head, then a Seat A review at that exact SHA
post_merge_check: after /version.json reports the merge SHA, open the fixture grow Timeline with no filters. Two entries more than two days apart show the line. A known truncated activity read still shows no line. NOT_MEASURED until that live SHA is served.
active_writer: Grok cloud agent bc-5b6cbd81-b23c-50ee-b700-5f62b4988e56
decisions: (1) The gap builder stays silent while any lane has hasMore null and has not reached the older entry. (2) Timeline stored a null activity count as hasMore null, including an empty successful read, so the line never rendered. (3) A newest-first activity page shorter than 100 rows is the whole history when the count is missing. A full page with no count stays unread. A finite count still wins. (4) Diary hasMore, sensor hasMore, locked gap tests, and the symptom-evidence lane are unchanged. (5) A typed reading on a skipped day still hides the line, including a reading this list does not draw.
tried_and_rejected: treating every missing activity count as complete, including a full 100-row page. That would claim unread older Quick Log events were absent. Auto-loading older activity until the lane reaches the diary window fails the locked truncated-activity test. Showing the line while a sensor read failed fails the locked partial-read test.
commands: bunx vitest run src/test/timeline-unlogged-gap-prod-repro-20261226.test.tsx src/test/timeline-activity-lane-reach-rules-20261226.test.ts src/test/timeline-unlogged-gap-mounted.test.tsx src/test/timeline-unlogged-gap-rules.test.ts --reporter=dot
files_touched: src/pages/Timeline.tsx; src/lib/timelineActivityLaneReachRules.ts; src/test/timeline-unlogged-gap-prod-repro-20261226.test.tsx; src/test/timeline-activity-lane-reach-rules-20261226.test.ts; docs/agents/handoffs/TIMELINE-UNLOGGED-GAP-MISSING-ACTIVITY-COUNT-20261226.md
files_remaining: none for this slice
blockers: none known
open_questions: the signed-in production activity count, sensor-lane state, and whether the QA page showed a partial-read warning were NOT_MEASURED. The local repro matches the quoted header only when the activity count is missing and no activity row is loaded.
gotchas: open PR #3297 and PR #3300 also edit src/pages/Timeline.tsx. This branch does not take those branches over. Do not edit the locked tests src/test/timeline-unlogged-gap-mounted.test.tsx or src/test/timeline-unlogged-gap-rules.test.ts.
links: production bug from merged PR #3295
artifacts: required CI at 85bc7f3187d1118de834dded7e2b0a75361b8bca reported 39 pass, 0 fail, 1 skip of 40 (Claude locked paths skipped). Non-required Dependency & Security CI failed on the same axios, domutils, hono, and parse5 advisories that fail on verdant-grow-diary. CI for the commit that edits this file is pending until checks report.
reviewer_seat: Seat A
reviewer_sha: none yet
session_state: cloud agent bc-5b6cbd81-b23c-50ee-b700-5f62b4988e56. No merge, no force-push.
claimed_by: Grok cloud agent bc-5b6cbd81-b23c-50ee-b700-5f62b4988e56, 2026-12-26 18:41 UTC
owner: Grok cloud agent bc-5b6cbd81-b23c-50ee-b700-5f62b4988e56
last_updated: 2026-12-26 18:41 UTC, by Grok
```
