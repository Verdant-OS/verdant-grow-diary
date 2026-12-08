# SENSORS-PAGE-SIM-CURRENT-20261208

```text
TASK SENSORS-PAGE-SIM-CURRENT-20261208  priority: P2  status: OPEN
goal: a simulated, demo or unknown-source sensor row never takes a Sensors page metric card as the tent's current reading.
why: Seat A's review of #3200 at 13db7203 noted that Plants, Sensors, Daily Check and One Tent Live Proof also read sensor rows. A read-only trace (2026-12-04, deploy branch ff464222) found Plants and Daily Check read manual rows only and One Tent Live Proof already filters (operator-only). Sensors did not: src/lib/growAdapters.ts coerces a stored "sim" source to "invalid", and Sensors.tsx picks each metric card from the newest row that observed the metric (readingsByMetric[m.key][0]) whatever its source, so a newer sim row took the card, showed Invalid and hid the real capture. Cheek picked "Build it" (2026-12-04 22:03 UTC, main chat).
branch: claude/project-thread-70xdfe
base: verdant-grow-diary at 12ba4de8 (#3185), which contains #3200 (merged 2026-12-08 08:12 UTC as 3484dab7)
checkout: git fetch origin claude/project-thread-70xdfe verdant-grow-diary && git switch claude/project-thread-70xdfe && git merge --ff-only origin/claude/project-thread-70xdfe && test "$(git rev-parse HEAD)" = "$(gh api repos/Verdant-OS/verdant-grow-diary/pulls/3223 --jq .head.sha)"
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3223 (draft). Head before the review-fix commit: 7998a0e324a008f778de9254a4fd3fc0888036bc; read the PR for the current head.
state: pushed, draft; CI and an independent exact-head review owed
decisions: (1) Filter in growRepo.fetchSensorReadings, before groupSensorReadingRows, with #3200's selectCurrentStateSourceRows, so Sensors uses the same source rule as the tent page (and the #3171 trust list behind the Dashboard and plant page). (2) Before grouping, not in Sensors.tsx: mapped readings lose the raw source (sim and a stored invalid both become "invalid"), and grouping merges rows by tent and capture time, so a sim row at the same instant as a live row would otherwise downgrade the live group. (3) #3200's rule, not #3171's selectDashboardSensorEvidenceRows: it keeps stored stale/invalid sources and quality-flagged rows, which Sensors labels today. (4) Copilot's review at 7998a0e3: the rule ran after the 2,000-row limit, so 2,000 newer sim rows would hide an older live capture. The query now excludes source sim and demo before the limit (.not("source","in","(sim,demo)")). Exact values only, so no row the rule keeps is dropped (the rule lowercases; a case variant still falls to the JS filter). Unknown sources and diagnostic-fence rows (source live, told apart by raw_payload) still share the window; not paged.
side_effects: the same read feeds the Sensors charts, the Sensors source summary widget and the operator audit list (same filtered array), and Coach's all-tents read. Sim, demo, unknown-source and diagnostic-fence rows leave all of them. Those rows showed as "Invalid" there before, never "Simulated". Legacy source "ecowitt" rows (Invalid today) also leave.
tried_and_rejected: filtering inside Sensors.tsx (raw source already lost after mapping); remapping "sim" to "demo" in the adapter (the row would still win the latest slot); an allow-list .in("source", ...) in the query (would drop case or whitespace variants the rule normalizes and keeps).
commands: bunx vitest run src/test/sensors-page-simulated-current-reading.test.ts src/lib/growRepo.test.ts --reporter=dot ; bun run typecheck ; bun run lint
local_evidence: no repo install in the authoring box (frozen install 403s); a scratch vitest 4.1.12 + zod 4.6.6 node-env run over the two files: with the fix 41/41 pass; with all of src/lib/growRepo.ts's change set aside 5 failed / 36 passed (the kept-rows guard case passes both ways by design); with only the query exclusion set aside, 1 failed (the 2,000-row case) / 40 passed. Prettier clean; scorer-lock --report --strict vs base: no tracked scorer touched. Typecheck, lint and full suite: CI.
files_touched: src/lib/growRepo.ts; src/test/sensors-page-simulated-current-reading.test.ts (new; harness copied from src/lib/growRepo.test.ts, plus a not() that the fake applies with the limit); src/lib/growRepo.test.ts and src/test/effective-sensor-readings.test.tsx (fake builders gain a no-op not()); this file
files_remaining: none planned
post_merge_check: once live /version.json reports the merged SHA, read only, signed in: on Sensors for Vegetation Alpha, the temperature and humidity cards show the latest live/manual/csv capture, never a value labeled Invalid that came from a simulated row. NOT_MEASURED until then.
next_action: green CI at the draft head; an independent exact-head review; Cheek's own-words yes naming the PR and SHA; the Merge Steward queues.
reviewer_seat: any eligible non-contributing seat per OWNERSHIP.md; not reviewed yet.
session_state: no routines, no paused workflows.
claimed_by: Claude thread session (task u566e87f72f6e035ab110c7bbb7f6d2b4), 2026-12-08 08:35 UTC
owner: Claude thread session (task u566e87f72f6e035ab110c7bbb7f6d2b4)
last_updated: 2026-12-08 02:45 CT, by Claude thread session (holder)
```
