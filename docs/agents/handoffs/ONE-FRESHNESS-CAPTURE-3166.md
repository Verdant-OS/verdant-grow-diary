# ONE-FRESHNESS-CAPTURE-3166

```text
TASK ONE-FRESHNESS-CAPTURE-3166  priority: P2  status: OPEN
goal: each environment capture shows one freshness state on the tents list, the tent Environment block, and the Dashboard header and strip.
why: issue #3166, follow-up to merged #3135. The list card kept an older sensor cohort beside a newer Quick Log capture. The tent Environment header stayed on that older cohort while the truth strip showed the newer capture. The Dashboard chart badge and strip badge read different series.
fix: CaptureFreshness (src/lib/captureFreshnessRules.ts) is the shared newest-capture and stale decision. tentsListCanonicalVpd carries sameCaptureClimate when the diary snapshot is a newer temperature and RH pair. buildTentSnapshotView adopts those rows. The tent Environment header uses environmentHeader when both climate metrics are that capture. Both Dashboard badges use newestReading. The stage card's stale flags call CaptureFreshness.stale.
branch: cursor/one-freshness-capture-335a
base: verdant-grow-diary
pr: see PR head
state: tests green locally; required CI: see PR checks at head
next_action: seat review at PR head. Do not merge.
post_merge_check: once live /version.json reports the merged SHA, signed in, the QA tent list card, tent Environment block, and Dashboard header and strip each show one freshness state for the Dec 3 capture. NOT_MEASURED until then.
decisions: adoption is optional and only when the snapshot climate is strictly newer, so older fixtures keep the stored cohort. Sensor-only tent headers stay on buildTentSensorHeaderView.
tried_and_rejected: changing the locked tents-list row ternary. The adoption happens inside buildTentSnapshotView.
tests: src/test/one-capture-freshness-3166.test.ts (new). RED before the helper existed: the file failed to import, 0 tests ran. With the fix, 3 pass.
pins renegotiated: none. No existing test file edited.
commands: bunx vitest run src/test/one-capture-freshness-3166.test.ts --reporter=verbose ; bun run typecheck
files_touched: src/lib/captureFreshnessRules.ts; src/lib/tentsListVpdRules.ts; src/lib/dashboardEnvironmentSnapshotViewModel.ts; src/lib/dashboardStageVpdCardRules.ts; src/pages/Dashboard.tsx; src/pages/TentDetail.tsx; src/test/one-capture-freshness-3166.test.ts; docs/agents/handoffs/VPD-ONE-CAPTURE-FRESHNESS-3134.md; this file
files_remaining: none planned
not_in_scope: migrations, auth, edge functions, CI workflows, lockfiles, billing, existing tests under src/test
blockers: signed-in production screenshots need the owner session
gotchas: scorer-locked tests must stay byte-identical
reviewer_seat: not requested by this run
reviewer_sha: see PR head
session_state: cloud agent, no routines
claimed_by: Grok, 2026-12-03
owner: Grok
last_updated: 2026-12-03, by Grok
resume here: PR against verdant-grow-diary, Fixes #3166
```
