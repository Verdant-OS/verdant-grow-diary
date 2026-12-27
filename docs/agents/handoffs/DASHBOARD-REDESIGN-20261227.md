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
state: pushed draft
current_step: draft pull request is open; do not mark ready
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
