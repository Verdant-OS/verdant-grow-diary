# VPD-NEWER-BLANK-PAIR-VER-535

```text
TASK VPD-NEWER-BLANK-PAIR-VER-535  priority: P2  status: OPEN
goal: a manual temperature and RH reading with VPD left blank, newer than a stored VPD, shows the VPD calculated from that reading on the Stage VPD card, the Latest Environment panel, the alert path and /tents. The older stored VPD is not shown or graded.
why: VER-535. QA reproduced it on production on 2026-12-03 and 2026-12-04. The Quick Log merge keeps each metric's newest value on its own, so the older stored VPD stays beside the newer pair. Three code paths then preferred any stored VPD. This breaks the sensor truth rule in Sensor Snapshot -> Alert.
fix: one rule in the new pure module src/lib/snapshotVpdPrecedenceRules.ts. storedVpdSupersededByPair is true when temperature and RH share one capture that is strictly newer than the stored VPD's capture (or the stored VPD has no known capture time). snapshotMetricCapturedAt is the per-metric capture time that dashboardStageVpdCardRules used privately; it moved here unchanged. Users: (1) withCaptureDerivedVpd drops a superseded stored VPD and its metric_refs.vpd link, then calculates from the pair (null when it cannot). (2) dashboardStageCardVpd takes the stored branch only when the stored VPD is not superseded. (3) dashboardLatestEnvironmentVpd (new, same file) feeds the Latest Environment VPD tile, labelled "VPD (calculated)" when calculated. (4) Tonight (tonightTentHomeViewModel) dates each snapshot metric by its own capture time, not snapshot ts, and treats a Quick Log manual metric (manual_metric_refs) as a proven manual source, so the /tents canonical VPD is calculated from the newer pair.
branch: posthog-self-driving/fixvpd-calculate-vpd-for-a-newer-blank-c38c3c (name fixed by the PostHog run)
base: verdant-grow-diary at d9ddad6bc
pr: draft from this branch; the PR body carries the head SHA
state: pushed draft
next_action: dispatch ci.yml on the branch (draft PRs skip it), then request one independent exact-head review.
post_merge_check: once live /version.json reports the merged SHA, signed in as the disposable fixture account on the fixture grow: with a stored VPD on Fixture Tent A, log a Quick Log temperature and RH with VPD blank. The Stage VPD card, the Latest Environment VPD tile, the Dashboard header and the /tents card all show the same calculated VPD, and /tents shows no second stored VPD chip. NOT_MEASURED until then.
decisions: (1) Stored VPD wins on an equal capture instant, as Tonight already does for raw rows (#2268). (2) An unknown stored VPD capture time after a merge counts as older: the merge only keeps a base metric when the manual reading did not observe it. (3) When the newer pair cannot be calculated, the alert snapshot has no VPD, not the older stored one. (4) Changes stay out of edge-mirrored files (sensorSnapshot.ts, sensorTruthCanon.ts, sensorTiming.ts).
tried_and_rejected: a fix only in tentsListVpdRules: the /tents VPD comes from Tonight's candidate choice, which dated the older stored VPD by the merged snapshot's newer ts ("Live sensor · 5m ago"), so the fix had to be at that source.
tests: src/test/vpd-newer-blank-vpd-pair.test.ts (new, 8 tests). RED with the three precedence changes reverted and the new module kept: 5 failed, 3 passed. GREEN: 8 passed. No existing test edited.
commands: bunx vitest run src/test/vpd-newer-blank-vpd-pair.test.ts --reporter=dot ; bun run typecheck ; node scripts/verify-edge-shared-in-sync.mjs --check-only
files_touched: src/lib/snapshotVpdPrecedenceRules.ts (new); src/lib/alertSnapshotDerivedVpdRules.ts; src/lib/dashboardStageVpdCardRules.ts; src/lib/tonightTentHomeViewModel.ts; src/pages/Dashboard.tsx (Latest Environment VPD tile only); src/test/vpd-newer-blank-vpd-pair.test.ts (new); this file
files_remaining: none planned
not_in_scope: schema, RLS, auth, edge, migrations; analytics events for VPD display (none exist today).
blockers: none in code; signed-in production check needs the owner-held fixture session
gotchas: open PR #3146 also edits src/pages/Dashboard.tsx (alert save path), not the Latest Environment tile; re-check for a conflict before merge.
reviewer_seat: one eligible independent reviewer at the exact head (not this session)
reviewer_sha: none yet
session_state: PostHog self-driving cloud run; no routines, no paused workflows
claimed_by: Claude (PostHog self-driving run), 2026-12-04 17:30 UTC
owner: Claude (PostHog self-driving run)
last_updated: 2026-12-04 17:30 UTC, by Claude (holder)
```
