TASK TENT-TIMELINE-MEMORY-3254 priority: P2 status: OPEN
goal: Tent Timeline memory lists Quick Log entries saved from that tent, and adding one raises the chip counts instead of dropping an older card.
why: On prod 67a3b637, a save from a tent toasted success and a plant-targeted note showed on the plant Timeline, but the tent memory never listed the new row. All/Photos/Harvest evidence counts each fell by 1 and an Oct 14 photo card disappeared. Issue #3254. Not the #3252 URL tentId seed.
branch: cursor/tent-timeline-memory-3254-8713
base: verdant-grow-diary
checkout: git fetch origin cursor/tent-timeline-memory-3254-8713 verdant-grow-diary && git switch cursor/tent-timeline-memory-3254-8713
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3255
head_sha: NOT_MEASURED until this follow-up push
state: follow-up committed locally
current_step: The grouped Quick Log card stays. Timeline memory skips companion mirrors. Water, Note, and Environment buttons select the existing Watering, Diary/notes, and Manual sensor snapshots chips. The tent page drops the AI Doctor evidence button because no chip matches it. A Note that has a photo stays under Note. Show all clears both. A standalone Environment entry stays visible at All. details.photo_url is tent-only. Split 100-row reads stay. The grouped section does not register a fetcher on the memory query.
next_action: Push this follow-up and confirm required checks are 38 pass and 1 skip.
post_merge_check: On the tent page, save a whole-tent Quick Log photo and confirm Timeline memory shows it once, the previous oldest card stays, and the All chip increases by 1.
active_writer: Grok (cursor cloud agent)
decisions: The tent filter was already in SQL before the cap (useTimelineMemory fetchRows). Other tents never entered the page. Companion mirrors for this tent did, and the display skipped them after the cap, so a newest-100 page of mirrors could evict the Oct 14 card while the new mirror never became a chip. fetchLimit 10000 is removed. Payload is two pages of 100 diary rows. Plant scope is unchanged. pages/Timeline.tsx is left alone.
tried_and_rejected: A wide fetchLimit. A test that only seeded 101 plain rows. Showing every companion and the grouped grow-event card for the same link.
commands: bunx vitest run src/test/tent-memory-query.test.ts --reporter=verbose
files_touched: src/lib/tentMemoryQueryRules.ts, src/hooks/useTimelineMemory.ts, src/hooks/useQuickLogGroupedTimeline.ts, src/test/tent-memory-query.test.ts, docs/fixes/3254/tent-memory-before.png, docs/fixes/3254/tent-memory-after.png, docs/agents/handoffs/TENT-TIMELINE-MEMORY-3254.md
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
last_updated: 2026-12-15 16:30 UTC, by Grok
