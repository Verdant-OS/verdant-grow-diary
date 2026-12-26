# DASHBOARD-QUICKLOG-SAVED-ALERTS-20261202

```text
TASK DASHBOARD-QUICKLOG-SAVED-ALERTS-20261202  priority: P2  status: OPEN
goal: the Dashboard's alert writer saves alerts from a fresh one-capture Quick Log reading, under the same rule as the Alerts page (#3144).
why: Cheek, 2026-12-02: "Open the follow-up" (after yes to "should a Quick Log reading be able to create saved alerts?"). #3144 covers the Alerts page writer only.
fix: new pure withQuickLogAlertEligibility (src/lib/alertsSnapshotQuickLogRules.ts): a merged snapshot whose every value comes from one Quick Log capture becomes alert_persistence_eligible and is attributed to that capture's tent. Dashboard.tsx wraps its LatestSnapshotQuickLogMerge.merge in it. The Alerts rule uses the same helper (a full replacement from another tent is now eligible with that tent, instead of tent null and ineligible).
branch: claude/project-thread-8zmrgw-dashboard-quicklog-alerts (stacked on claude/project-thread-8zmrgw, PR #3144)
base: claude/project-thread-8zmrgw at 4fe17898054077dd9df39c3566469573d426e85f
pr: draft, base branch claude/project-thread-8zmrgw; the PR body carries the head SHA
callers_changed: Dashboard sensorState.snapshot (alert_persistence_eligible and tent_id) feeds usePersistEnvironmentAlerts (Dashboard auto-save), manualAlertTentId (manual save attribution) and resolveSnapshotAlertStage via dashboardHealthSnapshot.tent_id. No Dashboard copy reads eligibility. LatestSnapshotQuickLogMerge, useLatestSensorSnapshotsByTent (tents list) and the diary Quick Log adapter are unchanged.
decisions: no schema, RLS, edge, _shared, auth or billing change. Mixed snapshots stay ineligible. Dedupe is the existing rule-key dedupe (both writers derive identical keys).
tests: src/test/dashboard-quick-log-saved-alerts.test.ts (new, 7): an unsettled manual read (pending, refreshing, paused or failed) never backs a saved alert (fails with the Dashboard hunk set aside), same-instant two-tent save credits the winning tent (Codex on #3144; fails with withQuickLogAlertEligibility set back to timestamp matching), Dashboard wiring pin (fails with the Dashboard hunk set aside), Veg VPD alert from 84°F/40% saved, mixed snapshot blocked (provenance_ineligible), cross-tent attribution, one alert when both writers run (dedupeAgainstOpen empty).
commands: bunx vitest run src/test/dashboard-quick-log-saved-alerts.test.ts src/test/alerts-snapshot-quick-log-merge.test.ts --reporter=dot ; bun run typecheck
gotchas: partial node_modules here (no tsc/eslint/prettier, vitest broken); pure tests run with bun test + shim; typecheck and lint owed to CI.
reviewer_seat: one independent exact-head review (not this session)
claimed_by: Claude (thread for task ueefa0ea), 2026-12-02 02:40 UTC
owner: Claude (thread for task ueefa0ea)
last_updated: 2026-12-02 02:55 UTC, by Claude (holder); merged #3144 at f2cefcd4 (Copilot round 2: shared eligibility rule; Dashboard gates it on a settled manual read)
```
