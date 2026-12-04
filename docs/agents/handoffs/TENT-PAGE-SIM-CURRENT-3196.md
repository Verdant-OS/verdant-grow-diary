# TENT-PAGE-SIM-CURRENT-3196

```text
TASK TENT-PAGE-SIM-CURRENT-3196  priority: P2  status: OPEN
goal: a simulated (sim), demo or unknown-source sensor row never stands as the tent page's current reading; Latest readings, the Environment section and the Sensor Snapshot card fall back to the latest non-simulated capture, as the plant page and Dashboard do since #3171.
why: issue #3196. Blue Dream (QA) on prod at ff464222, 2026-12-04 3:09 PM CT, QA Test tent bf057c45: seeded source=sim rows (24.0 C at 2:50 PM and 12:50 PM CT) showed as current on the tent page ("AIR 75.2 F · Simulated", "Source: Simulated", Sensor Snapshot "Air temperature INVALID 75.2 F") while the plant page and Dashboard fell back to the manual 10:22 AM capture. Code trace: TentDetail built its header snapshot (buildTentSensorHeaderView) from every row useSensorReadings returned, and EcowittTentSnapshotV0Card fed every row to its view model; neither applied the Dashboard source policy.
branch: claude/project-thread-rgmlqx
base: verdant-grow-diary at ff464222acb7592cfcfc333dff04996323ae7626 (#3184)
checkout: git fetch origin claude/project-thread-rgmlqx verdant-grow-diary && git switch claude/project-thread-rgmlqx
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3200 (opened as a draft; marked ready from cheekhimself 2026-12-04 21:33 UTC)
head_sha: RED probe 928f7f08c0d659c3b1d1f86f7f8bca69183aa4bc (remote, observed 2026-12-04 21:22 UTC). The fix commit follows it; the PR body records the full SHA of the head the reviews must cover.
state: RED proven at 928f7f08 (CI run 47428145960: shard 17/32 3 failed, tent-detail-simulated-current-reading.test.tsx, Latest readings showed "Air 86.0 F" for the sim row and the header said "Simulated" where CSV import was expected; shard 18/32 2 failed, ecowitt-tent-snapshot-v0-simulated-current.test.tsx, the card showed 86.0 F). Wiring commit pushed after it.
current_step: required CI at the head, then Seat A and Seat C at that exact head
next_action: confirm the RED shard failures at the RED commit and the 35 required checks green at the head; route Seat A and Seat C (Cheek relays the copy-paste block); Cheek's own-words yes naming the PR and full SHA; UK Cheese merges.
post_merge_check: once live /version.json reports the merged SHA, read only, signed in as the QA account: QA Test's tent page Latest readings, Environment header and truth strip, and Sensor Snapshot card show the manual 10:22 AM capture (75.0 F / 80 %), never the 2:50 PM sim row; the plant page and Dashboard still agree. No writes. NOT_MEASURED until then.
active_writer: Claude thread session (task u72ec49e109348f13e48e0b85593313c2)
decisions: (1) One shared source policy: new pure selectCurrentStateSourceRows in src/lib/dashboardSensorEvidenceRules.ts reuses the Dashboard's DASHBOARD_TELEMETRY_SOURCES (live, pi_bridge, manual, csv) and the shared diagnostic fence, so sim, demo and unknown-source rows are dropped exactly as selectDashboardSensorEvidenceRows drops them for #3171's plant page and Dashboard. (2) It differs from that selector in one way, on purpose: a quality-flagged row and an explicit stale/invalid source stay. The tent page labels a rejected capture ("VPD invalid", locked src/test/tent-detail-vpd-fallback-freshness.test.tsx, Codex P1 on #2437: "never silently dropped"); dropping flagged rows would remove that label. (3) TentDetail uses the filtered rows for the header snapshot and the three helpers keyed to that capture (withMetricDeviceIds, tentDetailVpdRowUntrusted, tentDetailCaptureClimate). The chart, Tonight (already filtered), manual change context and history lists keep every row. (4) EcowittTentSnapshotV0Card filters its sensor rows before the view model, so the 24h sparkline loses sim points too; the custom-upload station mount keeps the raw rows. (5) No change to buildTentSensorHeaderView or the V0 view model, so their unit tests are untouched.
tried_and_rejected: selectDashboardSensorEvidenceRows as is (decision 2); filtering inside buildTentSensorHeaderView (its comment and unit tests keep unknown sources for mixed-group labeling, and the Tents list shares it).
commands: bunx vitest run src/test/tent-current-state-source-rows.test.ts src/test/tent-detail-simulated-current-reading.test.tsx src/test/ecowitt-tent-snapshot-v0-simulated-current.test.tsx src/test/tent-detail-vpd-fallback-freshness.test.tsx src/test/tent-detail-snapshot-aging.test.tsx --reporter=dot ; bun run typecheck ; bun run lint
files_touched: src/lib/dashboardSensorEvidenceRules.ts; src/pages/TentDetail.tsx; src/components/EcowittTentSnapshotV0Card.tsx; src/test/tent-current-state-source-rows.test.ts (new); src/test/tent-detail-simulated-current-reading.test.tsx (new); src/test/ecowitt-tent-snapshot-v0-simulated-current.test.tsx (new); this file
files_remaining: none planned
blockers: bun install --frozen-lockfile 403s on the Lovable tarball mirror in this cloud box (2026-12-04), so local vitest, typecheck and lint are BLOCKED; CI is the evidence.
open_questions: the issue's suspected plant-card value on the tent page ("T 75.2 F · Manual reading") is not traced in this slice; recheck after the fix is live. Home Assistant, ESPHome and webhook sources stay off the current reading here as on the Dashboard; widening that list is Matthew's call.
gotchas: no existing test file edited (no [UNLOCK] needed). Nearby open work: #3188 (blank-VPD, tonightTentHomeViewModel.ts) and #3146 (Dashboard.tsx); no file overlap.
reviewer_seat: Seat A and Seat C at the exact head (Cheek relays); then Cheek's own-words yes naming the PR and SHA; UK Cheese merges.
reviewer_sha: none yet
session_state: no routines, no paused workflows.
claimed_by: Claude thread session (task u72ec49e109348f13e48e0b85593313c2), 2026-12-04 21:40 UTC
owner: Claude thread session (task u72ec49e109348f13e48e0b85593313c2)
last_updated: 2026-12-04 15:40 CT, by Claude thread session (holder)
```
