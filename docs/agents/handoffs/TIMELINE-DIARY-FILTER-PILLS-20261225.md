# TIMELINE-DIARY-FILTER-PILLS-20261225

```text
TASK TIMELINE-DIARY-FILTER-PILLS-20261225  priority: P3  status: OPEN
goal: One row of one-tap filter pills under the Timeline header (All, Photos, Water/Feed, Issues, one per active plant), with the matching logs listed right under it.
why: Matthew's prompt of 2026-12-25: a grower should answer "when did I last feed?" or "show only SG-1" in one tap. Frontend only, no schema, RLS or billing change, no new Supabase read.
branch: claude/diary-filter-pills-7lf9b1
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
checkout: git fetch origin claude/diary-filter-pills-7lf9b1 verdant-grow-diary; git switch claude/diary-filter-pills-7lf9b1; git merge --ff-only origin/claude/diary-filter-pills-7lf9b1
pr: the open draft pull request from this branch
head_sha: read the pull request; a commit cannot name itself
state: Built. The pills set the page's existing event filter and plant filter, so there is no second filter state. The results list reads the rows already loaded.
next_action: Independent exact-head review, then Matthew's yes naming the PR and SHA.
post_merge_check: On a real phone, signed in: Water/Feed, then a plant pill, then Clear filter; the page must not scroll sideways. NOT_MEASURED until merged and published.
active_writer: Claude session on this branch. Not the reviewer.
decisions: "Diary tab" is the Timeline page; no tab carries the name Diary. Combined filters: one category plus one plant. Water/Feed reads the merged stream because some Quick Log feeds have no diary row. Photos reads diary rows because the photo is saved there. Plant names and archive state come from the shared plant list Quick Log already loads, observed without starting a read. A plant picked by pill also takes its header stage from that list, so the header reads do not run.
tried_and_rejected: Adding is_archived to the Timeline name directory or the in-view stage read: both selects are pinned by locked tests. A second pill bar with its own state: it would disagree with the filters lower on the page and with #3295.
commands: bunx vitest run src/test/timeline-quick-filter-rules.test.ts src/test/timeline-quick-filter-bar.test.tsx --reporter=dot; bun run typecheck; bun run lint
files_touched: src/pages/Timeline.tsx; src/components/TimelineQuickFilterBar.tsx; src/components/TimelineQuickFilterResults.tsx; src/hooks/useTimelineActivePlants.ts; src/lib/timelineQuickFilterRules.ts; src/constants/timelineQuickFilterCopy.ts; the two test files above; this file
files_remaining: none
locked_tests: none edited
overlaps: #3295 and #3285 also edit src/pages/Timeline.tsx. Merge #3295 first, then #3285, then this one with the new base merged in and re-tested. #3295 hides its gap lines whenever the event filter is not "all" or a plant is picked; a plant-only gap line would check plantFilter with eventFilter === "all".
gotchas: Pills are plain text buttons named "Show <label>" on purpose, so the count chips lower on the page stay the only buttons named "Photos".
blockers: none
last_updated: 2026-12-25
```

SENTINEL_ACK

```text
agent: Claude session (builder for this branch)
assigned_role: builder; no standing seat
sentinel_version: 2026-12-05.1
files_read: AGENTS.md, CLAUDE.md, docs/agents/roles/claude.md, docs/agents/START_HERE.md, docs/agents/SENTINEL_BLOCK.md, docs/agents/CURRENT_STATE.md ("Start here"), docs/agents/HANDOFF_LOG.md (head), docs/agents/constitution/handoff-procedure.md; not every open handoff entry was read
open_handoffs_checked: file names and open pull requests that touch src/pages/Timeline.tsx
current_task: this entry
scope: frontend filter pills on the Timeline page and their tests
out_of_scope: schema, RLS, billing, AI, sensors, merge, publish
conflicts_found: the prompt says "Diary tab" and "current tent"; the page is Timeline and is grow-wide, so plants follow the tent filter when one is set and the whole grow otherwise
data_access_status: no production data read or written
write_permission: this branch only
```
