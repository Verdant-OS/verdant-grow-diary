```text
TASK SENSORPUSH-BRAVO-BRIDGE-20261204  priority: other  status: OPEN
goal: Live, receive-only SensorPush readings (G2 Wi-Fi gateway + one HTP.xw sensor) into the Vegetation Bravo tent 604edf84-1040-40e2-a31e-cf67640a981e.
why: Matthew asked on 2026-12-04 to start SensorPush work, picked Vegetation Bravo (no live feed there, so no clash with the EcoWitt feed in Vegetation Alpha 78f51773), and said "Build both PRs".
branch: claude/sensorpush-rule-exception-x0etmt (docs exception + this handoff); claude/project-thread-x0etmt (pure rules, bridge script, tests, runbook)
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3189 (docs, draft) and https://github.com/Verdant-OS/verdant-grow-diary/pull/3190 (code, draft)
head_sha: last observed on GitHub 2026-12-04 15:20 CT, before this commit: #3189 (claude/sensorpush-rule-exception-x0etmt) 9b6cad47a7c2915f791718cd65c9b603ccc4c4a8; #3190 (claude/project-thread-x0etmt) fb2519f4e8914d9662513932190fd03c93e9f2a1. #3189's head moves with this commit; read the current head from the PR, not a local checkout.
state: drafts pushed, not reviewed, not merged
current_step: independent review (Seat A and Seat C) at each exact head
next_action: Seat A and Seat C review both PRs; Matthew decides merge; then Matthew's production steps below
post_merge_check: after Matthew's production steps, a dry run of scripts/sensorpush-poll-bridge.ts lists his sensor, then one live run stores temperature_c rows (the bridge sends °F; the server converts and stores °C, with no unit column; SensorPush's original °F value is in raw_payload.temperature_f) and humidity_pct rows with source pi_bridge and device_id sensorpush:<id> on tent 604edf84, plus a server-derived vpd_kpa. NOT_MEASURED until he runs it.
active_writer: Claude thread session for task udf559de66ece018072a4643785106207
decisions: (1) Use the existing signed pi-ingest-readings route, not sensor-ingest-webhook, because the Dashboard evidence filter admits pi_bridge and not webhook rows. (2) Poller runs where Matthew runs the EcoWitt forwarder, with credentials in env vars there; no Supabase secret, no edge function change. (3) Send temperature and humidity only; Verdant derives VPD server-side so every tent uses one formula; SensorPush's own VPD, dewpoint and pressure stay in raw. (4) One envelope per sample so captured_at is the sensor's observed time; replay is idempotent server-side on (bridge, tent, device, metric, captured_at). (5) x-bridge-timestamp is sent as ISO 8601 because verifyBridgeRequest uses Date.parse and its error text says ISO 8601. (6) Humidity at exactly 0 or 100 % is sent degraded in its own envelope, because the server derives VPD only from temperature and humidity in one request and would store 0 kPa with quality ok at 100 %. (7) The SensorPush cursor never passes the time the samples were read, so a sample stamped ahead (or slow posting to Verdant) cannot make the next poll skip readings; such a sample is still sent if it is within 5 minutes. (8) measures stays an array of names, as SensorPush's SamplesRequest schema documents (a Copilot comment suggested a boolean map; rejected with the source).
tried_and_rejected: A scheduled Supabase edge function polling SensorPush (gated edge change, cron, cloud-held vendor password). The webhook route (rows hidden from the Dashboard).
commands: bunx vitest run src/test/sensorpush-sample-rules.test.ts --reporter=dot (locally the Vitest CLI could not start because bun install --frozen-lockfile was refused by the package proxy; bun test ./src/test/sensorpush-sample-rules.test.ts ./src/test/sensorpush-poll-bridge.test.ts ran 31 pass); bun run typecheck; node scripts/assert-ecowitt-only-sensor-direction.mjs
files_touched: docs/ecowitt-only-sensor-direction.md, docs/agents/handoffs/SENSORPUSH-BRAVO-BRIDGE-20261204.md (docs PR); src/lib/sensorPushSampleRules.ts, scripts/sensorpush-poll-bridge.ts, src/test/sensorpush-sample-rules.test.ts, docs/sensorpush-cloud-bridge.md (code PR)
files_remaining: none
blockers: Matthew's steps: accept SensorPush API terms on the SensorPush dashboard; create a pi-ingest bridge credential for tent 604edf84 (production write); set env vars on the machine that runs the bridge. pi-ingest-readings production deployment state is NOT_MEASURED from this session.
open_questions: none in code. SensorPush's own curl examples send the bare access token in Authorization; the script does the same; the first --list-sensors run proves it.
gotchas: SensorPush allows at most one request per minute; the script spaces every SensorPush call at least 61 s apart and caches the access token. A second tent named Vegetation Alpha exists; always use tent UUIDs.
links: https://www.sensorpush.com/gateway-cloud-api
reviewer_seat: none yet
reviewer_sha: none yet
session_state: drafts only; nothing merged, deployed or written to production
claimed_by: Claude thread session, 2026-12-04
owner: Matthew (production steps); branches held by this writer
last_updated: 2026-12-04 15:20 CT, by Claude thread session
```
