/**
 * sensorPushSampleRules — pure mapping from SensorPush Gateway Cloud API
 * `/samples` responses to `pi-ingest-readings` request envelopes.
 *
 * STRICT SCOPE:
 *  - Receive-only. Nothing here calls SensorPush or Verdant; the bridge
 *    script (`scripts/sensorpush-poll-bridge.ts`) does the I/O.
 *  - No React, no Supabase, no clock reads: `now` is always injected.
 *  - Exception approved by Matthew on 2026-12-04; see
 *    `docs/ecowitt-only-sensor-direction.md` and
 *    `docs/sensorpush-cloud-bridge.md`.
 *
 * Truth rules:
 *  - `captured_at` is the time SensorPush says the sensor observed the
 *    sample, never the time the bridge fetched it.
 *  - Temperature is sent in °F with unit `f`, as SensorPush reports it; the
 *    server converts it. Humidity is sent in %.
 *  - VPD is NOT sent. The server derives VPD from temperature and humidity
 *    with the same formula it uses for every other tent. SensorPush's own
 *    VPD, dew point and barometric pressure stay in `raw` only.
 *  - A value that is missing or not a finite number is left out, never
 *    sent as 0. Air temperature outside −10..50 °C is dropped. Humidity
 *    outside 0..100 % is dropped; exactly 0 or 100 % is kept but marked
 *    `degraded`, because a rail reading is real but not healthy.
 *  - One envelope per sample, so replaying the same sample yields the same
 *    envelope and the server's idempotency keys reject the duplicate.
 */

import { buildSigningString, computeHmacSha256Hex } from "./piIngestAuthRules";
import type { PiIngestRequestEnvelope } from "./piIngestRequestRules";

// ----------------------------- Constants -----------------------------

export const SENSORPUSH_API_BASE_URL = "https://api.sensorpush.com/api/v1" as const;

/** SensorPush documents a limit of one request per minute. */
export const SENSORPUSH_MIN_REQUEST_INTERVAL_MS = 61_000;

export const SENSORPUSH_DEVICE_ID_PREFIX = "sensorpush:" as const;

/** Same plausibility window the EcoWitt custom-upload planner uses for air. */
export const SENSORPUSH_AIR_TEMP_MIN_C = -10;
export const SENSORPUSH_AIR_TEMP_MAX_C = 50;

/** Matches the server's future tolerance for `captured_at`. */
export const SENSORPUSH_FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

// ----------------------------- Types -----------------------------

export interface SensorPushSample {
  readonly sensorId: string;
  /** Canonical ISO 8601 UTC of the vendor `observed` field. */
  readonly observed: string;
  readonly temperatureF: number | null;
  readonly humidityPct: number | null;
  readonly vpdKpa: number | null;
  readonly dewpointF: number | null;
  readonly barometricPressureInHg: number | null;
}

export interface ParsedSensorPushSamples {
  readonly samples: readonly SensorPushSample[];
  readonly truncated: boolean;
  readonly lastTime: string | null;
}

export type SensorPushParseResult =
  | { readonly ok: true; readonly value: ParsedSensorPushSamples }
  | { readonly ok: false; readonly error: string };

export type SensorPushSkipReason = "invalid_observed" | "observed_in_future" | "no_usable_readings";

export interface SensorPushEnvelopePlan {
  readonly envelopes: readonly PiIngestRequestEnvelope[];
  readonly skipped: ReadonlyArray<{
    readonly observed: string;
    readonly reason: SensorPushSkipReason;
  }>;
}

// ----------------------------- Helpers -----------------------------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function finiteOrNull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function canonicalIso(v: unknown): string | null {
  if (typeof v !== "string" || v.trim() === "") return null;
  const ms = Date.parse(v);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function fahrenheitToCelsius(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function sensorPushDeviceId(sensorId: string): string {
  return `${SENSORPUSH_DEVICE_ID_PREFIX}${sensorId}`;
}

// ----------------------------- Config -----------------------------

export const SENSORPUSH_DEFAULT_POLL_INTERVAL_MS = 5 * 60 * 1000;
export const SENSORPUSH_MIN_POLL_INTERVAL_MS = 2 * 60 * 1000;
export const SENSORPUSH_DEFAULT_BACKFILL_MINUTES = 30;
export const SENSORPUSH_MAX_BACKFILL_MINUTES = 24 * 60;

export interface SensorPushBridgeConfig {
  readonly email: string;
  readonly password: string;
  /** Absent only in `--list-sensors` mode. */
  readonly sensorId: string | null;
  readonly ingestUrl: string | null;
  readonly bridgeId: string | null;
  readonly bridgeSecret: string | null;
  readonly tentId: string | null;
  readonly pollIntervalMs: number;
  readonly backfillMinutes: number;
}

export type SensorPushBridgeMode = "list-sensors" | "dry-run" | "live";

/**
 * Read bridge settings from environment variables. Error messages name the
 * missing variable, never its value, so secrets cannot leak into logs.
 */
export function parseSensorPushBridgeConfig(
  env: Readonly<Record<string, string | undefined>>,
  mode: SensorPushBridgeMode,
):
  | { readonly ok: true; readonly config: SensorPushBridgeConfig }
  | { readonly ok: false; readonly errors: readonly string[] } {
  const errors: string[] = [];
  const get = (name: string) => {
    const v = env[name];
    return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
  };
  const need = (name: string, when: boolean) => {
    const v = get(name);
    if (when && v === null) errors.push(`${name} is required`);
    return v;
  };

  const email = need("SENSORPUSH_EMAIL", true);
  const password = env.SENSORPUSH_PASSWORD ?? "";
  if (password === "") errors.push("SENSORPUSH_PASSWORD is required");
  const polling = mode !== "list-sensors";
  const sensorId = need("SENSORPUSH_SENSOR_ID", polling);
  const tentId = need("VERDANT_TENT_ID", polling);
  const live = mode === "live";
  const ingestUrl = need("VERDANT_PI_INGEST_URL", live);
  const bridgeId = need("VERDANT_BRIDGE_ID", live);
  const bridgeSecret = env.VERDANT_BRIDGE_SECRET ?? null;
  if (live && !bridgeSecret) errors.push("VERDANT_BRIDGE_SECRET is required");

  if (ingestUrl !== null) {
    let url: URL | null = null;
    try {
      url = new URL(ingestUrl);
    } catch {
      url = null;
    }
    if (!url || url.protocol !== "https:" || !url.pathname.endsWith("/pi-ingest-readings")) {
      errors.push("VERDANT_PI_INGEST_URL must be an https URL ending in /pi-ingest-readings");
    }
  }

  const intervalRaw = get("SENSORPUSH_POLL_INTERVAL_MS");
  const pollIntervalMs =
    intervalRaw === null ? SENSORPUSH_DEFAULT_POLL_INTERVAL_MS : Number(intervalRaw);
  if (!Number.isInteger(pollIntervalMs) || pollIntervalMs < SENSORPUSH_MIN_POLL_INTERVAL_MS) {
    errors.push(
      `SENSORPUSH_POLL_INTERVAL_MS must be a whole number of at least ${SENSORPUSH_MIN_POLL_INTERVAL_MS}`,
    );
  }
  const backfillRaw = get("SENSORPUSH_BACKFILL_MINUTES");
  const backfillMinutes =
    backfillRaw === null ? SENSORPUSH_DEFAULT_BACKFILL_MINUTES : Number(backfillRaw);
  if (
    !Number.isInteger(backfillMinutes) ||
    backfillMinutes < 0 ||
    backfillMinutes > SENSORPUSH_MAX_BACKFILL_MINUTES
  ) {
    errors.push(
      `SENSORPUSH_BACKFILL_MINUTES must be a whole number from 0 to ${SENSORPUSH_MAX_BACKFILL_MINUTES}`,
    );
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    config: {
      email: email as string,
      password,
      sensorId,
      ingestUrl,
      bridgeId,
      bridgeSecret,
      tentId,
      pollIntervalMs,
      backfillMinutes,
    },
  };
}

// ----------------------------- Requests -----------------------------

/**
 * Body for `POST /samples`. Passing `startTime` makes the result continuable
 * (SensorPush returns `truncated` + `last_time`); measures are limited to the
 * ones Verdant stores or keeps as raw context.
 */
export function buildSensorPushSamplesRequestBody(input: {
  readonly sensorId: string;
  readonly startTime: string;
  readonly limit: number;
}): Record<string, unknown> {
  return {
    sensors: [input.sensorId],
    startTime: input.startTime,
    limit: input.limit,
    measures: ["temperature", "humidity", "vpd", "dewpoint", "barometric_pressure"],
  };
}

// ----------------------------- Parsing -----------------------------

/**
 * Parse a `/samples` JSON response. Unknown shapes fail closed. Samples are
 * returned sorted by observed time (then sensor id) so output is stable.
 */
export function parseSensorPushSamplesResponse(json: unknown): SensorPushParseResult {
  if (!isRecord(json)) return { ok: false, error: "samples response is not a JSON object" };
  const sensors = json.sensors;
  if (sensors === undefined && json.status !== "OK") {
    // Only a completed response with no samples may omit `sensors`; anything
    // else (an error object, `{}`) is not a successful empty read.
    return { ok: false, error: "samples response has no 'sensors' and no OK status" };
  }
  if (sensors !== undefined && !isRecord(sensors)) {
    return { ok: false, error: "samples response 'sensors' is not an object" };
  }
  const samples: SensorPushSample[] = [];
  for (const [sensorId, list] of Object.entries(sensors ?? {})) {
    if (!Array.isArray(list)) {
      return { ok: false, error: "samples for a sensor are not a list" };
    }
    for (const raw of list) {
      if (!isRecord(raw)) continue;
      samples.push({
        sensorId,
        observed: canonicalIso(raw.observed) ?? String(raw.observed ?? ""),
        temperatureF: finiteOrNull(raw.temperature),
        humidityPct: finiteOrNull(raw.humidity),
        vpdKpa: finiteOrNull(raw.vpd),
        dewpointF: finiteOrNull(raw.dewpoint),
        barometricPressureInHg: finiteOrNull(raw.barometric_pressure),
      });
    }
  }
  samples.sort((a, b) =>
    a.observed === b.observed
      ? a.sensorId.localeCompare(b.sensorId)
      : a.observed.localeCompare(b.observed),
  );
  return {
    ok: true,
    value: {
      samples,
      truncated: json.truncated === true,
      lastTime: canonicalIso(json.last_time),
    },
  };
}

// ----------------------------- Envelopes -----------------------------

/**
 * Build one `pi_bridge` envelope per sample for the given tent. Never sets
 * `user_id`: the server derives the owner from the bridge credential.
 */
export function buildSensorPushEnvelopes(input: {
  readonly samples: readonly SensorPushSample[];
  readonly tentId: string;
  readonly now: Date;
}): SensorPushEnvelopePlan {
  const envelopes: PiIngestRequestEnvelope[] = [];
  const skipped: Array<{ observed: string; reason: SensorPushSkipReason }> = [];
  const nowMs = input.now.getTime();

  for (const s of input.samples) {
    const observedMs = Date.parse(s.observed);
    if (!Number.isFinite(observedMs) || canonicalIso(s.observed) !== s.observed) {
      skipped.push({ observed: s.observed, reason: "invalid_observed" });
      continue;
    }
    if (observedMs - nowMs > SENSORPUSH_FUTURE_TOLERANCE_MS) {
      skipped.push({ observed: s.observed, reason: "observed_in_future" });
      continue;
    }

    type Reading = { metric: string; value: number; unit: string; quality?: string };
    const readings: Reading[] = [];
    let railHumidity: Reading | null = null;
    if (s.temperatureF !== null) {
      const c = fahrenheitToCelsius(s.temperatureF);
      if (c >= SENSORPUSH_AIR_TEMP_MIN_C && c <= SENSORPUSH_AIR_TEMP_MAX_C) {
        readings.push({ metric: "temperature_c", value: s.temperatureF, unit: "f" });
      }
    }
    if (s.humidityPct !== null && s.humidityPct >= 0 && s.humidityPct <= 100) {
      if (s.humidityPct === 0 || s.humidityPct === 100) {
        // A railed humidity is kept but marked degraded, and sent in its own
        // envelope: the server derives VPD only from a temperature and a
        // humidity in the same request, and VPD from a railed reading
        // (0 kPa at 100 %) would read as healthy.
        railHumidity = {
          metric: "humidity_pct",
          value: s.humidityPct,
          unit: "%",
          quality: "degraded",
        };
      } else {
        readings.push({ metric: "humidity_pct", value: s.humidityPct, unit: "%" });
      }
    }
    if (readings.length === 0 && railHumidity === null) {
      skipped.push({ observed: s.observed, reason: "no_usable_readings" });
      continue;
    }

    const raw = {
      vendor: "sensorpush",
      ingest_path: "sensorpush_cloud_bridge",
      sensor_id: s.sensorId,
      observed: s.observed,
      temperature_f: s.temperatureF,
      humidity_pct: s.humidityPct,
      vendor_vpd_kpa: s.vpdKpa,
      dewpoint_f: s.dewpointF,
      barometric_pressure_inhg: s.barometricPressureInHg,
    };
    for (const group of [readings, railHumidity ? [railHumidity] : []]) {
      if (group.length === 0) continue;
      envelopes.push({
        tent_id: input.tentId,
        device_id: sensorPushDeviceId(s.sensorId),
        captured_at: s.observed,
        source: "pi_bridge",
        readings: group,
        raw,
      });
    }
  }

  return { envelopes, skipped };
}

/**
 * The path `pi-ingest-readings` verifies the signature against. Supabase's
 * gateway removes `/functions/v1` before the function sees the request, so
 * the function's own `new URL(req.url).pathname` is `/pi-ingest-readings`
 * whether the bridge posts to `https://<ref>.supabase.co/functions/v1/...`
 * or `https://<ref>.functions.supabase.co/...`. Signing the URL's own path
 * would make every live post fail with HTTP 401.
 */
export function piIngestSigningPath(ingestUrl: string): string {
  const path = new URL(ingestUrl).pathname;
  return path.startsWith("/functions/v1/") ? path.slice("/functions/v1".length) : path;
}

/**
 * Sign one envelope for `pi-ingest-readings`. The signature covers the exact
 * body string returned here, so callers must send `body` unchanged. The
 * timestamp is ISO 8601 because the server parses it with `Date.parse`.
 */
export async function signSensorPushEnvelope(input: {
  readonly envelope: PiIngestRequestEnvelope;
  readonly ingestUrl: string;
  readonly bridgeId: string;
  readonly bridgeSecret: string;
  readonly now: Date;
}): Promise<{ readonly body: string; readonly headers: Readonly<Record<string, string>> }> {
  const body = JSON.stringify(input.envelope);
  const timestamp = input.now.toISOString();
  const path = piIngestSigningPath(input.ingestUrl);
  const signature = await computeHmacSha256Hex(
    input.bridgeSecret,
    buildSigningString("POST", path, timestamp, body),
  );
  return {
    body,
    headers: {
      "content-type": "application/json",
      "x-bridge-id": input.bridgeId,
      "x-bridge-signature": signature,
      "x-bridge-timestamp": timestamp,
    },
  };
}

/**
 * Next `startTime` for SensorPush: the newest observed time already handled,
 * never moving backwards. A truncated response continues from `last_time`.
 * The cursor never passes `now` (when the samples were read): a sample
 * stamped even slightly ahead is still sent, but cannot make the next poll
 * skip readings observed before it.
 */
export function nextSensorPushCursor(input: {
  readonly previous: string;
  readonly parsed: ParsedSensorPushSamples;
  readonly now: Date;
}): string {
  let best = input.previous;
  const limitMs = input.now.getTime();
  const consider = (iso: string | null) => {
    if (!iso) return;
    const ms = Date.parse(iso);
    if (Number.isFinite(ms) && ms <= limitMs && ms > Date.parse(best)) best = iso;
  };
  for (const s of input.parsed.samples) consider(canonicalIso(s.observed));
  if (input.parsed.truncated) consider(input.parsed.lastTime);
  return best;
}
