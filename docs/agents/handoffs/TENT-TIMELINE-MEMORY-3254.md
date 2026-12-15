TASK TENT-TIMELINE-MEMORY-3254 priority: P2 status: OPEN
goal: Tent Timeline memory lists Quick Log entries saved from that tent, and adding one raises the chip counts instead of dropping an older card.
why: On prod 67a3b637, a save from a tent toasted success and a plant-targeted note showed on the plant Timeline, but the tent memory never listed the new row. All/Photos/Harvest evidence counts each fell by 1 and an Oct 14 photo card disappeared. Issue #3254. Not the #3252 URL tentId seed.
branch: cursor/tent-timeline-memory-3254-8713
base: verdant-grow-diary
checkout: git fetch origin cursor/tent-timeline-memory-3254-8713 verdant-grow-diary && git switch cursor/tent-timeline-memory-3254-8713
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3255
head_sha: NOT_MEASURED until this follow-up push
state: follow-up committed locally
current_step: The grouped list follows the selected chip. A water save that also has a healthy snapshot stays off the Environment button. A diary manual snapshot stays on it. A filter that hides every grouped card shows the filter-empty copy and Show all, computed from the unfiltered grouped list. A grouped card whose snapshot is warning or invalid counts on Warnings and Manual sensor snapshots and still renders. A note or water action that has a photo counts in its action chip and in Photos. Note matching ignores case and surrounding whitespace. The edge mirror of timelineFilterRules.ts is updated with that classification.
next_action: Push this follow-up and confirm required checks are 38 pass and 1 skip. Record the pushed SHA on head_sha.
post_merge_check: On the tent page, save a whole-tent Quick Log photo and confirm Timeline memory shows it once, the previous oldest card stays, and the All chip increases by 1.
active_writer: Grok (cursor cloud agent)
decisions: The tent filter was already in SQL before the cap (useTimelineMemory fetchRows). Other tents never entered the page. Companion mirrors for this tent did, and the display skipped them after the cap, so a newest-100 page of mirrors could evict the Oct 14 card while the new mirror never became a chip. fetchLimit 10000 is removed. Payload is two pages of 100 diary rows. Plant scope is unchanged. pages/Timeline.tsx is left alone.
tried_and_rejected: A wide fetchLimit. A test that only seeded 101 plain rows. Showing every companion and the grouped grow-event card for the same link.
commands: bunx vitest run src/test/tent-memory-query.test.ts --reporter=verbose
files_touched: src/lib/tentMemoryQueryRules.ts, src/lib/timelineFilterRules.ts, src/hooks/useQuickLogGroupedTimeline.ts, src/components/QuickLogGroupedTimelineSection.tsx, src/test/tent-page-quick-log-once.test.tsx, src/test/timeline-filter-rules.test.ts, supabase/functions/_shared/lib/lib/timelineFilterRules.ts, supabase/functions/_shared/lib/.sync-manifest.json, docs/agents/handoffs/TENT-TIMELINE-MEMORY-3254.md
files_remaining: none in this slice
blockers: none
open_questions: The live QA tent row mix was NOT_MEASURED. The connected Supabase project did not contain that tent.
gotchas: Do not edit migrations, auth, edge functions, lockfiles, workflows, or scorer-locked tests. The tent query must still call .limit().
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3254 https://github.com/Verdant-OS/verdant-grow-diary/pull/3255
artifacts: src/test/tent-memory-query.test.ts docs/fixes/3254/tent-memory-before.png docs/fixes/3254/tent-memory-after.png
reviewer_seat:
reviewer_sha:
session_state: cursor cloud agent on the tent memory follow-up
claimed_by: Grok 2026-12-15 16:30 UTC
owner: Grok
last_updated: 2026-12-15 19:48 UTC, by Grok
