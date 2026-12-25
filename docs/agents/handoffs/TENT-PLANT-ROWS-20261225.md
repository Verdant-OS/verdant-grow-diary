# TENT-PLANT-ROWS-20261225

```text
TASK TENT-PLANT-ROWS-20261225  priority: other  status: OPEN
goal: Each plant at the top of the Tent page (/tents/:id) shows its photo, a one-line last log ("Watered 2d ago", "Note · 5h ago", "No logs yet") and a 44px "+" that opens the shared Quick Log on that plant. Closing the drawer puts the next Quick Log back on the whole tent.
why: Cheek's Tent tab prompt, 2026-12-25. The top list showed names only; photo, last log and logging sat lower on the page behind a menu.
branch: claude/tent-plant-row-last-seen-hnln9y
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
checkout: git fetch origin claude/tent-plant-row-last-seen-hnln9y verdant-grow-diary && git switch claude/tent-plant-row-last-seen-hnln9y
pr: the pull request opened from this branch
head_sha: the pull request's current head
state: pushed draft; CI dispatched on the branch because draft PRs skip the shards
current_step: CI, then independent exact-head review
next_action: read the ci.yml run on the pull request head, fix any failure it caused, then an independent reviewer reviews that exact head
post_merge_check: signed in on the test fixture grow at 375px, open a multi-plant tent: every top row shows a photo or the neutral icon and the plant's true last log; "+" opens Quick Log on that plant and does not open the plant; after Cancel the floating + opens on the whole tent; after an explicit Save the row reads "just now". Until then NOT_MEASURED.
active_writer: Claude session on claude/tent-plant-row-last-seen-hnln9y
decisions: (1) Upgrade the existing top list (GlanceNameList) through an optional renderRow; the Grow page's use of it is unchanged. (2) No new read: the rows use the diary rows useTentPlantRosterActivity already loads (one read per plant, newest 10, there before this change). The hook only also reports where each plant's read stands, so "No logs yet" is never said for a pending or failed read. (3) "+" sends the existing verdant:open-quicklog event, so AppShell's one shared drawer opens; AppShell already clears the target on close. No sheet edit. (4) A saved plant log now refreshes tent_plant_roster_activity for that plant; before, the page kept the old last log until a reload. (5) The row photo is the one the plant's card shows: profile photo first, newest diary photo when there is none. See open_questions.
tried_and_rejected: Newest diary photo first for every plant. It needs a private-photo signing call for plants that have a profile photo, and the tracked test tent-detail-plant-card-diary-photo-fallback.test.tsx pins that no such call happens. Tracked tests are locked (scripts/scorer-lock.mjs), so that change needs Matthew's word for that file.
commands: bunx vitest run src/test/tent-plant-last-seen-rules.test.ts src/test/tent-detail-plant-rows.test.tsx src/test/tent-plant-row-quick-log-scope.test.tsx src/test/tent-plant-row-activity-read.test.tsx src/test/tent-detail-plants-first-order.test.tsx src/test/tent-detail-plant-card-diary-photo-fallback.test.tsx --reporter=dot
files_touched: src/components/TentPlantGlanceRow.tsx (new); src/components/GlanceNameList.tsx; src/hooks/useTentPlantRosterActivity.ts; src/lib/tentPlantLastSeenRules.ts (new); src/lib/quickLogV2RefreshRules.ts; src/pages/TentDetail.tsx; the four new test files in commands; this file
files_remaining: none in scope
blockers: none
open_questions: Matthew: for a plant with a profile photo, should the row show a newer diary photo instead? It needs one assertion changed in the locked test above.
gotchas: whole-tent logs carry no plant id, so they do not count toward a plant's line. A photo older than the plant's 10 newest logs is not loaded. On a tent with exactly one active plant the floating + still opens on that plant (existing rule).
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3131 (the top list); https://github.com/Verdant-OS/verdant-grow-diary/pull/3141 (card photo fallback)
artifacts: none
reviewer_seat: pending
reviewer_sha: none
session_state: node_modules was absent and not installed, so local vitest, typecheck, lint and build are BLOCKED; CI is the gate
claimed_by: Claude session, 2026-12-25 15:00 UTC
owner: Claude session on this branch
last_updated: 2026-12-25 09:15 CT, by Claude
```
