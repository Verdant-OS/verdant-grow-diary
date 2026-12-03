# TIMELINE-HEADER-FOLLOW-PLANTS-3155

```text
TASK TIMELINE-HEADER-FOLLOW-PLANTS-3155  priority: P3  status: OPEN
goal: With no plant picked, the Timeline header shows the stage every active plant in view shares. A grow whose plants are all Flowering must not read "Vegetative · day 104" because the grow row still says Veg.
why: Issue #3155 (Blue Dream QA on prod b8580e3a05c0, 2026-12-03): BREAK-4pm-2 in Fixture Tent A shows Flower on its plant page while unscoped /timeline reads "Vegetative · day 104". PR #3050 made a picked plant or tent win; an unscoped Timeline still read the grow row.
decision: Matthew picked "Follow the plants" (2026-12-03 06:06 UTC, project chat).
branch: claude/project-thread-vs74zt
base: verdant-grow-diary at a7ec088df73215b0db5435bd77d946ce7fdfaa5a (#3143)
checkout: git fetch origin claude/project-thread-vs74zt && git switch claude/project-thread-vs74zt
pr: see the draft PR for this branch (opened by this session)
head_sha: see PR head
state: pushed; draft PR
next_action: (1) all required checks green at the PR head; (2) an eligible independent review at that exact head; (3) Matthew's per-item merge yes naming the PR and full SHA; (4) merge by the Merge Steward through the queue.
post_merge_check: after live /version.json reports the merge SHA, open /timeline with no plant or tent picked in Fixture Tent A's grow and confirm the header reads Flowering when every active plant there is Flower; with mixed stages it still reads the grow's stage. Read only, no saves.
active_writer: Claude thread session for task u3426e74c8b96bca0524d939c62e7ef6e
decisions: (1) Precedence plant > plants in view > tent > grow. (2) Plants in view = active (is_archived false) plants whose effective grow (own grow_id, else their tent's grow for a legacy null-grow plant) is the active grow, and, with a tent picked, in that tent. (3) A shared stage only when every plant in view has one and they match (trimmed, case-insensitive); none, a blank stage or mixed stages leave the tent or grow stage. (4) Day is unchanged: the plant start when a plant is picked, else the grow start. (5) The plants-in-view read needs both the plant list and the tent list; either failing keeps the tent or grow stage. (6) The hook now reads on every Timeline with a proven grow, not only when scoped (two owner-scoped list reads when no plant is picked).
behavior_change: Unscoped or tent-scoped Timeline header shows the plants' shared stage (data-stage-source="plants"). A picked plant is unchanged.
not_in_scope: #3145's files (src/lib/startYourRoomRules.ts and its tests); fixing stored grow or tent stage rows; DiaryCalendarSection; the "Stage not recorded" diary note in #3155 (separate path); the four P3 notes from #3050's review.
tests: new src/test/timeline-header-follow-plants.test.ts (10 cases: all Flowering, mixed, none, blank stage, tent picked, archived/other grow/legacy, case and malformed rows, precedence x3); src/test/timeline-header-stage-label.test.tsx +1 case (unscoped label "Flowering · day 104"); src/test/use-timeline-header-stage-facts.test.tsx +3 cases (unscoped read, mixed or failed tent list, no list read with a plant picked) and the unscoped no-read case changed to the pre-ownership case because unscoped now reads by design.
red_green: `bun test src/test/timeline-header-follow-plants.test.ts` with the rules change set aside (stub returning null): 5 fail, 5 pass. Restored: 10 pass. Existing rules test: 10 pass.
not_measured: vitest, typecheck, lint and build locally; `bun install --frozen-lockfile` gets HTTP 403 from the private registry here. The hook and label tests need jsdom and run in CI only.
files_touched: src/lib/timelineHeaderStageRules.ts; src/hooks/useTimelineHeaderStageFacts.ts; src/components/TimelineGrowDayLabel.tsx; src/pages/Timeline.tsx; src/test/timeline-header-follow-plants.test.ts; src/test/timeline-header-stage-label.test.tsx; src/test/use-timeline-header-stage-facts.test.tsx; this file
files_remaining: none for this slice
open_questions: none
links: issue #3155; prior slice docs/agents/handoffs/TIMELINE-HEADER-PLANT-STAGE-20261123.md (PR #3050); related PR #3145 and issue #3126
reviewer_seat: any eligible independent reviewer per docs/agents/OWNERSHIP.md section 4.3; this Claude thread session is excluded as author.
reviewer_sha: none yet
session_state: this thread session watches the PR. No routines, no paused workflows. Pending human decision: merge yes at the exact head.
claimed_by: Claude thread session for task u3426e74c8b96bca0524d939c62e7ef6e, 2026-12-03
owner: Claude thread session for task u3426e74c8b96bca0524d939c62e7ef6e
last_updated: 2026-12-03, first push
```
