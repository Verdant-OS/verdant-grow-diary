# ALERTS-MIXED-TENT-STAGE-20261207

```text
TASK ALERTS-MIXED-TENT-STAGE-20261207  priority: P2  status: OPEN
goal: a reading that names no single tent, in a grow whose tents sit at different stages, is not judged by one tent's band, and a dangerous reading still raises a default alert.
why: Vegetation Alpha was reported flagging 55% RH against the seedling range. Rule 9 then returned null for every disagreement, and a null stage skipped default thresholds, so 40°C / 5% RH / 3.5 kPa saved no alert.
fix: every recognized tent stage votes, including seedling. tents.stage is NOT NULL DEFAULT 'seedling' and Edit Tent lets a grower choose Seedling, so a stored seedling is not dropped. A flower grow with [seedling, flower] or a seedling grow with [Veg, Seedling] resolves no stage. Tents that all say seedling keep seedling. Real disagreements (flower vs flush, veg vs transition, harvest with [cure, veg]) still resolve no stage. buildEnvironmentAlerts omits a null or blank stage so the stage-agnostic default band catches extremes. That omit applies to every caller of buildEnvironmentAlerts, including persist and Dashboard, not only the Alerts page. An unrecognized non-blank stage is still passed through and produces no default-band alerts (not a one-line change).
branch: claude/project-thread-ic6zvo
base: verdant-grow-diary (current; merged in the previous review-fix commit)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3217 (not a draft; gated)
state: review fixes in this commit; not a pass at the new head
next_action: after required CI is green at the new head, Seat A and Seat C review that exact SHA, then Cheek's yes. Do not enqueue.
post_merge_check: once live /version.json reports the merged SHA, on the disposable fixture account: a flower grow with a seedling tent and a flower tent, tent-less reading, resolves no stage and a 40°C / 5% RH / 3.5 kPa reading saves default alerts whose reasons do not say seedling or flower; an all-seedling grow stays seedling. NOT_MEASURED until then.
decisions: (1) Cheek, 2026-12-08, reversing the earlier seedling-exclusion: seedling tents keep their stage vote; a mixed grow falls back to the safe default ranges. (2) Null or blank stage falls through to DEFAULT_THRESHOLDS (18–30°C, 35–70% RH, 0.6–1.6 kPa) for every caller with an unknown stage. (3) Existing open alert rows are not closed or rewritten. (4) An unrecognized non-blank stage stays explicit.
tried_and_rejected: most-advanced tent wins only when the voting tents agree, or when the harvest cap leaves one side. A real disagreement returns null, not the most advanced tent (that would judge a veg tent by flower bands, and would treat a chosen Seedling tent as if it had not voted). Returning null and skipping all alerts (Seat C P2-1: extremes saved nothing). Dropping seedling tents (Seat A and Copilot at e08b4c28: a stored seedling cannot be told from a chosen Seedling).
tests: src/test/alert-stage-resolution.test.ts (modified: mixed [seedling, flower] and [Veg, Seedling] resolve null; all-seedling stays seedling; flower-vs-flush; veg-vs-transition; harvest [cure, veg]); src/test/alert-snapshot-stage-scope.test.ts (modified, not new: Vegetation Alpha no-tent resolves null; flower plus [seedling, flower] uses the default band; extreme probes; VPD 0.5; blank stage).
red_green: remeasured the e08b4c28 pins against the 5b36d63b resolver and environmentAlerts, vitest 4.1.12: 4 failed, 27 passed (same count on that base behavior). This round, before the vote restore: flower [seedling, flower] expected null and got flower; [Veg, Seedling] expected null and got Veg. Mutants, each restored before commit: VPD min 0.6→0.4, 1 failed (0.5 kPa produced no alert); blank stage treated as explicit, 1 failed; all-seedling forced to null, 1 failed (the all-seedling pin; the rest of that file stayed green). GREEN after restore on the two files: 34 passed.
commands: bunx vitest run src/test/alert-stage-resolution.test.ts src/test/alert-snapshot-stage-scope.test.ts src/test/environment-alerts-v1.test.ts src/test/environment-alerts-persistence.test.ts src/test/environment-alert-persistence-live-window.test.ts src/test/stage-aware-temp-rh-alerts.test.ts src/test/stage-aware-vpd-alerts.test.ts src/test/alerts-stage-resolution-wiring.test.tsx src/test/alert-stage-plant-consensus.test.tsx src/test/alert-tent-alert-stage-for-view.test.ts src/test/alerts-header-saved-stage-agreement.test.tsx src/test/alerts-context-header-stage-settle.test.tsx src/test/alert-calculated-vpd-from-temp-rh.test.ts src/test/dashboard-environment-alerts.test.ts src/test/manual-sensor-alert-smoke-guard.test.ts --reporter=dot
scorer: node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary exits 2 because the two locked test files are modified. Exit 0 only with a local unlock.
files_touched: src/lib/alertStageResolution.ts; src/lib/environmentAlerts.ts (comments only this round); src/components/AlertsAutoPersistForGrow.tsx; src/components/AlertsContextHeaderForGrow.tsx; the two tests above; this file
files_remaining: none planned
not_in_scope: migrations (tent default stays seedling); auth; edge; lockfiles; workflows; unrecognized non-blank stage (left as zero default-band alerts)
blockers: none in code
reviewer_seat: Seat A and Seat C, then Cheek's yes. Reviews at e08b4c28089c14d6f86b6a1a7450a0b6ca58b032 do not cover the new head.
reviewer_sha: none
session_state: review-fix commit on the existing PR branch; no routines; no paused workflows
claimed_by: Claude (thread session), 2026-12-07 20:20 UTC
owner: Claude (thread session)
last_updated: 2026-12-08 09:50 UTC, by Grok (seedling vote restored)
```
