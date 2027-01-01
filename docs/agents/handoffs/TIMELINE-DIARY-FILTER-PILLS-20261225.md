# TIMELINE-DIARY-FILTER-PILLS-20261225

```text
TASK TIMELINE-DIARY-FILTER-PILLS-20261225  priority: P3  status: OPEN
goal: One row of one-tap filter pills under the Timeline header (All, Photos, Water/Feed, Issues, one per active plant), with the matching logs listed right under it.
why: Matthew's prompt of 2026-12-25: a grower should answer "when did I last feed?" or "show only SG-1" in one tap. Frontend only, no schema, RLS or billing change, no new Supabase read.
branch: claude/diary-filter-pills-7lf9b1
base: verdant-grow-diary at 50010d838bcb6472ec34cacaef7a2e3828328881
checkout: git fetch origin claude/diary-filter-pills-7lf9b1 verdant-grow-diary; git switch claude/diary-filter-pills-7lf9b1; git merge --ff-only origin/claude/diary-filter-pills-7lf9b1; git merge origin/verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3300
head_sha: read the pull request; a commit cannot name itself. Seat A FAIL was at 76e1c6165d3caac7db1cb4f801d65a56e7d8ffdd. Before this repair commit the branch head was that SHA. Remote head at start of the 2026-12-30 bring-current was 41a59371d378ee075cb5cf78949128df3de224e3, as expected.
state: Brought current with base on 2026-12-30. Not superseded: origin/verdant-grow-diary still has no TimelineQuickFilterBar. Four normal merge commits, no force-push. Filter pills remain under the Timeline header. Base Timeline behavior kept, including unlogged-gap lanes. Seat A FAIL at 76e1c6165 is repaired in this commit: folded Quick Log saves keep diary stage, a plant-only pill no longer shows the empty state under its matches, and a plant pill keeps the tent-stage fallback from the shared tents cache.
current_step: Repair of Seat A FAIL is committed on this branch. Push this commit, then wait for required CI at the new head. Required CI at 76e1c6165 was 38 pass, 0 fail, 1 skip (Claude locked paths).
next_action: Independent exact-head review of the pushed SHA, then Matthew's yes naming the PR and SHA. Do not queue, merge, approve, or deploy from this branch.
post_merge_check: On a real phone, signed in: Water/Feed, then a plant pill, then Clear filter; the page must not scroll sideways. NOT_MEASURED until merged and published.
active_writer: Cursor cloud agent on this branch for the 2026-12-30 bring-current. Not the reviewer.
decisions: "Diary tab" is the Timeline page; no tab carries the name Diary. Combined filters: one category plus one plant. Water/Feed reads the merged stream because some Quick Log feeds have no diary row. Photos reads diary rows because the photo is saved there. Plant names and archive state come from the shared plant list Quick Log already loads, observed without starting a read. A plant picked by pill also takes its header stage from that list, so the header reads do not run. On overlap with later base Timeline work, keep the base behavior and keep the pills.
tried_and_rejected: Adding is_archived to the Timeline name directory or the in-view stage read: both selects are pinned by locked tests. A second pill bar with its own state: it would disagree with the filters lower on the page and with #3295. Force-push or rewriting the existing branch name.
commands: bun run typecheck; bunx eslint on the changed files; bunx vitest run src/test/timeline-quick-filter-rules.test.ts src/test/timeline-quick-filter-bar.test.tsx src/test/timeline-quick-filter-stage-fold.test.tsx src/test/timeline-quick-filter-plant-empty.test.tsx src/test/timeline-quick-filter-plant-tent-stage.test.tsx --reporter=dot
files_touched: src/pages/Timeline.tsx; src/components/TimelineQuickFilterBar.tsx; src/components/TimelineQuickFilterResults.tsx; src/hooks/useTimelineActivePlants.ts; src/lib/timelineQuickFilterRules.ts; src/constants/timelineQuickFilterCopy.ts; src/test/timeline-quick-filter-bar.test.tsx; src/test/timeline-quick-filter-rules.test.ts; src/test/timeline-quick-filter-stage-fold.test.tsx; src/test/timeline-quick-filter-plant-empty.test.tsx; src/test/timeline-quick-filter-plant-tent-stage.test.tsx; this file
files_remaining: none
locked_tests: none edited. The three Seat A regression tests are new files. This PR's two earlier test files were not edited in the repair.
overlaps: Base Timeline changed a lot after 2026-12-25, including unlogged-gap work. #3323 dashboard redesign merged to base and did not edit src/pages/Timeline.tsx. #3326 Edit Plant tent fix also did not edit Timeline.tsx. The later 50010d838 docs close did not touch Timeline.
conflicts: none. First merge of origin/verdant-grow-diary at 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c auto-merged src/pages/Timeline.tsx and kept both the pill imports/bar/results and the incoming unlogged-gap work (timelineGapLanes, TimelineUnloggedGap). Second merge of a25a4ebac0ac05b4d0719d2e64feed381b637881 (#3323) had no Timeline overlap. Third merge of 0693726d8e1b7e83392f07832f9c31a11a3a01ff (#3326) had no Timeline overlap. Fourth merge of 50010d838bcb6472ec34cacaef7a2e3828328881 was a docs-only EcoWitt handoff close.
gotchas: Pills are plain text buttons named "Show <label>" on purpose, so the count chips lower on the page stay the only buttons named "Photos". Local full-file secret-scan-workflow.test.ts timed out on this VM and also timed out on a base worktree; that file is not this PR's and was not edited. Local DB harness tests that need PostgreSQL tools were BLOCKED on this VM; CI is the gate for those.
local_receipts_2026-12-30: bun run typecheck PASS after the Seat A repair. eslint on the changed files: 0 errors, 2 pre-existing prettier warnings in Timeline.tsx. timeline-quick-filter-* 5 files, 41 passed. Revert proof: stage-fold test failed 1/1 when the companion stage copy was removed; plant-empty test failed 1/1 when the listed-above guard went back to waterfeed/issue only; plant-tent-stage test failed 1/1 when the plant pill again passed tent={null}. Required GitHub CI at 76e1c6165d3caac7db1cb4f801d65a56e7d8ffdd: 38 pass, 0 fail, 1 skip (Claude locked paths). Required GitHub CI at this repair head: NOT_MEASURED until the push finishes.
blockers: none for the repair. Required CI after this push is still to be measured.
open_questions: none
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3300
artifacts: local logs under /tmp/pr3300 on the bring-current VM
reviewer_seat: unassigned
reviewer_sha: none at the post-merge head
session_state: Seat A FAIL repair requested 2026-12-30. No merge, queue, approve, deploy, or paid API. One repair push.
claimed_by:
owner: branch holder for PR 3300
last_updated: 2026-12-30T06:50:13Z
```

SENTINEL_ACK

```text
agent: Cursor cloud agent (bring-current for this branch)
assigned_role: builder for the assigned bring-current; no standing seat claimed
sentinel_version: 2026-12-05.1
files_read: AGENTS.md, docs/agents/START_HERE.md, docs/agents/SENTINEL_BLOCK.md, docs/agents/CURRENT_STATE.md ("Start here"), docs/agents/HANDOFF_LOG.md, docs/agents/roles/grok.md, this handoff
open_handoffs_checked: this entry and the Timeline overlap notes
current_task: this entry
scope: repair Seat A FAIL at 76e1c6165, add three new regression tests, update this handoff, push once
out_of_scope: schema, RLS, billing, AI, sensors, merge, publish, locked tests, base merge without a real conflict
conflicts_found: none during the 2026-12-30 merges
data_access_status: no production data read or written
write_permission: this branch only
```
