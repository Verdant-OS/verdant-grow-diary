# TIMELINE-GAP-ADD-NOTE-20261225

```text
TASK TIMELINE-GAP-ADD-NOTE-20261225  priority: other  status: OPEN
goal: the "4 days unlogged" line from #3295 gets a small "+ Add note" button, and also shows when the Timeline list is limited to one plant.
why: Cheek, 2026-12-25, build prompt for gap dividers, then "Build the follow-up draft". Ready for review, on merge hold.
fix: src/components/TimelineUnloggedGap.tsx adds the button, which sends the existing verdant:open-quicklog event; src/lib/timelineUnloggedGapRules.ts adds timelineGapLanes (whose logs count for one plant) and the event detail; src/pages/Timeline.tsx passes the plant and tent of rows it has already loaded. No new read and no write path.
decisions: (1) Lines show with no filter, or with only a plant chosen. Any search, tent, log type, source, date, stage or chip filter (Photos, Notes and so on) still hides them. (2) For one plant, a line is stopped by that plant's own logs and by logs for a whole tent it is in, was logged in or was moved out of, including typed readings. Another plant's log does not stop it. (3) When a log's place is not known, the log counts. When the plant's tent, now or at any of its own logs, is not known, every whole-tent log counts, so the line stays away. An unread, failed or cut-off source still means no line. (4) The button opens Quick Log on an empty note, on the chosen plant when there is one. The grower writes and saves.
date_field: the form that opens (src/components/QuickLogV2Sheet.tsx) already has an editable "Reading time" for a plain note. It starts at now and accepts the last 7 days (src/lib/quickLogReadingTime.ts). This PR does not pre-fill it: that needs a new prop on QuickLogV2Sheet.tsx, which #3242, #3279, #3288 and #3294 are all changing. So the grower sets the time, and a note for an older gap can only be saved at a time in the last 7 days.
corrects: TIMELINE-UNLOGGED-GAPS-20261225 decision (5), "no line while a plant filter is on", and its "rejected" note, which said a note could only save at the current time. The opener carries no date, but the form does let the grower change it.
not_in_scope: pre-filling Reading time or widening its 7 days; any Quick Log file; the plant and tent page timelines; schema, RLS, edge functions, auth, billing.
overlap: #3285 (head 97c81232abc08f51927a13e34f19679d7c002d69) also edits src/pages/Timeline.tsx, in other places. The planned "one-tap filters on the Diary tab" work may add a filter there: any new filter that hides entries must also switch off everyLogShown.
branch: claude/timeline-gap-add-note
base: verdant-grow-diary at dcbe4ef8686eb119cdfb2834d44634f40bb80ea3, merged into the branch at 8ee3bda275909e6e2af1226bfad257f95af9a8c7. Keeps the activity-count rule from #3315.
stacked_on: none now. #3295 is merged.
checkout: git fetch origin claude/timeline-gap-add-note && git switch claude/timeline-gap-add-note
review_diff: git diff dcbe4ef8686eb119cdfb2834d44634f40bb80ea3...origin/claude/timeline-gap-add-note
pr: #3297
head_sha: the commit that last edits this file, unless the PR says a later one
tests: src/test/timeline-unlogged-gap-rules.test.ts (8 added), src/test/timeline-unlogged-gap-mounted.test.tsx (real Timeline page), src/test/timeline-unlogged-gap-add-note.test.tsx (new, real app shell with a stand-in sheet), src/test/timeline-unlogged-gap-plant-move.test.ts (new, a plant that changed tents). Two checks from #3295 changed because the behaviour did: the line now has one button, and it shows for one plant.
commands: bun test src/test/timeline-unlogged-gap-rules.test.ts src/test/timeline-unlogged-gap-plant-move.test.ts; bunx vitest run src/test/timeline-unlogged-gap-rules.test.ts src/test/timeline-unlogged-gap-mounted.test.tsx src/test/timeline-unlogged-gap-add-note.test.tsx src/test/timeline-unlogged-gap-plant-move.test.ts src/test/timeline-unlogged-gap-prod-repro-20261226.test.tsx src/test/timeline-activity-lane-reach-rules-20261226.test.ts; bun run typecheck; bun run lint
not_measured: a real browser at phone width; a real save from the button; the live site.
post_merge_check: NOT_MEASURED. On the fixture grow, tap "+ Add note" on a line, set Reading time to a day inside the gap, save, and see the line split or go.
state: open, on merge hold
next_action: required checks green at the head, then a Seat A pass at that exact head, then Cheek's own words to lift the hold and merge, naming the PR and full SHA.
reviewer_seat: Seat A (Sour Diesel)
claimed_by: Claude thread for task u0302c343be1a3a138173cecd20f01a48, 2026-12-25
owner: Claude thread for task u0302c343be1a3a138173cecd20f01a48
last_updated: 2026-12-26
```
