# ALERTS-QUICKLOG-SNAPSHOT-20261202

```text
TASK ALERTS-QUICKLOG-SNAPSHOT-20261202  priority: P2  status: OPEN
goal: the Alerts page and its alert writer read the latest snapshot with fresh Quick Log manual readings merged in, the same way the Dashboard does (#2821).
why: QA round 1 on b8580e3a (2026-12-02): after a Quick Log 84°F / 40% reading the Dashboard and tent page showed it, but the Alerts page said "No snapshot available" two minutes later. AlertsAutoPersistForGrow, AlertsContextHeaderForGrow and AlertsEmptyStateSnapshotCta called useLatestSensorSnapshot directly; Quick Log snapshots live on grow_events/environment_events and are not in that read.
fix: new pure mergeAlertsSnapshotWithQuickLogManuals (src/lib/alertsSnapshotQuickLogRules.ts) applies LatestSnapshotQuickLogMerge only to a completed (status ok) read, as the Dashboard does. New hook useAlertsLatestSensorSnapshot wraps useLatestSensorSnapshot + useSensorsQuickLogManualReadings (no timer of its own: alerts-context-idle-aging pins one shared Alerts timer). The three Alerts components call it.
branch: claude/project-thread-8zmrgw
base: verdant-grow-diary at b8580e3a05c0 (#3140)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3144 (draft)
head_observed: 0fc4a29dd1233a1241910780c7ff666240e48ee1 at 2026-12-02 02:22 UTC (remote); the commit adding this line moves it, see the PR body for the current head
state: pushed draft
decisions: (1) Cheek, 2026-12-02 ("yes" to the coordinator's question "should a Quick Log reading be able to create saved alerts?"): on the Alerts path, a merged snapshot whose every value comes from ONE Quick Log capture (singleQuickLogCapture) is made alert_persistence_eligible true, so the usual manual gate (source, quality, live window) decides. A snapshot that mixes older sensor or diary values, or manual values from different saves, stays ineligible (its single ts would date older values as new). LatestSnapshotQuickLogMerge itself is unchanged, so the Dashboard writer still never saves from a Quick Log reading. (2) No Edge, supabase/, _shared, schema, RLS or auth change.
copilot_round_2 (review on e6828da1, fixed 2026-12-02): the eligibility rule moved into exported withQuickLogAlertEligibility (one winning READING for every manual metric, via winningQuickLogReadings); it credits a full replacement from another tent to that tent, drops the replaced base's diary_evidence_ref and device_id, and refuses two tents' or two saves' readings sharing a capture time. A failed Quick Log read now always reports failed (hook: manualsFailed = isError); its cached readings show but never back a saved alert. The fetchStatus finding was already fixed in 74f8a30d.
codex_round_1 (review on 659ee762, three P2s, all fixed 2026-12-02): (a) the cross-tent tent clear now uses the readings the merge actually took per metric (winningQuickLogTents), not every reading sharing a capture time; (b) the hook folds the Quick Log read's own refetch (fetchStatus fetching or paused) into isFetching/isPaused via withQuickLogReadFlags, so the writer waits for both reads; (c) with sensor evidence present, Quick Log captures older than that evidence are left out of the Alerts merge (manualsNotOlderThanSensorEvidence), so an old manual value cannot turn a current live snapshot manual and ineligible. Side note, not fixed here: the Dashboard's display merge (#2821) still lets an old manual fill a metric a live read lacks.
copilot_round_1 (review on 1ad114a2): timer fixed at 0fc4a29d; memo now keys on the base read's fields and a stable tent scope (the presentation clock re-fires on snapshot identity); a first-load Quick Log read reports loading; a manual winner from another tent clears tent_id.
not_in_scope: the Dashboard alert writer saving from Quick Log readings (shared merge class, other consumers); PR #3135 (Dashboard notebook card and environment strip VPD, other owner); tent sensor strip desktop layout (#3131 design).
tests: src/test/alerts-snapshot-quick-log-merge.test.ts (new, 21, pure; the 3 Codex-finding tests fail 3/17 with their fixes set aside; the 4 Copilot round-2 tests fail 4/21 with that fix set aside; the loading, two-tent and saved-alert tests fail with their fixes set aside); src/test/alerts-page-quick-log-snapshot.test.tsx (new, 2, render; CI only here).
pins renegotiated: 10 Alerts render tests gain a no-manuals mock of useSensorsQuickLogManualReadings, no assertion changed. Unlocked with scripts/scorer-lock.mjs.
commands: bunx vitest run src/test/alerts-snapshot-quick-log-merge.test.ts src/test/alerts-page-quick-log-snapshot.test.tsx --reporter=dot ; bun run typecheck
gotchas: this cloud box has a partial node_modules (no tsc, eslint, prettier, working vitest); pure tests were run with bun test plus a vitest shim. Typecheck, lint and .tsx tests are owed to CI.
post_merge_check: once live /version.json reports the merged SHA, signed in on the test account: save a Quick Log 84°F / 40% on Fixture Tent A, open /alerts within 15 minutes; the empty state names Quick Log evidence instead of "No snapshot available". NOT_MEASURED until then.
reviewer_seat: one independent exact-head review (not this session)
reviewer_sha: none yet
claimed_by: Claude (thread for task ueefa0ea), 2026-12-02 02:20 UTC
owner: Claude (thread for task ueefa0ea)
last_updated: 2026-12-02 02:50 UTC, by Claude (holder)
```
