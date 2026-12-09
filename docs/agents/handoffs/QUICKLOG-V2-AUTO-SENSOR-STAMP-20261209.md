# QUICKLOG-V2-AUTO-SENSOR-STAMP-20261209

```text
TASK QUICKLOG-V2-AUTO-SENSOR-STAMP-20261209  priority: other  status: OPEN
goal: a new Quick Log V2 Note carries the tent's reading as details.sensor when one was taken within #3233's window, or #3233's own no-recent marker when a loaded reading is outside it.
why: One-Tent Loop audit (Cheek, 2026-12-09). The V2 sheet never attached the tent reading; only legacy QuickLog.tsx had the opt-in toggle.
round_2 (Cheek via coordinator, 2026-12-09 9:55 AM CT): "Change #3230 to read #3233's shape and stop writing its own. If it needs another field, propose adding it to #3233. Don't fork the key."
fix: rebuilt on #3233 (head bfb3abcf237b814fc796f48c38525c6a6a75dcf9). New pure src/lib/quickLogV2SensorContextRules.ts calls #3233's resolveQuickLogAttachWiring(snapshot, logTime, true) and returns #3233's snapshotAttach value: {kind:"attach", sensor: buildSensorSnapshotSavePayload(...)} or {kind:"none", sensor_context: QUICK_LOG_NO_RECENT_SENSOR_CONTEXT}. QuickLogV2Sheet reads useLatestTentSensorSnapshot only while open and passes snapshotAttach into buildQuickLogV2SavePayload for Note saves. The round-1 versioned sensor_context shape is gone.
decisions: (1) The window is #3233's: 60 minutes back, 5 minutes forward, against the log's own time, so a backdated note gets the reading near it. (2) A typed reading wins; nothing is attached and no marker is written. (3) No tent, or a loader that is idle, loading, empty or error, writes neither; that is "not read", not "no recent data". (4) The Live label keeps the 15-minute canon; attaching never makes a reading Live. (5) No schema, RPC, Edge, RLS or auth change.
round_3 (Copilot at ab1eebc3): the saved age, freshness, status and badge are now recomputed at the moment of saving (reageSensorSnapshotForSave in quickLogV2SensorContextRules.ts; the edge-mirrored latestSensorSnapshotRules.ts is unchanged), so a sheet left open no longer saves an old Live badge. The attach window still uses the log's time. V2 retries replay the stored payload, so the retry-key finding (QuickLog.tsx) is #3233's. Nested metrics on Timeline cards are read by #3234's projection.
proposal_for_3233 (not built here): an optional reason on the marker (for example "not_loaded" or "typed_reading") would let the Timeline say why a note has no reading. Only if #3233's owner wants it.
stacked: on #3233. Until #3233 merges, this PR's diff includes #3233's commits.
tests: src/test/quick-log-v2-sensor-context-rules.test.ts (new). No locked test or scorer is edited.
commands: bun test on the new file plus quicklog-snapshot-attach-window, quick-log-typed-temperature-rules and quicklog-timeline-roundtrip: 52 pass, 0 fail. Typecheck, jsdom tests and lint run in CI (this box has no tsc). prettier 3.9.6 on the touched files.
not_in_scope: save toast, Timeline no-data badge, stage-day (#3231), Reading at save (#3234), AI Doctor (#3227 owner), Action Queue.
post_merge_check: NOT_MEASURED. On the disposable fixture account: save a note on a tent with a reading under an hour old, reload Timeline, the card shows the reading. Save a note on a tent whose newest reading is over an hour old; the row's details.sensor_context equals #3233's marker.
reviewer_seat: Seat A at the exact head (client-only), then Cheek's yes naming the PR and full SHA; UK Cheese merges, after #3233.
claimed_by: Claude (One-Tent Loop thread), 2026-12-09 13:25 UTC
owner: Claude (One-Tent Loop thread)
last_updated: 2026-12-09 16:45 UTC
```
