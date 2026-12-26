# TIMELINE-UNLOGGED-GAPS-20261225

```text
TASK TIMELINE-UNLOGGED-GAPS-20261225  priority: other  status: OPEN
goal: when two neighbouring diary entries on the Timeline page are more than 48 hours apart, a quiet "4 days unlogged" line sits between them, so skipped days are visible.
why: Cheek, 2026-12-25, "Start #10" (gap dividers), as a draft PR only.
fix: new pure src/lib/timelineUnloggedGapRules.ts decides where a line goes and counts the days; new src/components/TimelineUnloggedGap.tsx draws it as a plain list item; src/pages/Timeline.tsx passes in what it has already loaded. No new read.
decisions: (1) Where: the detailed diary list on the Timeline page (/timeline, /logs), the only list that shows the whole grow. (2) A line needs more than 48 hours with no log of any kind and at least one whole local calendar day skipped; the number is those whole days. (3) "Unlogged" is only said when diary entries, Quick Log activity and hand-typed readings have all been read back to the older entry. An unread, failed or cut-off read, or one unreadable log time, means no line. (4) Any log on a day in between (watering, feeding, photo, typed reading) means no line there. Automatic sensor readings are not read by this list and do not count as logging. (5) No line while any search, plant, tent, log type, source, date, stage or chip filter is on. (6) No line for the time since the newest entry, and none for days that have not come yet.
rejected: an "Add note" link on the line. Quick Log's open event carries no date, so the note would save at the current time and the gap would stay; passing a date means changing src/components/QuickLogV2Sheet.tsx, which another task owns (#3242).
not_in_scope: the plant and tent page timelines (limited lists of part of a grow); any save path; schema, RLS, edge functions, auth, billing.
limits: records kept outside the Timeline (for example pheno scores) are not counted as logging. When the only entry on a day was removed, that day reads as unlogged. After a save, the lines return once the typed readings have been read again.
overlap: #3285 (head 97c81232abc08f51927a13e34f19679d7c002d69) also edits src/pages/Timeline.tsx, in other places.
branch: claude/timeline-unlogged-gaps
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
checkout: git fetch origin claude/timeline-unlogged-gaps && git switch claude/timeline-unlogged-gaps
pr: the draft PR opened from this branch
head_sha: the commit that last edits this file, unless the PR says a later one
tests: src/test/timeline-unlogged-gap-rules.test.ts (new, 21) and src/test/timeline-unlogged-gap-mounted.test.tsx (new, 9; renders the real Timeline page; CI only, this box has no installed dependencies). No existing test changed.
commands: bun test src/test/timeline-unlogged-gap-rules.test.ts; bunx vitest run src/test/timeline-unlogged-gap-rules.test.ts src/test/timeline-unlogged-gap-mounted.test.tsx; bun run typecheck; bun run lint
not_measured: a real browser at phone width; the live site.
post_merge_check: NOT_MEASURED. After the site serves the merge commit, open the fixture grow's Timeline with no filters: two entries more than two days apart show the line with the right number of days, and choosing a plant hides it.
state: draft
next_action: required checks green at the head, then a Seat A pass at that exact head, then Cheek's own words to mark it ready and to merge, naming the PR and full SHA.
reviewer_seat: Seat A (Sour Diesel)
claimed_by: Claude thread for task u0302c343be1a3a138173cecd20f01a48, 2026-12-25
owner: Claude thread for task u0302c343be1a3a138173cecd20f01a48
last_updated: 2026-12-25
```
