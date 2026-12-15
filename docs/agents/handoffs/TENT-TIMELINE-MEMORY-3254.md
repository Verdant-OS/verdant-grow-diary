TASK TENT-TIMELINE-MEMORY-3254  priority: P2  status: OPEN
goal: Tent Timeline memory lists Quick Log entries saved from that tent, and adding one raises the chip counts instead of dropping an older card.
why: On prod 67a3b637, a save from a tent toasted success and a plant-targeted note showed on the plant Timeline, but the tent memory never listed the new row. All/Photos/Harvest evidence counts each fell by 1 and an Oct 14 photo card disappeared. Issue #3254. Not the #3252 URL tentId seed.
branch: cursor/tent-timeline-memory-3254-8713
base: verdant-grow-diary
checkout: git fetch origin cursor/tent-timeline-memory-3254-8713 verdant-grow-diary && git switch cursor/tent-timeline-memory-3254-8713
pr: NOT_MEASURED until the pull request exists
head_sha: NOT_MEASURED until the first push
state: local only
current_step: TentMemoryQuery keeps every tent diary row, newest first. The tent memory read uses fetchLimit 10000 and keeps Quick Log companion rows in the tent display.
next_action: Push the branch, open the pull request against verdant-grow-diary with Fixes #3254, and read required checks.
post_merge_check: On the tent page, save a whole-tent Quick Log photo and confirm Timeline memory shows it and All/Photos/Harvest evidence each increase by 1, with the previous oldest card still listed.
active_writer: Grok (cursor cloud agent)
decisions: The save path already writes tent_id for plant and tent targets in quicklog_save_manual_pre_logged_at and buildQuickLogPhotoDiaryEntryRow, so no migration or backfill. The defect is the tent diary read's newest-100 window plus skipping companion rows in the tent display. Plant scope still limits and still skips companions. pages/Timeline.tsx is left alone (#3252).
tried_and_rejected: Returning the tent query without .limit() left the section test mocks unresolved, because those mocks settle on limit(). The wide fetchLimit call keeps that contract and stops the 100-row eviction.
commands: bunx vitest run src/test/tent-memory-query.test.ts --reporter=verbose
files_touched: src/lib/tentMemoryQueryRules.ts, src/hooks/useTimelineMemory.ts, src/test/tent-memory-query.test.ts, docs/agents/handoffs/TENT-TIMELINE-MEMORY-3254.md
files_remaining: none in this slice
blockers: none
open_questions: none
gotchas: Do not edit migrations, auth, edge functions, lockfiles, workflows, or scorer-locked tests. Do not slice selectVisibleRows.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3254
artifacts: src/test/tent-memory-query.test.ts
reviewer_seat:
reviewer_sha:
session_state: cursor cloud agent on the tent memory slice
claimed_by: Grok 2026-12-15 16:15 UTC
owner: Grok
last_updated: 2026-12-15 16:15 UTC, by Grok
