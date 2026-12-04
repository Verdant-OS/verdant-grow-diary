# EcoWitt-Only Sensor Direction

**Status:** Active  
**Scope:** Verdant's current physical sensor path.

## Current sensor path

Verdant's active physical sensor direction is **EcoWitt-only**:

```
EcoWitt sensors (WH45 CO2/THP, WH31 temp/RH, WH51 soil moisture, …)
  → EcoWitt gateway / console (GW1100, GW2000, HP25xx, etc.)
  → EcoWitt custom upload  OR  Home Assistant EcoWitt integration
  → Verdant listener / bridge
  → Supabase `sensor_readings`
  → Dashboard / Alerts / AI Doctor / Action Queue
```

This replaces any earlier exploratory SwitchBot examples in copy, presets,
and tests. SwitchBot is **not** an active or planned integration.

## What's preserved

Verdant remains hardware-neutral at the architecture layer. The following
generic concepts are unchanged and supported:

- Manual readings (`source = manual`, optional `manual:<note>` device id)
- CSV import (`source = csv`)
- Demo / simulated data (`source = sim`, never displayed as Live)
- Stale / invalid quality flags
- Home Assistant bridges (`source = home_assistant_bridge` / `ha_forwarded`)
- MQTT bridges (`source = mqtt` / `esp32_mqtt_bridge`)
- Raspberry Pi bridges (`source = pi_bridge`)
- Generic webhook ingest (`source = webhook` / `webhook_generic`)
- ESP32 / ESPHome bridges

EcoWitt is the **only physical hardware example** shown in active copy.

## Manual device presets

Preset device notes shown in `ManualSensorReadingCard`:

- `ecowitt-wh45` — EcoWitt WH45 CO2/THP Monitor
- `ecowitt-wh31` — EcoWitt WH31 Temp/RH Sensor
- `ecowitt-wh51` — EcoWitt WH51 Soil Moisture Sensor
- `ecowitt-gateway` — EcoWitt gateway
- `sensorpush`, `pulse`, `ac-infinity`, `aroya-export`, `handheld-meter`,
  `smart-home-copy`, `memory` (generic, retained)

A manual reading with one of these notes is still labeled
`Manual reading · <note>` — it is **never** upgraded to Live.

## Safety guarantees

This direction does not change any safety contract:

- Manual readings never display as Live.
- Approval-required Action Queue is unchanged.
- No new schema, RLS, edge function, or auth changes.
- No device control. No automation. No `service_role` in client code.
- No new sensor integrations are added by this direction, except the
  SensorPush exception below.

## Exception: SensorPush cloud bridge (Matthew, 2026-12-04)

Matthew approved one exception on 2026-12-04: a receive-only bridge that
reads a SensorPush sensor from SensorPush's official Gateway Cloud API and
sends the readings into Verdant. The first target is the Vegetation Bravo
tent, which has no live EcoWitt feed, so the two vendors never write air
readings into the same tent.

The exception is narrow:

- **Receive-only.** The bridge calls SensorPush's read-only endpoints only:
  sign-in, sensor discovery (`/devices/sensors`, for `--list-sensors`) and
  samples. It never calls a SensorPush write endpoint (such as
  `/tags`) and never controls a device.
- **Existing ingest path.** Readings go through the signed `pi-ingest-readings`
  Edge Function with `source = pi_bridge`. No new schema, RLS, edge function,
  or auth change comes with it.
- **Truthful readings.** Each row keeps the time the sensor observed it and
  a `sensorpush:<sensor id>` device id. Temperature is sent in °F and stored
  as °C; the raw payload keeps SensorPush's original °F and %RH values and
  its other vendor fields. VPD is derived by Verdant, the
  same way as for other air readings.
- **Credentials stay with the grower.** The SensorPush login and the bridge
  credential live only in environment variables where the bridge runs.
  Never in the repository, a prompt, or chat.
- **Copy stays EcoWitt-first.** EcoWitt remains the only hardware example in
  active marketing copy. This exception does not add SensorPush to landing
  pages, guides, or onboarding.

Any other vendor integration still needs its own approval.

## Enforcement

A static safety scan keeps Verdant EcoWitt-only:

- Script: `scripts/assert-ecowitt-only-sensor-direction.mjs`
- CI: `.github/workflows/ecowitt-only-safety-scan.yml`
- Test: `src/test/ecowitt-only-sensor-direction.test.ts`

Any reintroduction of SwitchBot in source, docs, tests, fixtures, prompts,
or workflows fails CI.
