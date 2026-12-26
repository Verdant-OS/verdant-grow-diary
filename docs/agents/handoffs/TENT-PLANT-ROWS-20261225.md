# TENT-PLANT-ROWS-20261225

```text
TASK TENT-PLANT-ROWS-20261225  priority: other  status: OPEN
goal: Each plant at the top of the Tent page (/tents/:id) shows its photo, a one-line last log ("Watered 2d ago", "Note · 5h ago", "No logs yet") and a 44px "+" that opens the shared Quick Log on that plant. Closing the drawer puts the next Quick Log back on the whole tent.
why: Cheek's Tent tab prompt, 2026-12-25. The top list showed names only; photo, last log and logging sat lower on the page behind a menu.
branch: claude/tent-plant-row-last-seen-hnln9y
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333; d1ae6741 (#3242) merged in on 2026-12-25; 3cc61142265cfd9953f5e6843547ab1d3c9a8aa7 (#3299 and earlier) merged in on 2026-12-26, no conflicts
checkout: git fetch origin claude/tent-plant-row-last-seen-hnln9y verdant-grow-diary && git switch claude/tent-plant-row-last-seen-hnln9y
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3298
head_sha: the pull request's current head
state: ready for review; Seat A PASS and Seat C 0/2/0 were both at fe5d3f2a6c3298e6c2c8e2491f4e8ed8d496307a and do not carry over; both Seat C P2s repaired on 2026-12-26
current_step: required CI, then one independent full-diff review at the final head, routed by UK Cheese
next_action: read CI on the pull request head; UK Cheese routes the reviewer. HOLD: no merge until every required check, the review, the scorer gate and Matthew's approval of the exact SHA are in.
post_merge_check: signed in on the test fixture grow at 375px, open a multi-plant tent: every top row shows its newest log photo, else its profile photo, else the neutral icon and the plant's true last log; "+" opens Quick Log on that plant and does not open the plant; after Cancel the floating + opens on the whole tent; after an explicit Save the row reads "just now". Until then NOT_MEASURED.
active_writer: Claude session on claude/tent-plant-row-last-seen-hnln9y
decisions: (1) Upgrade the existing top list (GlanceNameList) through an optional renderRow; the Grow page's use of it is unchanged. (2) No new read: the rows use the diary rows useTentPlantRosterActivity already loads (one read per plant, newest 10, there before this change). The hook only also reports where each plant's read stands, so "No logs yet" is never said for a pending or failed read. (3) "+" sends the existing verdant:open-quicklog event, so AppShell's one shared drawer opens; AppShell already clears the target on close. No sheet edit. (4) A saved plant log now refreshes tent_plant_roster_activity for that plant; before, the page kept the old last log until a reload. (5) The row shows the plant's newest diary photo; the profile photo shows only when there is none or it fails to load (Matthew, 2026-12-25 11:03 CT: "Yes, newest log photo"). Cards lower on the page still show the profile photo first. usePlantCardPhotoFallback signs the newest diary photo of every plant in one capped batch (48), plants without a profile photo first. (6) Repair of Seat C P2 (thread 5056454851): a photo or a video saved with a Quick Log counts as an attachment, and the line names the newest real log of that plant up to five minutes before it; with none, it reads "Photo" or "Video". (7) Repair of Seat C P2 (thread 5056454856): a profile photo recorded as failed for this viewer now ranks with missing and invalid ones, ahead of healthy ones, and a failure found later selects and signs again. The batch stays at 48.
tried_and_rejected: Giving the cards the same URL map as the rows. A card would then flash the diary photo while its profile photo is still being signed, so the hook returns two maps.
commands: bunx vitest run src/test/tent-plant-last-seen-rules.test.ts src/test/use-plant-card-photo-fallback.test.tsx src/test/tent-detail-plant-rows.test.tsx src/test/tent-plant-row-quick-log-scope.test.tsx src/test/tent-plant-row-activity-read.test.tsx src/test/tent-detail-plants-first-order.test.tsx src/test/tent-detail-plant-card-diary-photo-fallback.test.tsx --reporter=dot. RED for the repair: tests-only commit d03a5291cfc1e2b14e4cf8b2bbfcc788f0d6a99a, 11 failures in the first three files (CI run 51974193453).
files_touched: src/components/TentPlantGlanceRow.tsx (new); src/components/GlanceNameList.tsx; src/hooks/useTentPlantRosterActivity.ts; src/lib/tentPlantLastSeenRules.ts (new); src/lib/quickLogV2RefreshRules.ts; src/hooks/usePlantCardPhotoFallback.ts; src/lib/plantListPhotoFallbackRules.ts; src/pages/TentDetail.tsx; the five new test files and the photo-fallback test in commands; this file
files_remaining: none in scope
blockers: none
open_questions: none. The locked test tent-detail-plant-card-diary-photo-fallback.test.tsx changed one expected value (a plant with a profile photo now signs one diary photo, not none) and its title, on Matthew's answer above.
gotchas: while the diary photo is loading, a row with a profile photo shows that one first. whole-tent logs carry no plant id, so they do not count toward a plant's line. A photo older than the plant's 10 newest logs is not loaded. On a tent with exactly one active plant the floating + still opens on that plant (existing rule). With more than 48 plants that have a log photo, a newly failed profile photo signs a new batch, so the log photos are blank until it returns; healthy plants past the 48th keep their profile photo. tent-detail-plant-rows.test.tsx mocks TentPendingOutcomeNotice: its real request failed after teardown at 143c9144 (CI run 51975396142, shard 4/32, unhandled rejection, no assertion failed).
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3131 (the top list); https://github.com/Verdant-OS/verdant-grow-diary/pull/3141 (card photo fallback)
artifacts: none
reviewer_seat: pending
reviewer_sha: none at the current head
session_state: node_modules was absent and not installed, so local vitest, typecheck, lint and build are BLOCKED; CI is the gate
claimed_by: Claude session, 2026-12-25 15:00 UTC
owner: Claude session on this branch
last_updated: 2026-12-26 10:45 CT, by Claude
```
