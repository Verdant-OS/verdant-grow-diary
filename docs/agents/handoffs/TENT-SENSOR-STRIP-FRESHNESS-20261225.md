# TENT-SENSOR-STRIP-FRESHNESS-20261225

```text
TASK TENT-SENSOR-STRIP-FRESHNESS-20261225  priority: other  status: OPEN
goal: the sensor strip on Grow -> Tent says honestly whether its reading is live, stale, offline or missing, and a slow, hung, failed or empty sensor read never blocks the plants, the diary or Quick Log.
why: Matthew's request of 2026-12-25. While the sensor read was slow, hung or failed, the strip fell back to an empty list and said "No readings yet.", which is a false claim. The page's queries were already independent of each other, so nothing was blocked; the wrong part was the words, and no read ever gave up.
branch: claude/tent-sensor-strip-freshness-jzx6fn
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333 (#3280)
checkout: git fetch origin claude/tent-sensor-strip-freshness-jzx6fn verdant-grow-diary && git switch claude/tent-sensor-strip-freshness-jzx6fn
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3299 (draft)
head_sha: code head 0788f1e6b92364364dd56d86539ee3776ccc3073 (remote, observed 2026-12-25 15:23 UTC), the last commit that changes code or tests. The commit that adds this line changes this file only; the PR body names the full SHA under review. RED commit: 455cab394a4a09397094fb2bcbbe04a105bbc977.
state: implemented, draft. RED at 455cab39 (CI run 51804727784, shard 8/32: all 11 tests in tent-sensor-strip-read-isolation.test.tsx failed; shard 15/32 also failed one unrelated test, src/lib/fieldNotebookOwnerAndResend.test.tsx, which passed at the next commit). GREEN at 0788f1e6 (CI run 51804779573: all 36 jobs passed, 54088 tests passed, 0 failed, 223 skipped by the suite; lint 0 errors; typecheck and build passed).
current_step: waiting for Seat A at the exact head
next_action: Seat A reviews the exact head named in the PR body; then Matthew's own yes naming #3299 and that SHA
post_merge_check: once live /version.json reports the merged SHA, read only, signed in as the QA account, on a phone-size window: open a tent with a current reading (pill "Live", "Manual" or "CSV" with its age), a tent with an old reading ("Stale" with its age) and a tent with none ("No sensor linked"); block the sensor request in the browser and confirm "Sensor offline" while plant names, the diary and Quick Log work. NOT_MEASURED until then.
active_writer: Claude thread session (task uea6acccc0a1e1bd1abc7b86d344a96f3)
decisions: (1) No new stale threshold. The request gave 30 minutes as an example; the app already has one shared rule (sensorTruthCanon: live 15 minutes, manual 24 hours) and the Environment section on the same page uses it, so a second number would let the two disagree. (2) The read timeout is display only, 10 seconds (TENT_SENSOR_STRIP_READ_TIMEOUT_MS): the request is not cancelled and a late answer still shows. (3) "Live" only for a verified live source (sensorLiveMembership); manual, diary, CSV, simulated and demo carry their own word, anything else is "Unverified". (4) A capture more than 5 minutes in the future is "Invalid time" (existing skew constant); a temperature or RH the page's truth checks reject is "Invalid", and one they doubt (RH stuck at 0 or 100) is "Unverified" with its value kept. (5) "No sensor linked" means no stored reading of any kind; rows that exist but cannot stand as current are "No reading". (6) TentSensorStrip's new props are optional so its existing tests stay as they are.
tried_and_rejected: a React error boundary (the read already returns errors through its query, and rows are validated before they reach the page); cancelling or retrying the sensor request (changes the shared hook every sensor surface uses); wording the empty line by the hand-typed read too (the existing mounted test reads "No readings yet." while that read is unresolved, and the page already shows that read's failure with Retry in its own section).
commands: bunx vitest run src/test/tent-sensor-strip-pill-rules.test.ts src/test/use-read-timed-out.test.ts src/test/tent-sensor-strip-read-isolation.test.tsx src/test/tent-sensor-strip.test.tsx src/test/tent-sensor-strip-rules.test.ts src/test/tent-detail-plants-first-order.test.tsx src/test/tent-detail-simulated-current-reading.test.tsx --reporter=dot ; bun run typecheck ; bun run lint
files_touched: src/lib/tentSensorStripPillRules.ts (new); src/hooks/useReadTimedOut.ts (new); src/components/TentSensorStripPill.tsx (new); src/components/TentSensorStrip.tsx; src/components/TentSensorStripFreshnessLine.tsx; src/pages/TentDetail.tsx; src/test/tent-sensor-strip-pill-rules.test.ts (new); src/test/use-read-timed-out.test.ts (new); src/test/tent-sensor-strip-read-isolation.test.tsx (new); this file
files_remaining: none planned
blockers: bun install --frozen-lockfile is BLOCKED in this cloud box (bun.lock points at a private tarball mirror), so local vitest, typecheck and lint are BLOCKED; the pure rule tests run under bun test, and CI is the evidence for the rest.
open_questions: the Environment section lower on the page still says there are no sensor readings when the read fails; not changed in this slice.
gotchas: no existing test file edited. The page does not poll, so a new reading appears on revisit or window focus. #3224 changes the plant page's environment panel, no shared file. #3298 (tent plant rows) also edits src/pages/TentDetail.tsx; a local merge of 0788f1e6 with its head 46928541 was clean on 2026-12-25, so either can merge first and the second needs a base update and fresh checks. The "Lockfile policy, dependency audit" check is red on the base commit too (advisories, #3293) and is not required.
reviewer_seat: Seat A at the exact head (Matthew relays); then Matthew's own yes naming the PR and full SHA; the Merge Steward merges
reviewer_sha: none yet
session_state: no routines, no paused workflows
claimed_by: Claude thread session (task uea6acccc0a1e1bd1abc7b86d344a96f3), 2026-12-25 15:07 UTC
owner: Claude thread session (task uea6acccc0a1e1bd1abc7b86d344a96f3)
last_updated: 2026-12-25 09:27 CT, by Claude thread session (holder)
```
