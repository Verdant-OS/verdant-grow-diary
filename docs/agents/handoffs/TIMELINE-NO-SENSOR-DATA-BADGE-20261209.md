# TIMELINE-NO-SENSOR-DATA-BADGE-20261209

```text
TASK TIMELINE-NO-SENSOR-DATA-BADGE-20261209  priority: other  status: OPEN
goal: a Timeline card whose log was saved without a reading shows a calm gray "No recent sensor data" badge with the recorded reason, and the snapshot pill stops calling every reading "Manual snapshot".
why: One-Tent Loop audit (Cheek, 2026-12-09). The card rendered nothing when no reading was attached, and the pill text was hard-coded "Manual snapshot" even for live or CSV readings.
fix: new pure src/lib/timelineCardSensorPresenceRules.ts (resolveTimelineNoSensorBadge) reads the marker #3233 writes, details.sensor_context = { status: "no_recent_sensor_data", window_minutes }; Timeline.tsx renders the badge only when no reading resolved and that marker is present, with "No sensor reading from within N minutes of this log's time was saved with it." The pill reads "Manual snapshot" for manual, "Imported snapshot" for CSV, else "Sensor snapshot"; the source badge beside it still carries the trust verdict.
decisions: (1) Older entries have no marker and show nothing: the app cannot tell whether a reading existed. (2) The "Manual snapshot" literal stays in Timeline.tsx for manual readings (locked pin quicklog-timeline-manual-label.test.ts still passes; not edited).
depends_on: #3233 writes the marker (Cheek 2026-12-09 "Pick 32, 33": #3233 owns the save step). Without it this PR is inert (no marker, no badge); safe to merge in either order. #3230's none+reason shape is no longer read.
branch: claude/one-tent-loop-timeline-no-sensor-badge
base: verdant-grow-diary at 80d2825a9c95457ad11874bc184507c8dfc70fa1
tests: src/test/timeline-no-sensor-data-badge.test.ts (new) and src/test/timeline-no-sensor-data-badge-mounted.test.tsx (new, 3; real Timeline page; CI only, this box cannot load jsdom deps). bun test with quicklog-timeline-manual-label.test.ts: 36 pass, 0 fail. No locked scorer edited.
commands: bun test src/test/timeline-no-sensor-data-badge.test.ts src/test/quicklog-timeline-manual-label.test.ts. Timeline render tests, typecheck and lint owed to CI (this box cannot install from the bun.lock mirror).
post_merge_check: NOT_MEASURED. With #3233 live, as the fixture account: save a note on a tent whose newest reading is over 60 minutes old; the Timeline card shows "No recent sensor data" with the 60-minute detail.
reviewer_seat: Seat A at the exact head, then Cheek's yes naming PR and SHA; UK Cheese merges.
claimed_by: Claude (One-Tent Loop thread), 2026-12-09 13:55 UTC
owner: Claude (One-Tent Loop thread)
last_updated: 2026-12-09 14:40 UTC
```
