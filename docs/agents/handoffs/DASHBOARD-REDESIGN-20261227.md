# DASHBOARD-REDESIGN-20261227

```text
TASK DASHBOARD-REDESIGN-20261227  priority: other  status: OPEN
goal: Rebuild the signed-in Dashboard to the approved prototype while keeping every existing feature and saving logs persistently to the tent on screen.
why: Matthew, 2026-12-27 17:06 CT: "I love it lets push to build". The attached brief is the active build instruction. Merge, deploy, publish, production, billing, and real data are not granted.
branch: cursor/dashboard-redesign-0e04
base: verdant-grow-diary at 805ca5d304adb49f6b318925393d563be164be82
checkout: git fetch origin cursor/dashboard-redesign-0e04 verdant-grow-diary && git switch cursor/dashboard-redesign-0e04 && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA" && git merge origin/verdant-grow-diary
pr: #3323 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3323)
head_sha: e0a0467318eef7722f33524ae8b1040c2d9432dc at 2026-12-27 23:48 UTC; this handoff update moves the head
state: ready for review; not a draft
current_step: pull request is ready for review; do not convert it back to draft
next_action: git fetch origin cursor/dashboard-redesign-0e04 && git rev-parse origin/cursor/dashboard-redesign-0e04
post_merge_check: NOT_APPLICABLE until merge is granted. After a granted merge and publish, open the signed-in Dashboard on a phone-width viewport and confirm the log bar sits on the bottom nav with no gap, a saved note appears in Recent logs, and the confirmation does not cover that note.
active_writer: Cursor cloud agent bc-069848b7-2389-591e-b2d7-ae4c6d100e04, 2026-12-27
decisions:
- Grow / Timeline / Library sit at the top of the redesign on every viewport. MobileNav stays Tent / Log / Timeline / More so locked mobile-nav tests and the overflow e2e still see the existing Log control. Library lists the current MobileNav primary and more destinations.
- Notes and water save through buildQuickLogV2SavePayload and useQuickLogV2Save, with verifyPersistedNote on notes. Feed, photo, and More open the existing Quick Log paths. Undo is omitted: the repo has no general diary-entry undo, and this slice adds no delete path.
- The phone log bar bottom matches MobileNav's top, including safe-area and the analytics consent offset. An opaque seal sits behind the nav. The save confirmation sits at the top of the redesign so it does not cover Recent logs.
- Existing Dashboard sections stay in the DOM below the redesign so locked dashboard tests keep their strings and order.
- Symptom check opens the existing issue_observation form. There is no separate symptom activity id.
tried_and_rejected:
- Replacing MobileNav with Grow / Timeline / Library: locked mobile-nav tests and dashboard-mobile-overflow require the current Log control.
- Leaving the redesign below Field Notebook: the approved first screen never appeared.
- Reading readDashboardRecent through a static import: locked dashboard tests mock that module without the export and threw.
commands: bunx vitest run src/test/dashboard-redesign-rules.test.ts src/test/dashboard-redesign-surface.test.tsx src/test/dashboard-redesign-persistence.test.tsx --reporter=dot ; bunx vitest run src/test/*dashboard* src/test/*field-notebook* src/test/*mobile-nav* src/test/*quick-log* --reporter=dot ; bun run typecheck ; bun run lint ; node scripts/scorer-lock.mjs --report --strict --base 805ca5d304adb49f6b318925393d563be164be82 ; E2E_BASE_URL=http://127.0.0.1:8080 bunx playwright test --project=chromium-mocked e2e/dashboard-mobile-overflow.spec.ts
files_touched: src/pages/Dashboard.tsx; src/styles.css; src/components/DashboardRedesignMount.tsx; src/components/DashboardRedesignSurface.tsx; src/constants/dashboardRedesignCopy.ts; src/lib/dashboardRedesignRules.ts; src/test/dashboard-redesign-rules.test.ts; src/test/dashboard-redesign-surface.test.tsx; src/test/dashboard-redesign-persistence.test.tsx; docs/agents/handoffs/DASHBOARD-REDESIGN-20261227.md
files_remaining: none for this slice
blockers: Aikido scan needs sign-in. Real phone keyboard is NOT_MEASURED. Authenticated production e2e is BLOCKED without owner credentials.
open_questions: none
gotchas:
- Do not edit locked tests. Do not commit the uploaded prototype or screenshots.
- bun run build fails stamp_dirty on a dirty tree. Commit first.
- GitHub comments need Matthew's approval, so this handoff lives in the repo and the pull request body.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3323
artifacts: local screenshots under /opt/cursor/artifacts are browser emulation, not committed
reviewer_seat: unassigned
reviewer_sha: none
session_state: cloud agent bc-069848b7-2389-591e-b2d7-ae4c6d100e04; no routines; do not mark ready, queue, merge, deploy, or publish
claimed_by: Cursor cloud agent, 2026-12-27 23:47 UTC
owner: Cursor cloud agent for this slice
last_updated: 2026-12-27 17:47 CT, by Cursor cloud agent
```

## Dated correction — 2026-12-27 20:04 CT

The block above is the original handoff. It is stale. This correction records the later unlock and the replacement layout. Do not treat the original `head_sha`, MobileNav decision, or "sections stay below the redesign" line as current.

```text
TASK DASHBOARD-REDESIGN-20261227  priority: other  status: OPEN
correction_of: the 2026-12-27 17:47 CT block above
branch: cursor/dashboard-redesign-0e04
base: verdant-grow-diary at 805ca5d304adb49f6b318925393d563be164be82
pr: #3323 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3323)
implementation_sha: 2dff41f877091afca55c03046a5c4c03fc4bd16f
head_sha: 0a8254377f5290ca8b23c93cdd1742669371d65d observed on origin/cursor/dashboard-redesign-0e04 at 2026-12-28 02:05 UTC. The follow-up commit that records this SHA is the head named in the pull request body.
prior_pushed_sha: 9447fff896be9f9e6669c7fa639a68cbfeace188 observed on origin at 2026-12-28 02:05 UTC
prior_remote_sha_verified: 128bfa0461616ca44256ffdeb44a453ea84d8790 before the push that produced 9447fff896be9f9e6669c7fa639a68cbfeace188
state: draft; do not mark ready, queue, merge, deploy, or publish
unlock: Matthew, 2026-12-27 5:52 PM CT, unlocked 31 named test files for PR #3323 at 128bfa0461616ca44256ffdeb44a453ea84d8790 only to match the prototype while preserving existing feature coverage. No merge or deploy.
decisions:
- The signed-in Dashboard first screen is the redesign: tent tabs, tent name, Needs attention, Tent readings, Plants, then closed deeper rows. The old dashboard header is not repeated above it.
- Phone bottom navigation is Grow / Timeline / Library. Desktop shows those three at the top of the redesign. Library keeps Log and the other previous destinations reachable.
- Logs save to the tent or plant on screen through buildQuickLogV2SavePayload and useQuickLogV2Save. Undo stays omitted.
- The phone log bar sits on the bottom navigation with the gap seal. The save confirmation sits at the top of the redesign so it does not cover Recent logs.
- Locked tests outside the 31 still require the previous Dashboard sections and several mounted behaviors. Those sections stay inside the closed row "Setup, checks, and other tools" (data-testid dashboard-existing-features). They are not deleted. Files that still force that mounted body include src/test/dashboard-tent-future-skew-rendered.test.tsx, src/test/dashboard-alert-persistence-plant-read.test.tsx, and src/test/dashboard-grow-only-rendered.test.tsx. Those files were not edited.
- Recent logs stay open because the locked redesign surface test requires them visible. The save button stays "Save to <destination>" for the same locked test.
edited_unlocked_tests: e2e/core-link-form-census.spec.ts, e2e/dashboard-mobile-label-fab-2740.spec.ts, e2e/dashboard-mobile-overflow.spec.ts, e2e/mobile-horizontal-overflow-2203.spec.ts, e2e/ui-overhaul-responsive.spec.ts, src/test/daily-grow-check.test.ts, src/test/dashboard-grow-data-boundary.test.tsx, src/test/dashboard-strip-manual-history-read-state.test.tsx, src/test/labs-breeding-growid-render.test.tsx, src/test/labs-pheno-growid-render.test.tsx, src/test/mobile-nav.test.tsx, src/test/mobile-shell-consent-banner-clearance.test.tsx, src/test/mobile-tent-nav-rules.test.tsx, src/test/tonight-tent-mobile-primary-nav.test.tsx
unlocked_and_left_unchanged: src/test/dashboard-mobile-density-section-headings.test.ts, src/test/dashboard-single-log-entry.test.tsx, src/test/dashboard-grow-scoped-cta-render.test.tsx, src/test/dashboard-diary-evidence-state.test.tsx, src/test/dashboard-source-badge-clock-wiring.test.tsx, src/test/dashboard-strip-stage-and-manual-save-gate.test.tsx, src/test/dashboard-tent-latest-reading-rendered.test.tsx, src/test/plant-health-unknown-rendering.test.tsx, src/test/action-queue-reason-local-timestamps-dashboard.test.tsx, src/test/qa-2155-2156-2160-review-followups.test.tsx, src/test/qa-2155-2156-2160-temperature-units-and-csv-export.test.tsx, src/test/qa-2195-graft-review-fixes.test.tsx, src/test/dashboard-live-consolidation.test.ts, src/test/dashboard-zero-tent-empty-state.test.tsx, src/test/first-plant-memory-cta.test.tsx, src/test/grow-data-error-honesty.test.tsx, src/test/dashboard-field-notebook-live-readings.test.tsx
review_fixes:
- Uncertain saves keep the idempotency key and say the log may not have saved. "Nothing was written" is only for a definitive rejection.
- Existing-log handoffs map watering and feeding, and legacy Quick Log keeps defoliation, environment check, issue observation, and manual sensor snapshot.
- Needs attention shows the unknown copy until alerts and pending reads are known.
- Choosing a tent in another grow navigates the parent grow scope and restores the selected tent.
- Degraded and Needs verification readings are labeled not trusted.
- Recent logs follow parent recent items and verdant:entry-created.
- Draft controls stay disabled while a save is pending.
commands_and_results:
- bunx vitest run on the 26 unlocked unit files, the three redesign tests, src/test/v0-operating-loop-contract.test.ts, the three locked dashboard render tests named above, src/test/app-shell-legacy-activity-handoff-3136.test.tsx, and src/test/nav-language-pass.test.ts — 35 files, 386 passed
- bunx vitest run on src/test/dashboard-tent-future-skew-rendered.test.tsx src/test/dashboard-alert-persistence-plant-read.test.tsx src/test/dashboard-grow-only-rendered.test.tsx — 3 files, 16 passed
- bunx vitest run on src/test/*dashboard* and src/test/*field-notebook* — 98 files, 957 passed
- bun run typecheck — exit 0
- bun run lint — exit 0, 0 errors, 4006 warnings
- bun run build — exit 0
- E2E_BASE_URL=http://127.0.0.1:8080 bunx playwright test --project=chromium-mocked e2e/dashboard-mobile-overflow.spec.ts e2e/ui-overhaul-responsive.spec.ts e2e/mobile-horizontal-overflow-2203.spec.ts e2e/dashboard-mobile-label-fab-2740.spec.ts — 19 passed
- First full e2e/core-link-form-census.spec.ts run — 11 passed, 1 failed: public batch 1/5 /contact field "Name *" could not be restored. Isolated rerun of batch 1/5 passed. Full rerun — 12 passed.
- node scripts/scorer-lock.mjs --report --strict --base 805ca5d304adb49f6b318925393d563be164be82 — 14 changed scorers, 0 still locked. The 14 are the edited unlocked tests listed above. No other locked test was changed.
not_measured: real phone keyboard, real devices, production, authenticated production e2e (BLOCKED, no owner credentials), Aikido scan (BLOCKED, sign-in required), full bunx vitest run
gate: locked tests changed, so Seat A + Seat C + Matthew's own yes at the exact SHA. This pull request stays draft.
claimed_by: Cursor cloud agent, 2026-12-27 23:47 UTC
owner: Cursor cloud agent for this slice
last_updated: 2026-12-27 20:04 CT, by Cursor cloud agent
```

## Dated correction — 2026-12-29 17:53 UTC

The blocks above are earlier handoffs. They are stale. This correction records the follow-up approved at `e832e83aa1d5855a6edd66c4102098df8eb97f02`. Do not treat the earlier `head_sha` lines as current.

```text
TASK DASHBOARD-REDESIGN-20261227  priority: other  status: OPEN
correction_of: the 2026-12-27 20:04 CT block above
branch: cursor/dashboard-redesign-0e04
base: verdant-grow-diary at 805ca5d304adb49f6b318925393d563be164be82
pr: #3323 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3323)
prior_remote_sha_verified: e832e83aa1d5855a6edd66c4102098df8eb97f02 before this follow-up push
implementation_sha: 9472e0b576535fc7b6a8b4829e78d3f61814734c
head_sha: a8e59fd1a93e9c771d26465cd4b4b83edf10196f observed on origin/cursor/dashboard-redesign-0e04 at 2026-12-29 17:54 UTC. The commit that records this observed SHA is the head named in the pull request body.
state: ready for review; not a draft. Do not queue, merge, deploy, or publish.
unlock: Matthew approved unlocking src/test/funnel-events-wiring.test.ts and e2e-local/native-manual-reading-save-retrieve.spec.ts for PR #3323 at e832e83aa1d5855a6edd66c4102098df8eb97f02, only on cursor/dashboard-redesign-0e04, preserving existing coverage. No merge or deploy.
decisions:
- src/test/funnel-events-wiring.test.ts now lists src/components/DashboardRedesignMount.tsx with telemetryIntent null. That caller uses useQuickLogV2Save and save(built.payload, { verifyPersistedNote }) with no telemetryIntent and no trackQuickLogSuccess. Every earlier caller and check stayed.
- e2e-local/native-manual-reading-save-retrieve.spec.ts opens dashboard-existing-features when that row is closed, then keeps the same Latest environment assertions: Humidity 55.0%, Temperature 77.0°F, Manual, and not "No sensor data yet."
- The phone log bar bottom adds the MobileNav 1px top and 1px bottom border. Measured gap from the lowest log button and from the bar to the nav top is 0 at 393x852 and 375x812, with the consent banner, after Decline, and with a 34px safe-area inset.
- e2e-local/native-revision-recovery.spec.ts was not edited. Save correction stays disabled while no reason chip is selected. The CI video at job 161441473560 shows the corrected note filled and no reason chip selected. QuickLogEntryIntegrityControls.tsx, Timeline.tsx, dialog.tsx, and QuickLogHistoryPanels.tsx are unchanged versus origin/verdant-grow-diary and versus the passing native head 128bfa0461616ca44256ffdeb44a453ea84d8790. That passing run completed this test in 19.2s. A mocked desktop Timeline run on this head selected Typo and enabled Save correction in 12 of 12 trials. No product change was made for that failure. Native rerun is BLOCKED here because Docker is unavailable.
commands_and_results:
- node scripts/scorer-lock.mjs --report --strict before relock — 16 changed scorers, 14 still locked. The two unlocked files were then relocked.
- node scripts/scorer-lock.mjs --report --strict after relock — 16 changed scorers, 16 still locked. The 16 are the 14 previously renegotiated locked tests plus the two files unlocked for this follow-up. No other locked test was edited.
- bunx vitest run src/test/funnel-events-wiring.test.ts src/test/dashboard-redesign-rules.test.ts src/test/dashboard-redesign-surface.test.tsx src/test/dashboard-redesign-persistence.test.tsx — 4 files, 57 passed. The persistence test printed an act(...) warning.
- bun run typecheck — exit 0
- bun run lint — exit 0, 0 errors, 4006 warnings
- bun run build — exit 0, including publish provenance and postbuild SEO checks
- E2E_BASE_URL=http://127.0.0.1:8080 bunx playwright test --project=chromium-mocked e2e/dashboard-mobile-overflow.spec.ts e2e/ui-overhaul-responsive.spec.ts e2e/mobile-horizontal-overflow-2203.spec.ts e2e/dashboard-mobile-label-fab-2740.spec.ts — 19 passed
- Mocked desktop Timeline correction trials — 12 trials, 0 misses
not_measured: native local suite (BLOCKED, Docker unavailable), real phone keyboard, real devices, production, authenticated production e2e (BLOCKED, no owner credentials), Aikido scan (BLOCKED, sign-in required), full bunx vitest run
gate: locked tests changed, so Seat A + Seat C + Matthew's own yes at the exact SHA. This pull request is ready for review and is not a draft.
claimed_by: Cursor cloud agent, 2026-12-29 17:53 UTC
owner: Cursor cloud agent for this slice
last_updated: 2026-12-29 17:53 UTC, by Cursor cloud agent
```

## Dated correction — 2026-12-29 20:05 UTC

The blocks above are earlier handoffs. They are stale where they still say the pull request is a draft. Matthew marked #3323 ready for review. This correction records the Seat A and Seat C FAIL fixes pinned to `a9a72292d355700088e524c99bbbd6937afbf62f`. Do not treat the earlier `head_sha` lines as current.

```text
TASK DASHBOARD-REDESIGN-20261227  priority: other  status: OPEN
correction_of: the 2026-12-29 17:53 UTC block above
branch: cursor/dashboard-redesign-0e04
base: verdant-grow-diary at 805ca5d304adb49f6b318925393d563be164be82
pr: #3323 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3323)
prior_remote_sha_verified: a9a72292d355700088e524c99bbbd6937afbf62f before this push
implementation_sha: 1ad61928730f75e30744152d4db735b382a292cc
head_sha: the commit that records this correction moves the head; the pull request body names the pushed SHA
state: ready for review; not a draft. Do not queue, merge, deploy, or publish.
unlock: src/test/tonight-tent-mobile-primary-nav.test.tsx is inside Cheeko's 2026-12-27 unlock for this branch only. It was unlocked, the rendered MobileNav Log href assertions were restored, the strict report was run, and the file was relocked. No other locked test was edited. src/test/funnel-events-wiring.test.ts was not edited. DashboardRedesignMount telemetryIntent stays null.
decisions:
- Library Log links, including the MobileNav sheet, go through resolveMobilePrimaryHref so an explicit growId stays on /daily-check.
- Desktop Library links and dailyCheckHref use the current grow.
- A restored preferredTentId is applied only when that tent is in the current grow's tent list. A tent from another grow is not selected and is not saved to.
- The LIGHT tile shows a trusted saved PPFD row when one exists. Field-notebook slots stay TEMP, RH, and VPD.
- Plant last-log text comes from the plant diary read, not plants.last_note.
- Edit targets opens GrowTargetsEditor for scopedGrowId ?? activeGrowId, including the unscoped dashboard.
- The Change sheet has a max height and the tent list scrolls.
commands_and_results:
- node scripts/scorer-lock.mjs --report --strict after relock — 16 changed scorers, 16 still locked. The command exits 2 when changed scorers are listed.
- bunx vitest run src/test/dashboard-redesign-targets-editor.test.tsx src/test/dashboard-redesign-grow-scope.test.tsx src/test/dashboard-redesign-ppfd.test.ts src/test/tonight-tent-mobile-primary-nav.test.tsx src/test/dashboard-redesign-rules.test.ts src/test/dashboard-redesign-surface.test.tsx src/test/dashboard-redesign-persistence.test.tsx src/test/mobile-nav.test.tsx src/test/mobile-tent-nav-rules.test.tsx src/test/dashboard-grow-data-boundary.test.tsx — 10 files, 93 passed. The persistence test printed an act(...) warning.
- bunx vitest run src/test/dashboard-tent-future-skew-rendered.test.tsx src/test/dashboard-alert-persistence-plant-read.test.tsx src/test/dashboard-grow-only-rendered.test.tsx src/test/v0-operating-loop-contract.test.ts — 4 files, 42 passed.
- bun run typecheck — exit 0
- bun run lint — exit 0, 0 errors, 3998 warnings
- bun run build — exit 0, including publish provenance and postbuild SEO checks
- bunx playwright test --project=chromium-mocked e2e/dashboard-mobile-overflow.spec.ts e2e/ui-overhaul-responsive.spec.ts e2e/mobile-horizontal-overflow-2203.spec.ts e2e/dashboard-mobile-label-fab-2740.spec.ts — first run 18 passed, 1 failed: AppShell clearance on Alerts and Settings at 393px, footerBottom 693 vs fabTop 607, consent banner visible. Isolated rerun of that test passed. Full rerun — 19 passed.
not_measured: native local suite (BLOCKED, Docker unavailable), real phone keyboard, real devices, production, authenticated production e2e (BLOCKED, no owner credentials), Aikido scan (BLOCKED, sign-in required), full bunx vitest run
gate: locked tests changed, so Seat A + Seat C + Matthew's own yes at the exact SHA. This pull request is ready for review and is not a draft.
claimed_by: Cursor cloud agent, 2026-12-29 20:05 UTC
owner: Cursor cloud agent for this slice
last_updated: 2026-12-29 20:05 UTC, by Cursor cloud agent
```

## Dated correction — 2026-12-29 20:50 UTC

The 20:05 UTC correction said a tent from another grow is not selected and is not saved to. That was true on a fresh mount only. Seat A FAIL and Seat C PASS-with-P2 at `8cf9a94c8f78096d89158a90968c7d7c8cb4dd48` found that a mounted dashboard could keep the previous grow's tent after `?growId=` changed, and that plant diary reads ran once per plant in the account. This correction records the fix. Do not treat earlier `head_sha` lines as current.

```text
TASK DASHBOARD-REDESIGN-20261227  priority: other  status: OPEN
correction_of: the 2026-12-29 20:05 UTC block above
branch: cursor/dashboard-redesign-0e04
base: verdant-grow-diary at 805ca5d304adb49f6b318925393d563be164be82
pr: #3323 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3323)
prior_remote_sha_verified: 8cf9a94c8f78096d89158a90968c7d7c8cb4dd48 before this push
head_sha: the commit that records this correction moves the head; the pull request body names the pushed SHA
state: ready for review; not a draft. Do not queue, merge, deploy, or publish.
unlock: no locked test was edited in this pass. New files only: src/test/dashboard-redesign-grow-switch.test.tsx and src/test/dashboard-redesign-plant-activity-scope.test.tsx.
telemetry: DashboardRedesignMount telemetryIntent stays null. src/test/funnel-events-wiring.test.ts was not edited.
decisions:
- The selected tent is chosen only from the current grow's tents prop. When that list changes and the selected tent is not in it, the page selects a preferred tent only if that tent is in the current list, otherwise the first current tent.
- The Change sheet can still list tents from other grows. Choosing one calls onSelectTent, which switches the grow. Until that grow's tents arrive, the page keeps showing a tent from the current list, so a save cannot target the other grow's tent.
- Plant diary activity is read only for plants whose tent belongs to the active grow. Other plants in the account are not queried on that dashboard load.
commands_and_results:
- On the 8cf9a94c source, bunx vitest run src/test/dashboard-redesign-grow-switch.test.tsx src/test/dashboard-redesign-plant-activity-scope.test.tsx — 2 files, 3 failed.
- After the fix, bunx vitest run src/test/dashboard-redesign-grow-switch.test.tsx src/test/dashboard-redesign-plant-activity-scope.test.tsx src/test/dashboard-redesign-grow-scope.test.tsx src/test/dashboard-redesign-surface.test.tsx src/test/dashboard-redesign-persistence.test.tsx src/test/dashboard-redesign-ppfd.test.ts src/test/dashboard-redesign-targets-editor.test.tsx src/test/tonight-tent-mobile-primary-nav.test.tsx — 8 files, 36 passed. The persistence test printed an act(...) warning.
- bun run typecheck — exit 0
- bun run lint — exit 0, 0 errors, 3999 warnings
- node scripts/scorer-lock.mjs --report --strict — 16 changed scorers, 16 still locked. The command exits 2 when changed scorers are listed.
- bunx playwright test --project=chromium-mocked e2e/dashboard-mobile-overflow.spec.ts e2e/ui-overhaul-responsive.spec.ts e2e/mobile-horizontal-overflow-2203.spec.ts e2e/dashboard-mobile-label-fab-2740.spec.ts — 19 passed.
- bun run build — exit 0, including publish provenance and postbuild SEO checks. Stamp files rewritten by the build were restored and not committed.
- Mocked browser at 393x852: Change from Grow A to Tent B moved the URL to grow B. A client-side return to grow A showed Tent A, and the per-plant diary read on grow A was only Maple.
not_measured: native local suite (BLOCKED, Docker unavailable), real phone keyboard, real devices, production, authenticated production e2e (BLOCKED, no owner credentials), Aikido scan (BLOCKED, sign-in required), full bunx vitest run
gate: locked tests changed on this pull request, so Seat A + Seat C + Matthew's own yes at the exact SHA. This pull request is ready for review and is not a draft.
claimed_by: Cursor cloud agent, 2026-12-29 20:50 UTC
owner: Cursor cloud agent for this slice
last_updated: 2026-12-29 20:50 UTC, by Cursor cloud agent
```

## Dated correction — 2026-12-30 00:40 UTC

The 20:50 UTC correction said telemetry stayed unchanged and `DashboardRedesignMount` passed no `telemetryIntent`. Matthew's Round 5 instruction on 2026-12-29 at 6:25 PM CT asked for `telemetryIntent: request.action` on the dashboard save, and for a fix if a plant note left open across a grow change made Save do nothing. Both reproduced. This correction records that pass. Do not treat earlier `head_sha` lines as current.

```text
TASK DASHBOARD-REDESIGN-20261227  priority: other  status: OPEN
correction_of: the 2026-12-29 20:50 UTC block above
branch: cursor/dashboard-redesign-0e04
base: verdant-grow-diary at 805ca5d304adb49f6b318925393d563be164be82
pr: #3323 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3323)
prior_remote_sha_verified: 5836b54f8402c5647f44c296674041f7c88cfb6f before this push
head_sha: the commit that records this correction moves the head; the pull request body names the pushed SHA
state: ready for review; not a draft. Do not queue, merge, deploy, or publish.
unlock: Matthew unlocked src/test/funnel-events-wiring.test.ts on this branch for one change. The DashboardRedesignMount telemetryIntent: null entry was replaced with a pattern that requires telemetryIntent: request.action on the save call. Every other check in that file stayed. The strict report listed that file as the only unlocked changed scorer. The file was relocked.
decisions:
- A confirmed dashboard Note save passes telemetryIntent "note". A confirmed Water save passes "water". The shared save path emits quick_log_saved only after a confirmed success.
- When the tent on screen no longer holds the selected plant, plantTargetId is cleared. A note left open across a grow change then saves to the tent on screen.
commands_and_results:
- On the 5836b54f source, bunx vitest run src/test/dashboard-redesign-telemetry.test.tsx src/test/dashboard-redesign-plant-target-grow-switch.test.tsx — 2 files, 2 failed.
- After the fix, bunx vitest run of those two files plus src/test/funnel-events-wiring.test.ts, src/test/dashboard-redesign-grow-switch.test.tsx, src/test/dashboard-redesign-plant-activity-scope.test.tsx, src/test/dashboard-redesign-grow-scope.test.tsx, src/test/dashboard-redesign-surface.test.tsx, src/test/dashboard-redesign-persistence.test.tsx, src/test/dashboard-redesign-ppfd.test.ts, src/test/dashboard-redesign-targets-editor.test.tsx, and src/test/tonight-tent-mobile-primary-nav.test.tsx — 11 files, 83 passed. The persistence test printed an act(...) warning.
- bun run typecheck — exit 0
- bun run lint — exit 0, 0 errors, 3999 warnings
- node scripts/scorer-lock.mjs --report --strict — 16 changed scorers, 15 still locked, src/test/funnel-events-wiring.test.ts unlocked. The command exits 2 when changed scorers are listed. Then node scripts/scorer-lock.mjs --lock.
- bunx playwright test --project=chromium-mocked e2e/dashboard-mobile-overflow.spec.ts e2e/ui-overhaul-responsive.spec.ts e2e/mobile-horizontal-overflow-2203.spec.ts e2e/dashboard-mobile-label-fab-2740.spec.ts — 19 passed.
- bun run build — exit 0, including publish provenance and postbuild SEO checks. Stamp files rewritten by the build were restored and not committed.
not_measured: native local suite (BLOCKED, Docker unavailable), real phone keyboard, real devices, production, authenticated production e2e (BLOCKED, no owner credentials), Aikido scan (BLOCKED, sign-in required), full bunx vitest run
gate: locked tests changed on this pull request, so Seat A + Seat C + Matthew's own yes at the exact SHA. This pull request is ready for review and is not a draft.
claimed_by: Cursor cloud agent, 2026-12-30 00:40 UTC
owner: Cursor cloud agent for this slice
last_updated: 2026-12-30 00:40 UTC, by Cursor cloud agent
```


