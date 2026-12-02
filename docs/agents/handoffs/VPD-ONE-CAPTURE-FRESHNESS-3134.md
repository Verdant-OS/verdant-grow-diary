# VPD-ONE-CAPTURE-FRESHNESS-3134

```text
TASK VPD-ONE-CAPTURE-FRESHNESS-3134  priority: P2  status: OPEN
goal: after a fresh Quick Log temperature and RH with VPD left blank, the Dashboard and the /tents list show one VPD and one fresh label for that capture.
why: issue #3134 (QA smoke of #3122 on production, test account). The field notebook card said VPD "Missing", the Dashboard tent panel said "Stale · Manual reading · 29d ago" (the VPD of a 29-day-old capture with the same 77°F / 55%), and the /tents card showed a second, calculated VPD labelled "Stale". The tent page and the plant page were already correct.
fix: (1) Dashboard tentPanelSnapshotView passes snapRows (sensor evidence rows plus this tent's Quick Log manual rows, the rows the panel shows) to tentsListCanonicalVpd, not the sensor rows alone. The fresh pair then is the cohort's own capture, so the panel grades its calculated VPD as ok and the notebook card gets the VPD slot. (2) The Stage VPD card reads dashboardAlertSnapshot (withCaptureDerivedVpd, #3124) instead of the stored snapshot VPD. (3) tentsListCalculatedVpd returns null unless the view's VPD is the latest cohort's own stored reading (cohortVpdProvenance set), so no companion sits beside a VPD from another capture.
branch: posthog-self-driving/fixvpd-one-vpd-and-freshness-label-per-298b4c (name fixed by the PostHog run)
base: verdant-grow-diary at 0ab8c041bc5a5c470409b9b3262592676b01801a
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3135 (ready for review; head 224d829c0743b815a7b84971d1c860d3abc1af42 before the Dec 2 fix-forward; the PR body carries the current head)
state: pushed, ready for review. VReviewer APPROVED 224d829c; Seat A PASS-with-P2 (0/2/1) at 224d829c. Dec 2 fix-forward (Cheek-approved Dec 1, 8:30 PM CT) corrected the PR body's RED count and this entry, and pinned the Stage VPD card source (P3) at d98cc5f1. Dec 2 second push (Cheek: "Fix them now") fixes Copilot's four medium findings at d98cc5f1: tents companion keys on capture identity (cohortVpdCapture); Stage card VPD behind Tonight's fences (rejected row, mixed sources, two devices) and dated by its own T/RH capture (dashboardStageCardVpd).
next_action: required CI green at the fix-forward head, then Seat A and Seat C at that head, then Cheek's gated yes naming the PR and SHA; UK Cheese merges.
post_merge_check: once live /version.json reports the merged SHA, signed in as the disposable fixture account, read only: after a Quick Log 77°F / 55% with VPD blank on Fixture Tent A, the Dashboard field notebook VPD tile, the Dashboard tent panel VPD and the /tents card each show one 1.43 kPa with no Stale label. NOT_MEASURED until then.
decisions: (1) Canonical rows = snapRows, not sensor rows plus raw Quick Log rows: snapRows already drops invalid Quick Log captures and shadows a same-instant sensor row, so the VPD reads exactly the capture the panel shows. (2) The stored 1.10 beside a calculated 1.43 on one older capture stays (Matthew's "Both, labelled", #3006). (3) No Edge, supabase/ or schema change.
tried_and_rejected: a rendered Dashboard regression test (the existing harness mocks about 60 modules); the fence pin plus a pure composition test cover the wiring instead.
tests: src/test/vpd-one-capture-freshness.test.tsx (new, 4 tests). RED at base: the 2 tents-list tests fail (the companion renders); the 2 Dashboard tests fail when the canonical reads the sensor rows alone (VPD stale, stored; no notebook VPD slot). The fence pin in dashboard-sensor-provenance-fence fails at base. All pass with the fix.
pins renegotiated: dashboard-sensor-provenance-fence.test.ts (tentRows pin now pins the canonical call on snapRows); tents-list-stored-and-calculated-vpd.test.tsx (two hand-built views gain cohortVpdProvenance). Unlocked with scripts/scorer-lock.mjs.
commands: bunx vitest run src/test/vpd-one-capture-freshness.test.tsx src/test/dashboard-sensor-provenance-fence.test.ts src/test/tents-list-stored-and-calculated-vpd.test.tsx --reporter=dot ; bun run typecheck
files_touched: src/pages/Dashboard.tsx; src/lib/tentsListVpdRules.ts; src/test/vpd-one-capture-freshness.test.tsx (new); src/test/dashboard-sensor-provenance-fence.test.ts; src/test/tents-list-stored-and-calculated-vpd.test.tsx; this file
files_remaining: none planned
not_in_scope: plant page Recent sensor readings showing no VPD on the new row (#3134 item 4); Quick Log and Timeline not showing a computed VPD; the Latest Environment card's stored-VPD cell.
blockers: none in code
gotchas: in this cloud box bun was not preinstalled; installing bun and running bun install --frozen-lockfile worked on 2026-11-29.
reviewer_seat: one independent exact-head review (not this session)
reviewer_sha: 224d829c0743b815a7b84971d1c860d3abc1af42 (VReviewer APPROVED; Seat A PASS-with-P2 0/2/1). Both lapse at the fix-forward heads; the newest head needs Seat A and Seat C.
session_state: PostHog self-driving cloud run; no routines, no paused workflows
claimed_by: Claude (PostHog self-driving run), 2026-11-29 15:20 UTC
owner: Claude (PostHog self-driving run)
last_updated: 2026-11-29 15:20 UTC, by Claude (holder)
```
