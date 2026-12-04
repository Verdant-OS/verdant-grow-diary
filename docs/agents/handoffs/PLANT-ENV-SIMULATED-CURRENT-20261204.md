# PLANT-ENV-SIMULATED-CURRENT-20261204

```text
TASK PLANT-ENV-SIMULATED-CURRENT-20261204  priority: P2  status: OPEN
goal: a simulated (or otherwise unverified) sensor row never stands as a plant page's current environment, and the plant page and the Dashboard name the same latest reading and staleness for one tent.
why: Cheek's read-only phone pass on his own account, 2026-12-04 ~04:00 CT: Gelonade #1's plant page showed a simulated reading from "14 hours ago" while the Dashboard said Vegetation Alpha's readings were 10 days stale. Code trace: the plant page's Current Environment card (PlantTentEnvironmentPanel) and status strip (PlantStatusStrip) built the current snapshot from every sensor_readings row for the tent (plus Quick Log manual rows); the Dashboard tent card first passes rows through selectDashboardSensorEvidenceRows (live, pi_bridge, manual, csv only; ok quality; no diagnostic provenance). A newer source=sim row therefore won on the plant page and was skipped on the Dashboard, which fell back to the older CSV capture. That the 14-hour-old row is a sim row in production is inference from the "Simulated" label Cheek read; production rows were not read.
branch: claude/project-thread-764ase
base: verdant-grow-diary at 440e075d (feat(guides) #3168)
checkout: git fetch origin claude/project-thread-764ase verdant-grow-diary && git switch claude/project-thread-764ase
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3171 (draft)
head_sha: read the PR for the current head (this commit fixes Codex P2 on 841ec1a4). Any later head needs fresh CI and a fresh exact-head review.
state: pushed, marked ready by Cheek (his action), CI pending at the new head
current_step: RED proven at fdc4c237 (run 47313161555, shard 8: 3 failed). GREEN through 841ec1a4. Codex P2 on 841ec1a4 (plant hook read 50 rows before the evidence filter; Dashboard reads 200): RED proven at 89fc5c1e (run 47317862423, shard 31: 1 failed, limit expected 200, got 50); fixed at c37c47cb. Copilot finding on c37c47cb (no final id tie-breaker, so a capture straddling row 200 could be cut differently than on the Dashboard): RED at 205fe8df (run 47320252726, shard 31: 1 failed); fix in the next commit. VReviewer approved 205fe8df (a deliberately red commit); that approval is dismissed by the fix push.
next_action: required checks green at the PR head, then one Seat A pass at that exact head; Cheek's yes naming the PR and SHA; UK Cheese merges.
post_merge_check: once live /version.json reports the merged SHA, read only, signed in: a plant in Vegetation Alpha shows the same latest capture, source and Stale state in Current Environment and the status strip as the Dashboard's Vegetation Alpha card; a simulated row appears only in Recent Sensor Readings, labeled Simulated. No writes. NOT_MEASURED until then.
active_writer: Claude thread session (task u468903a9321babcb8eefcab59210791d)
decisions: (1) Reuse the Dashboard's selectDashboardSensorEvidenceRows rather than a second trust list, so the two surfaces cannot drift. (2) Its generic constraint is widened to the fields it reads (DashboardSensorTrustRow: source, quality, raw_payload); runtime unchanged. (3) Recent Sensor Readings keeps every row with its own source label (Simulated stays visible, never hidden). (4) A tent with only non-evidence rows gets its own empty-state copy pointing at that list. (5) A capture time more than 2 minutes after now (clock skew plus the one-minute tick) renders Stale and is never stage-scored. (6) Codex P2: the plant hook now reads the Dashboard's per-tent window, TENT_SENSOR_READ_WINDOW (200, the Dashboard's existing default, now named), so both surfaces pick the latest verified capture from the same rows, ordered by the same keys including the final id; a source-scoped second query was rejected because it would differ from the Dashboard again and touch ~40 presenter tests.
tried_and_rejected: filtering inside buildPlantTentEnvironmentView would have changed its existing rule tests and the history list; hiding sim rows from history would hide data the grower may want to see.
commands: bunx vitest run src/test/plant-environment-simulated-current-reading.test.tsx src/test/plant-environment-aging.test.tsx src/test/plant-environment-read-states.test.tsx src/test/plant-detail-tent-environment.test.ts src/test/plant-page-manual-env-events.test.tsx src/test/dashboard-tent-latest-reading-matches-plant-page.test.ts --reporter=dot ; bun run typecheck ; bun run lint
files_touched: src/hooks/use-sensor-readings.ts (named constant, value unchanged); src/hooks/usePlantTentLatestReadings.ts (limit 50 to 200); src/test/plant-detail-tent-environment.test.ts; src/lib/dashboardSensorEvidenceRules.ts (type only); src/lib/plantTentEnvironmentRules.ts; src/components/PlantTentEnvironmentPanel.tsx; src/components/PlantStatusStrip.tsx; src/test/plant-environment-simulated-current-reading.test.tsx (new); this file
files_remaining: none planned
blockers: bun install --frozen-lockfile 403s on the Lovable tarball mirror in this cloud box (2026-12-04), so local vitest, typecheck and lint are BLOCKED; CI is the evidence.
open_questions: whether the simulated rows on Vegetation Alpha should be removed from production is Cheek's call (no data change in this slice).
gotchas: Dependency & Security CI (check:deps, dompurify advisory) is red on verdant-grow-diary 440e075d too; not this PR's and not in config/required-status-checks.json. Draft PRs skip ci.yml on pull_request: dispatch ci.yml on the branch (only works once the PR is open). PR #3167 edits Dashboard.tsx and other freshness rules; no file overlap. Do not touch Dashboard.tsx here.
links: RED run https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/47313161555
artifacts: PR checks once opened
reviewer_seat: routine: one Seat A pass (Sour Diesel) at the exact head + green CI; UK Cheese merges.
reviewer_sha: none
session_state: no routines, no paused workflows.
claimed_by: Claude thread session (task u468903a9321babcb8eefcab59210791d), 2026-12-04 10:30 UTC
owner: Claude thread session (task u468903a9321babcb8eefcab59210791d)
last_updated: 2026-12-04 05:02 CT, by Claude thread session (holder)
```
