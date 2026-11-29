# VPD-CALCULATED-NOTEBOOK-PLANT-20261125

```text
TASK VPD-CALCULATED-NOTEBOOK-PLANT-20261125  priority: P2  status: OPEN
goal: a Quick Log temperature and RH shows the same calculated VPD on the Dashboard field notebook card and on the plant page Current Environment panel as the Dashboard tent panel already shows, and no VPD from another capture reaches either surface.
why: QA on production (issue #3108, VER-513; VER-514): the card said VPD "Missing" and the plant panel said "Unknown" while the tent panel showed 1.31 kPa from the same reading. This breaks the #3069 rule that the card and the panel do not disagree.
history: #3110 (merged 2026-11-28 as af958350) landed the first fix: a same-instant own-capture VPD marked `cohortInstant` reaches the card, and the plant panel calculates VPD from the cohort's temperature and RH with originLabel "Calculated from temperature and RH". Two Codex P2s at f403ea8d stayed open on #3110; #3122 fixes them.
fix (#3122): client only, narrower than #3110. (1) Card: buildTentSnapshotView marks an own-capture VPD `cohortInstant` only when it has the cohort's instant and source and isQuickLogDiaryCapture holds: every canonical ref is a diary ref naming one diary entry, and every cohort ref is one manual sensor capture (`sensor:<ms>:manual`, optional device). Any other VPD stays off the card. (2) Plant panel: buildPlantTentEnvironmentView calculates VPD only when the temperature and RH rows at the snapshot instant share a capture ref (tempAndRhShareCapture, captureRefsMatch); two devices, two sources, an unknown capture or no timestamp stay Unknown. A stored vpd_kpa still wins; stale readings are never calculated.
branch: claude/project-thread-42b6se
base: verdant-grow-diary (merged in at ee10582334)
pr: #3122, open, ready for review (not draft)
state: Seat A (Sour Diesel) at 640810cd: PASS-with-P2, 0 P1, 2 P2, 3 P3 (now historical). All five findings fixed at the next head.
next_action: Seat A re-review at the head named in the PR body; then Cheek's yes naming #3122 and that SHA; UK Cheese merges.
post_merge_check: once live /version.json reports the merged SHA, read only, signed in as the disposable fixture account: after a Quick Log temperature and RH on Fixture Tent A, the notebook card VPD tile matches the tent panel VPD, and the plant page Current Environment VPD shows the same value with "Calculated from temperature and RH". NOT_MEASURED until then.
decisions: (1) Do not change sameCapture in buildTentSnapshotView: its identity rules carry many review decisions, and the panel already shows the right value. (2) The card keeps only an ok same-instant Quick Log VPD; a stale or degraded own-capture VPD stays off the card. (3) The plant top tile (PlantStatusStrip) stays a freshness and source tile (#3109). (4) #3122's regression tests live in a new file, so no existing (locked) scorer changes and no unlock is needed.
tried_and_rejected: treating Quick Log rows' refs as unknown by their "ql-manual:" id prefix (fragile id-format coupling); adding #3122's tests to field-notebook-reading-slots.test.ts and plant-detail-tent-environment.test.ts (both are locked scorers; Seat A flagged it at 640810cd).
tests: src/test/vpd-single-capture.test.ts (new, 7 tests: other-device card VPD, Quick Log mark control, other-instant diary VPD, two-diary VPD, mixed-capture plant VPD, unknown-capture plant pair, manual-pair control)
red_green: local vitest BLOCKED (bun install --frozen-lockfile gets 403 on the pinned private registry, so node_modules lacks vitest's dependencies). Measured instead with `bun test` on the same test file, `vitest` mapped to `bun:test` and date-fns stubbed. With every #3122 rule change set aside (rule files at the base): 4 failed, 3 passed. Single mutations, each caught by its own test: drop sameInstant from the mark (P3-1), drop the one-diary-entry check (P3-2), treat an unknown pair as one capture (P3-3). All restored: 7 passed. Neighbours under the same runner: field-notebook-reading-slots 13/13, dashboard-canonical-vpd-snapshot-view 6/6, sensor-capture-ref-rules 8/8. Hosted CI is the gate.
commands: bunx vitest run src/test/vpd-single-capture.test.ts src/test/field-notebook-reading-slots.test.ts src/test/plant-detail-tent-environment.test.ts --reporter=dot ; bun run typecheck ; bun run lint ; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched (#3122 diff vs base): src/lib/dashboardEnvironmentSnapshotViewModel.ts; src/lib/plantTentEnvironmentRules.ts; src/test/vpd-single-capture.test.ts (new); this file
files_remaining: none planned
not_in_scope: the Environment strip mixing a CSV VPD with a manual pair (#3108 last item); plant top tile value (#3109); LatestSnapshotQuickLogMerge keeping an older diary ref after a manual win; the alert path (#3130 has the same instant-only weakness); schema, RLS, auth, edge, migrations.
blockers: none in code
reviewer_seat: Seat A at the exact head (not this session; VReviewer and matt816cheek-bit excluded)
reviewer_sha: Seat A adverse at 640810cd04f54766e3a46ba9e451dab37a4a927d (historical)
session_state: Claude thread session; PR activity subscription on #3122; no routines, no paused workflows
claimed_by: Claude (thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGsRxJF5jtG18unEDBg5dBGg2), 2026-11-28 11:33 UTC, on Matthew's 2026-11-28 instruction to take over the PostHog agent's PRs; earlier holder: Claude (PostHog self-driving run), 2026-11-25 17:30 UTC
owner: Claude (thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGsRxJF5jtG18unEDBg5dBGg2)
last_updated: 2026-11-29 10:20 UTC, by Claude (holder)
```
