# PLANT-HISTORY-HIDE-SIM-20261208

```text
TASK PLANT-HISTORY-HIDE-SIM-20261208  priority: P2  status: OPEN
goal: the plant page's Recent Sensor Readings list leaves out simulated and demo rows.
why: Blue Dream's live check of #3173 (2026-12-08, 5:08 AM CT) saw a plant's Recent Sensor Readings still listing two simulated readings from 4 days ago (75.2°F, labeled Simulated and stale). A read-only trace found the list comes from usePlantTentLatestReadings with no source filter, by design (PlantTentEnvironmentPanel.tsx comment "Every row, each labeled with its own source"), and #3223 does not reach it. Cheek picked "Hide them" (2026-12-08 11:37 UTC, main chat).
branch: claude/project-thread-70xdfe, restarted from verdant-grow-diary after #3223 merged
base: verdant-grow-diary at 84a4119f (#3223)
checkout: git fetch origin claude/project-thread-70xdfe verdant-grow-diary && git switch claude/project-thread-70xdfe && git merge --ff-only origin/claude/project-thread-70xdfe
pr: #3224 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3224). Seat C reviewed ce64aedd5f2c81ead28c4c3514552fb9ede6c080 (review 6316743009, FAIL 1/1/3); the fix round is the next commit on the PR, read the PR for its head
state: pushed; fix round for Seat C's P2 (stale empty-state copy) and P3s landed; CI, a re-review at the new head and Cheek's unlock of one locked test owed
decisions: (1) A new pure helper, selectPlantRecentHistoryRows in src/lib/plantTentEnvironmentRules.ts, drops rows whose source (trimmed, lowercased) is sim or demo; every other source keeps its row and label (live, pi_bridge, manual, csv, stale, invalid, unknown, null). (2) Applied in PlantTentEnvironmentPanel only, to the rows buildRecentSensorSnapshotHistory reads. buildRecentSensorSnapshotHistory itself is unchanged, so its own tests and any later caller keep the sim label. (3) Unchanged: the current-reading pick (selectPlantCurrentEnvironmentRows), manual Quick Log merge, the read-state gate (hasCachedReadings still counts every row) and the query.
side_effects: a tent with only simulated rows now shows the history empty copy ("No recent sensor readings yet...") instead of Simulated rows. A capture where a sim row shares a timestamp with a real row now lists as the real source (pinned by a same-timestamp test). The no-verified-reading copy now reads "No verified sensor reading for this tent yet. Simulated and demo readings are hidden." (Seat C P2: the old "stay listed below" was false once sim rows left the list).
tried_and_rejected: filtering inside buildRecentSensorSnapshotHistory (changes a shared rule and its pinned sim label); filtering in the query (would also hide sim rows from the read-state gate and change hasCachedReadings).
commands: bunx vitest run src/test/plant-recent-history-hides-simulated.test.tsx src/test/plant-environment-simulated-current-reading.test.tsx src/test/plant-environment-read-states.test.tsx src/test/recent-sensor-snapshot-history.test.ts --reporter=dot ; bun run typecheck ; bun run lint
local_evidence: scratch install of the repo's dependencies from public npm (frozen install 403s here). With the fix: 63/63 across the four files. With only the panel wiring set aside: 3 failed / 22 passed in the two plant-page files. Prettier and eslint clean on the 4 changed code and test files. scorer-lock --report --strict vs origin/verdant-grow-diary: exit 2 on src/test/plant-environment-simulated-current-reading.test.tsx (two history assertions now expect the sim row gone). tsc: no new errors (only missing local packages and 2 pre-existing errors in authEmailWebhookRuntime.server.ts under the scratch TypeScript); CI owns typecheck.
files_touched: src/lib/plantTentEnvironmentRules.ts; src/components/PlantTentEnvironmentPanel.tsx; src/test/plant-recent-history-hides-simulated.test.tsx (new); src/test/plant-environment-simulated-current-reading.test.tsx (locked; needs Cheek's unlock naming it); this file; docs/agents/handoffs/SENSORS-PAGE-SIM-CURRENT-20261208.md (closed, #3223 merged)
files_remaining: none planned
post_merge_check: once live /version.json reports the merged SHA, read only, signed in: on the plant page Blue Dream checked, Recent Sensor Readings shows no Simulated row; the current reading card is unchanged. NOT_MEASURED until then.
next_action: green CI at the draft head; an independent exact-head review; Cheek's unlock naming src/test/plant-environment-simulated-current-reading.test.tsx and his own-words yes naming the PR and SHA; the Merge Steward queues.
reviewer_seat: any eligible non-contributing seat per OWNERSHIP.md; not reviewed yet.
session_state: no routines, no paused workflows.
claimed_by: Claude thread session (task u566e87f72f6e035ab110c7bbb7f6d2b4), 2026-12-08 11:50 UTC
owner: Claude thread session (task u566e87f72f6e035ab110c7bbb7f6d2b4)
last_updated: 2026-12-12 19:50 CT, by Claude thread session (holder)
```
