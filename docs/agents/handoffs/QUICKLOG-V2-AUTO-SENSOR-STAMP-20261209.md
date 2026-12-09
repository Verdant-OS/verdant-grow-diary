# QUICKLOG-V2-AUTO-SENSOR-STAMP-20261209

```text
TASK QUICKLOG-V2-AUTO-SENSOR-STAMP-20261209  priority: other  status: OPEN
goal: a new Quick Log V2 Note carries the tent's latest trusted reading as details.sensor, or an explicit details.sensor_context marker that says why none was attached (no tent, not loaded, no data, stale, invalid, not attachable, or the grower typed a reading).
why: One-Tent Loop audit (Cheek, 2026-12-09, thread "Build the closed One-Tent Loop on Verdant's existing tables"). The V2 sheet never attached the tent reading; only legacy QuickLog.tsx had an opt-in toggle.
fix: new pure src/lib/quickLogV2SensorContextRules.ts reuses the legacy trust path (buildQuickLogStripFromTentState -> trustBadge.attachable -> buildSensorSnapshotSavePayload with persistedSensorSourceLabel). QuickLogV2Sheet reads useLatestTentSensorSnapshot only while open, and stamps details after buildQuickLogV2SavePayload, so the marker never counts as Note content. The stamped payload is the journaled payload, so a retry or reload replays it unchanged.
decisions: (1) Freshness stays the canonical 15-minute live window; the Codex prompt's 30-60 minutes is not used. (2) A typed reading wins; no device reading is added beside it (status "manual"). (3) No schema, RPC, Edge, RLS or auth change: quicklog_save_manual already passes details through.
branch: claude/one-tent-loop-sensor-stamp
base: verdant-grow-diary at 80d2825a9c95457ad11874bc184507c8dfc70fa1
tests: src/test/quick-log-v2-sensor-context-rules.test.ts (new). No locked scorer is edited.
commands: bun test src/test/quick-log-v2-sensor-context-rules.test.ts (20 pass, 0 fail). Full vitest, typecheck and lint owed to CI: this box cannot install from the bun.lock tarball mirror (proxy 403). prettier 3.9.6 run on the touched files.
not_in_scope: save toast (slice 2), Timeline no-data badge and source pill (slice 3), stage-day (separate migration PR), AI Doctor (#3227 owner), Action Queue snooze.
post_merge_check: NOT_MEASURED. Signed in as the disposable fixture account: save a photo + note on a tent with a fresh live reading, then reload Timeline; the card shows the sensor chips with the live source. Repeat on a tent with no reading; the saved row's details.sensor_context reads status none.
reviewer_seat: Seat A at the exact head (client-only change), then Cheek's yes naming PR and SHA; UK Cheese merges.
claimed_by: Claude (One-Tent Loop thread), 2026-12-09 13:25 UTC
owner: Claude (One-Tent Loop thread)
last_updated: 2026-12-09 13:25 UTC
```
