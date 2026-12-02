# ALERTS-QUICKLOG-SNAPSHOT-20261202

```text
TASK ALERTS-QUICKLOG-SNAPSHOT-20261202  priority: P2  status: OPEN
goal: the Alerts page and its alert writer read the latest snapshot with fresh Quick Log manual readings merged in, the same way the Dashboard does (#2821).
why: QA round 1 on b8580e3a (2026-12-02): after a Quick Log 84°F / 40% reading the Dashboard and tent page showed it, but the Alerts page said "No snapshot available" two minutes later. AlertsAutoPersistForGrow, AlertsContextHeaderForGrow and AlertsEmptyStateSnapshotCta called useLatestSensorSnapshot directly; Quick Log snapshots live on grow_events/environment_events and are not in that read.
fix: new pure mergeAlertsSnapshotWithQuickLogManuals (src/lib/alertsSnapshotQuickLogRules.ts) applies LatestSnapshotQuickLogMerge only to a completed (status ok) read, as the Dashboard does. New hook useAlertsLatestSensorSnapshot wraps useLatestSensorSnapshot + useSensorsQuickLogManualReadings (no timer of its own: alerts-context-idle-aging pins one shared Alerts timer). The three Alerts components call it.
branch: claude/project-thread-8zmrgw
base: verdant-grow-diary at b8580e3a05c0 (#3140)
pr: draft from this branch; the PR body carries the head SHA
state: pushed draft
decisions: (1) Provenance unchanged: a winning Quick Log metric makes the snapshot source manual with alert_persistence_eligible false, so a Quick Log value still cannot create a saved alert (snapshotPersistenceBlockReason "provenance_ineligible"). Whether Quick Log readings should create saved alerts is Cheek's decision, asked separately; this PR does not change it. (2) No Edge, supabase/, _shared, schema, RLS or auth change.
not_in_scope: persisting alerts from Quick Log readings; PR #3135 (Dashboard notebook card and environment strip VPD, other owner); tent sensor strip desktop layout (#3131 design).
tests: src/test/alerts-snapshot-quick-log-merge.test.ts (new, 7, pure); src/test/alerts-page-quick-log-snapshot.test.tsx (new, 2, render; CI only here).
pins renegotiated: 10 Alerts render tests gain a no-manuals mock of useSensorsQuickLogManualReadings, no assertion changed. Unlocked with scripts/scorer-lock.mjs.
commands: bunx vitest run src/test/alerts-snapshot-quick-log-merge.test.ts src/test/alerts-page-quick-log-snapshot.test.tsx --reporter=dot ; bun run typecheck
gotchas: this cloud box has a partial node_modules (no tsc, eslint, prettier, working vitest); pure tests were run with bun test plus a vitest shim. Typecheck, lint and .tsx tests are owed to CI.
post_merge_check: once live /version.json reports the merged SHA, signed in on the test account: save a Quick Log 84°F / 40% on Fixture Tent A, open /alerts within 15 minutes; the empty state names Quick Log evidence instead of "No snapshot available". NOT_MEASURED until then.
reviewer_seat: one independent exact-head review (not this session)
reviewer_sha: none yet
claimed_by: Claude (thread for task ueefa0ea), 2026-12-02 02:20 UTC
owner: Claude (thread for task ueefa0ea)
last_updated: 2026-12-02 02:20 UTC, by Claude (holder)
```
