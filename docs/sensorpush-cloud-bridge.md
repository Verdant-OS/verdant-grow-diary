# SensorPush cloud bridge

**Status:** Draft, approved as a narrow exception on 2026-12-04 (see
[`ecowitt-only-sensor-direction.md`](./ecowitt-only-sensor-direction.md)).
**First target:** Vegetation Bravo, tent `604edf84-1040-40e2-a31e-cf67640a981e`.

The bridge reads one SensorPush sensor from SensorPush's official Gateway
Cloud API (`https://api.sensorpush.com/api/v1`) and sends its temperature and
humidity to Verdant's signed `pi-ingest-readings` Edge Function. It is
receive-only: it never calls a SensorPush write endpoint and never controls a
device.

```
SensorPush sensor → SensorPush gateway → SensorPush cloud
  → scripts/sensorpush-poll-bridge.ts (runs on the grower's machine)
  → pi-ingest-readings (HMAC-signed, source = pi_bridge)
  → sensor_readings
```

## What gets stored

| Field         | Value                                                                 |
| ------------- | --------------------------------------------------------------------- |
| `captured_at` | SensorPush's `observed` time for the sample, not the fetch time       |
| `device_id`   | `sensorpush:<sensor id>`                                              |
| `source`      | `pi_bridge`                                                           |
| temperature   | sent in °F (`unit: f`); the server converts to °C                     |
| humidity      | sent in %; exactly 0 or 100 % is kept, marked `degraded`, sent alone  |
| VPD           | derived by the server from temperature and humidity; none on the rail |
| raw payload   | vendor, sensor id, °F, %RH, SensorPush's own VPD, dew point, pressure |

Dropped, never sent as 0: missing or non-numeric values, air temperature
outside −10..50 °C, humidity outside 0..100 %, samples observed more than
5 minutes in the future.

Replays are safe. The server keys each row on bridge, tent, device, metric and
`captured_at`, so a sample fetched twice is stored once.

## Grower steps (production, not done by agents)

1. Sign in to the SensorPush Gateway Cloud Dashboard once and accept its API
   terms. API access stays off until this is done.
2. Create a `pi-ingest-readings` bridge credential allowed for the target tent
   only. This is a production write. Once the `issue-pi-ingest-bridge-credential`
   Edge Function is deployed and `PI_INGEST_SECRET_KEY_V1` (32 random bytes,
   base64 or 64 hex characters) is set in the Edge Function secrets, a signed-in
   owner POSTs `{"tent_id": "<tent UUID>"}` to it with their own session token.
   The response holds `bridge_id` and `secret`, shown once. Keep them only in
   step 3's environment variables. To revoke the credential, set `is_active` to
   false on its row.
3. On the machine that will run the bridge, set these environment variables.
   Never commit them, paste them into chat, or put them in a prompt.

   | Variable                      | Meaning                                                                |
   | ----------------------------- | ---------------------------------------------------------------------- |
   | `SENSORPUSH_EMAIL`            | SensorPush account email                                               |
   | `SENSORPUSH_PASSWORD`         | SensorPush account password                                            |
   | `SENSORPUSH_SENSOR_ID`        | sensor id from `--list-sensors`                                        |
   | `VERDANT_TENT_ID`             | target tent UUID                                                       |
   | `VERDANT_PI_INGEST_URL`       | `https://<ref>.supabase.co/functions/v1/pi-ingest-readings` (see note) |
   | `VERDANT_BRIDGE_ID`           | bridge credential id                                                   |
   | `VERDANT_BRIDGE_SECRET`       | bridge credential secret                                               |
   | `SENSORPUSH_POLL_INTERVAL_MS` | optional, default 300000 (5 min), minimum 120000                       |
   | `SENSORPUSH_BACKFILL_MINUTES` | optional, default 30, maximum 1440                                     |

   Either Supabase URL form works:
   `https://<ref>.supabase.co/functions/v1/pi-ingest-readings` or
   `https://<ref>.functions.supabase.co/pi-ingest-readings`. Supabase removes
   `/functions/v1` before the function sees the request, so the bridge signs
   `/pi-ingest-readings` for both. A signature over the wrong path is refused
   with HTTP 401, and the bridge then keeps its place and sends nothing.

4. Run, in this order:

   ```bash
   bun run scripts/sensorpush-poll-bridge.ts --list-sensors
   bun run scripts/sensorpush-poll-bridge.ts --dry-run --once
   bun run scripts/sensorpush-poll-bridge.ts --once
   bun run scripts/sensorpush-poll-bridge.ts
   ```

   Wait at least a minute between these commands: SensorPush allows one
   request per minute, and a new run does not know when the last one called.
   `--list-sensors` proves the SensorPush sign-in. `--dry-run --once` shows
   which samples would be sent. `--once` sends one cycle; check the tent before
   leaving it running.

## Limits

- SensorPush allows at most one request per minute. The bridge waits at least
  61 seconds between SensorPush calls and reuses its access token for up to
  50 minutes.
- Each cycle reads pages of 20 samples until it is caught up (at most 30
  pages, one per 61 seconds), then sleeps the poll interval. A long backfill
  or a long interval therefore catches up instead of falling behind.
- The bridge only runs while its machine is on. A stopped bridge means no new
  rows, and Verdant's freshness rules show the tent's readings as stale.
- The bridge sends the bare access token in the `Authorization` header, as
  SensorPush's own curl examples do. The first `--list-sensors` run proves it.

## Code

- Pure rules: `src/lib/sensorPushSampleRules.ts`
- Bridge: `scripts/sensorpush-poll-bridge.ts`
- Tests: `src/test/sensorpush-sample-rules.test.ts`
