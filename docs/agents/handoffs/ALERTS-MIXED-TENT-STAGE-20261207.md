# ALERTS-MIXED-TENT-STAGE-20261207

```text
TASK ALERTS-MIXED-TENT-STAGE-20261207  priority: P2  status: OPEN
goal: a reading that names no single tent, in a grow whose tents sit at different stages, is not judged by a seedling band, and a dangerous reading still raises a default alert.
why: Vegetation Alpha was reported flagging 55% RH against the seedling range. Rule 9 then returned null for every disagreement, including a tent still at the creation-default seedling, and a null stage skipped default thresholds, so 40°C / 5% RH / 3.5 kPa saved no alert.
fix: creation-default seedling tents do not vote when another tent has a real stage, so a flower grow with [seedling, flower] or [seedling, veg] stays flower. Real disagreements (flower vs flush, veg vs transition, harvest with [cure, veg]) still resolve no stage. buildEnvironmentAlerts omits a null stage so the stage-agnostic default band catches extremes and does not apply seedling ranges.
branch: claude/project-thread-ic6zvo
base: verdant-grow-diary (current; merged in this change)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3217 (not a draft; gated)
state: review fixes pushed; not a pass at the new head
next_action: after required CI is green at the new head, Seat A and Seat C review that exact SHA, then Cheek's yes. Do not enqueue.
post_merge_check: once live /version.json reports the merged SHA, on the disposable fixture account: a flower grow with a seedling tent and a flower tent, tent-less reading, grades as flower; a grow with veg and flower tents and no targets, tent-less 40°C / 5% RH / 3.5 kPa saves default alerts and the reasons do not say seedling. NOT_MEASURED until then.
decisions: (1) Cheek, 2026-12-08: mixed-stage grows keep safe default alerts, and default-seedling tents do not override the grow's stage. (2) Null stage falls through to DEFAULT_THRESHOLDS (18–30°C, 35–70% RH, 0.6–1.6 kPa), not to the seedling band. (3) Existing open alert rows are not closed or rewritten.
tried_and_rejected: letting the most advanced tent win for a real disagreement (would judge a veg tent by flower bands). Returning null and skipping all alerts (Seat C P2-1: extremes saved nothing).
tests: src/test/alert-stage-resolution.test.ts (modified pin: default-seedling tents; flower-vs-flush; veg-vs-transition; harvest [cure, veg]); src/test/alert-snapshot-stage-scope.test.ts (modified, not new: Vegetation Alpha plus extreme default-alert pin).
red_green: RED before the fix, vitest 4.1.12: 2 failed, 29 passed (P2-1 extremes [], P2-2 flower grow resolved null). GREEN after: those two plus related alert files, 15 files, 222 passed.
commands: bunx vitest run src/test/alert-stage-resolution.test.ts src/test/alert-snapshot-stage-scope.test.ts src/test/environment-alerts-v1.test.ts src/test/environment-alerts-persistence.test.ts src/test/environment-alert-persistence-live-window.test.ts src/test/stage-aware-temp-rh-alerts.test.ts src/test/stage-aware-vpd-alerts.test.ts src/test/alerts-stage-resolution-wiring.test.tsx src/test/alert-stage-plant-consensus.test.tsx src/test/alert-tent-alert-stage-for-view.test.ts src/test/alerts-header-saved-stage-agreement.test.tsx src/test/alerts-context-header-stage-settle.test.tsx src/test/alert-calculated-vpd-from-temp-rh.test.ts src/test/dashboard-environment-alerts.test.ts src/test/manual-sensor-alert-smoke-guard.test.ts --reporter=dot
files_touched: src/lib/alertStageResolution.ts; src/lib/environmentAlerts.ts; src/components/AlertsAutoPersistForGrow.tsx; src/components/AlertsContextHeaderForGrow.tsx; the two tests above; this file
files_remaining: none planned
not_in_scope: migrations (tent default stays seedling); auth; edge; lockfiles; workflows
blockers: none in code
reviewer_seat: Seat A and Seat C, then Cheek's yes. Reviews at 5b36d63b661eef7a5f678524485b4d67195461c6 do not cover the new head.
reviewer_sha: none
session_state: review-fix commit on the existing PR branch; no routines; no paused workflows
claimed_by: Claude (thread session), 2026-12-07 20:20 UTC
owner: Claude (thread session)
last_updated: 2026-12-08 09:00 UTC, by Grok (review fixes)
```
