# ALERTS-PLANT-NAMED-TYPED-WATER-20270101

```text
TASK ALERTS-PLANT-NAMED-TYPED-WATER-20270101  priority: P2  status: OPEN
goal: When a grower types a soil reading on a plant in Quick Log and it is outside the range they set, save one alert that names that plant.
why: Design 1b, step 1 of "What Verdant should take from Willow". On the base, a soil reading typed in Quick Log raises no alert at all. The owner asked for the typed version on 2027-01-01.
branch: claude/plant-named-typed-water-alerts
base: verdant-grow-diary at 6a14b8818ffc7a7c5750880f673be84f7995b32a
pr: read the pull request opened from this branch
head_sha: read the live head on the pull request
state: draft. Seat A passed 4b1940ac1cd77a616db0818879a675618908642e. The owner then asked for two small fixes, so the new head needs a fresh pass.
next_action: read ci.yml on the head, then an exact-head review by Seat A. Leaving draft, merge and deploy each wait for the owner's word.
post_merge_check: once /version.json reports the merge SHA, with the authorized QA account at 393x852, on a grow with a soil water range and two plants in one tent: type a below-range water reading on one plant, open Alerts within 15 minutes, see one alert whose title starts with that plant's name; open the other plant and do not see it there; dismiss it, reopen Alerts, and it stays away. Missing QA access is NOT_MEASURED.
active_writer: Claude session (this branch only)
decisions:
- Typed readings only. They are read from diary_entries.details.manual_sensor_snapshot with source "manual". Live, CSV and demo values never qualify.
- The plant is named only when the diary row's own plant_id is in the grower's loaded plants. No plant, or one that cannot be confirmed, gives a tent-only alert. The plant is never worked out from the tent.
- The newest typed value per plant and metric decides. If it is implausible, or water stuck at 0 or 100 percent, there is no alert and an older value is not used instead.
- Covers soil water, soil EC and soil temperature, each only when the grower set a range for it. There is no stage default for these, so no range means no alert.
- The title is "<plant>: Soil water below target". The name stays out of the reason, because recommendedActionForAlert reads "low" and "high" from that text and a plant can be called "Low Rider". The reason adds "Check the pot." and never says to water.
- alerts.plant_id, its ownership policies and saveAlert's plant_id field already existed. No migration, policy, edge function or auth change.
- Dedupe is per plant when an alert names one. Keys with no plant are unchanged.
- A cleared alert stays cleared until a typed reading is back in range, for at most 24 hours. The design has no time limit. Without one, a grower who watered and did not type the result would never hear about the next dry pot. Owner's call.
- The 15-minute save window is unchanged. It is fenced by environment-alert-persistence-live-window.test.ts.
- An alert that names another plant no longer shows on this plant's page. Alerts that name no plant still show for every plant in the tent.
- Alert titles wrap inside a long plant name (overflow-wrap: anywhere) on the plant page, Alerts, the alert's own page and the Dashboard list.
tried_and_rejected: extending the tent snapshot (snapshotFromManualSensorSnapshot) to carry soil values; it holds one reading per tent and would lose the plant
commands: bunx vitest run src/test/plant-typed-reading-alert-rules.test.ts src/test/typed-substrate-reading-alerts.test.tsx src/test/plant-page-alerts-other-plant.test.ts src/test/use-typed-substrate-reading-rows.test.tsx ; bun run typecheck
files_touched: src/lib/plantTypedReadingAlertRules.ts (new); src/hooks/useTypedSubstrateReadingRows.ts (new); src/components/TypedSubstrateReadingAlerts.tsx (new); src/hooks/usePersistEnvironmentAlerts.ts; src/lib/alertContextRefreshRules.ts (one helper exported and renamed); src/components/AlertsAutoPersistForGrow.tsx; src/pages/Dashboard.tsx; src/lib/plantAssignedTentAlertRules.ts; src/hooks/usePlantAssignedTentAlerts.ts; src/components/PlantStatusStrip.tsx; src/components/PlantQuickStatusStrip.tsx; src/components/PlantAssignedTentAlertsPanel.tsx; src/components/PlantDetailAiDoctorContextReadinessMount.tsx; src/components/DashboardRedesignSurface.tsx, src/pages/Alerts.tsx and src/pages/AlertDetail.tsx (title wrap only); 4 new test files; e2e/mobile-horizontal-overflow-2203.spec.ts (one new case)
files_remaining: none known
evidence: with the writer, the mount and the page filter as on the base, 10 of the 79 new tests fail; with the rules returning nothing, 35 of 79 fail; with the change 79 of 79 pass. 207 related test files, 2690 tests, pass. Typecheck passes. Lint on the changed files has no errors. The new phone-width case fails without the title wrap (run 53104357918: right edge at 603 to 638 px on a 375 px screen, all four screens). The 24-hour test fails when the limit is changed to 23. The full suite is read from ci.yml on the head.
blockers: none in the code; needs a Seat A pass, the owner's word to leave draft, and the owner's approval
rollback: revert the merge commit. No schema, data migration, auth or edge function change. Alerts already saved keep their plant name and plant_id.
open_questions: keep the 24-hour limit on a cleared alert, or hold it until back in range with no limit; whether a typed reading should save an alert for longer than 15 minutes
gotchas: do not run prettier --write on src/pages/Dashboard.tsx. An alert is saved only while the Alerts page, or the Dashboard scoped to the grow, is open within 15 minutes of the reading. bun.lock points at a registry host that some build environments block.
not_measured: a signed-in account and the live site. Phone width is covered with mocked data only, at 375x812.
reviewer_seat: Seat A
reviewer_sha: none
claimed_by: Claude session, 2027-01-01
owner: Claude session for this slice
last_updated: 2027-01-01, by Claude session
```
