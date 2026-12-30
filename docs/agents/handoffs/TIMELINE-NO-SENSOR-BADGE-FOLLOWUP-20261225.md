# TIMELINE-NO-SENSOR-BADGE-FOLLOWUP-20261225

```text
TASK TIMELINE-NO-SENSOR-BADGE-FOLLOWUP-20261225  priority: other  status: OPEN
goal: a Timeline card whose Quick Log note saved details.sensor_context = { status: "no_recent_sensor_data", window_minutes: 60 } shows the calm gray "No recent sensor data" badge after refresh.
why: Follow-up to #3232. Prod 1574825666f0 (Blue Dream QA, 2026-12-24 and 2026-12-13) saved the marker, and the Timeline card showed no badge.
root_cause: Timeline casts diary details as a Record and reads sensor_context off that cast. When details, or the nested sensor_context marker, arrive as a JSON object string, the cast does not parse them, resolveTimelineNoSensorBadge returns null, and the badge stays hidden. diaryEntryRules.safeParseDetails already accepts JSON-string details; the Timeline card did not. Measured on this checkout: an object-shaped V2 marker with a 16-day-old environment row (different created_at) already shows the badge on the mounted Timeline page. Live Blue Dream QA row shape on prod is NOT_MEASURED (no authenticated diary read).
fix: new src/lib/timelineDiaryDetailsReadback.ts (TimelineDiaryDetailsReadback) parses a JSON object string for details and for sensor_context. Timeline.tsx normalizes fetched diary rows with withCardDetails before page projection, photo display rows, linked environment lookup, and badge/snapshot readback, on both the initial load and loadOlder. Locked pins stay: resolveTimelineNoSensorBadge({ and hasResolvedSensor: Boolean(sensor). A status string marker stays unread. Older unmarked notes stay blank. A saved live envelope still reads Reading at save.
not_changed: empty details.sensor = {} still resolves as a sensor and still shows Manual snapshot. Same-created_at manual environment sibling attach still injects a snapshot and suppresses the badge. Quick Log write path unchanged.
branch: cursor/timeline-no-sensor-badge-followup-c96f
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
tests: src/test/timeline-no-sensor-data-badge-regression-20261225.test.tsx (new). Pre-existing locked tests were not edited.
post_merge_check: NOT_MEASURED until this head is live. Save a note on a tent whose newest reading is over 60 minutes old; the Timeline card shows "No recent sensor data".
reviewer_seat: Seat A at the exact head, then Matthew's Approve before merge. Routine PR: 0 gated/locked files.
claimed_by: Cursor cloud agent, 2026-12-25
last_updated: 2026-12-25
```

Correction 2026-12-25: Seat A review `6505341139` found render-time `withCardDetails` ran after `linkedEnvironmentEventIds`, `enrichedEntries`, and `TimelineQuickLogEnvironmentSnapshotReadback.attach`. JSON-string details then missed a same-`created_at` manual environment sibling and could show "No recent sensor data" beside a reading saved with the note. Normalization now runs when diary rows load, before those readers. The card render map no longer calls `withCardDetails`.

Correction 2026-12-25: Seat A review `6505624418` found load-time `withCardDetails` still ran after `projectTimelineDiaryPage` and `buildTimelineDiaryPhotoDisplayRows`, so a JSON-string `(quick log)` mirror was not hidden during projection and the diary count stayed inflated. Normalization now runs on the fetched rows before those two steps, on initial load and `loadOlder`. The `fix:` line above was rewritten to match. P3 detail-drawer normalization was left untouched.
