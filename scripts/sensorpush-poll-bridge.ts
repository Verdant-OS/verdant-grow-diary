// shebang stripped for vitest compatibility — run with: bun run scripts/sensorpush-poll-bridge.ts
/**
 * SensorPush cloud bridge (receive-only)
 * --------------------------------------
 * Reads one SensorPush sensor from SensorPush's official Gateway Cloud API
 * and sends its temperature and humidity to Verdant's signed
 * `pi-ingest-readings` Edge Function for one tent. Approved as a narrow
 * exception on 2026-12-04; see docs/sensorpush-cloud-bridge.md.
 *
 * SAFETY:
 *   - Calls only SensorPush sign-in, sensor list and samples endpoints.
 *     Never a SensorPush write endpoint. No device control. No automation.
 *   - No Supabase client and no service-role key. Verdant decides the owner
 *     from the bridge credential.
 *   - Never logs the SensorPush password or access token, the bridge
 *     secret, or request signatures.
 *   - At most one SensorPush request per 61 seconds (vendor limit is one
 *     per minute).
 *
 * Env vars:
 *   SENSORPUSH_EMAIL, SENSORPUSH_PASSWORD   SensorPush account sign-in
 *   SENSORPUSH_SENSOR_ID                    sensor to read (see --list-sensors)
 *   VERDANT_TENT_ID                         target tent UUID
 *   VERDANT_PI_INGEST_URL                   https://.../functions/v1/pi-ingest-readings
 *   VERDANT_BRIDGE_ID, VERDANT_BRIDGE_SECRET  pi-ingest bridge credential
 *   SENSORPUSH_POLL_INTERVAL_MS             optional, default 300000, min 120000
 *   SENSORPUSH_BACKFILL_MINUTES             optional, default 30, max 1440
 *
 * Flags:
 *   --list-sensors   print sensor ids and names, then exit (needs only sign-in vars)
 *   --dry-run        fetch and map samples, print a summary, never POST to Verdant
 *   --once           run one poll cycle, then exit
 */

import {
  SENSORPUSH_API_BASE_URL,
  SENSORPUSH_MIN_REQUEST_INTERVAL_MS,
  buildSensorPushEnvelopes,
  buildSensorPushSamplesRequestBody,
  nextSensorPushCursor,
  parseSensorPushBridgeConfig,
  parseSensorPushSamplesResponse,
  signSensorPushEnvelope,
  type SensorPushBridgeConfig,
  type SensorPushBridgeMode,
} from "../src/lib/sensorPushSampleRules";

const ACCESS_TOKEN_TTL_MS = 50 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 30_000;
const SAMPLES_PER_CALL = 20;

const args = new Set(process.argv.slice(2));
const mode: SensorPushBridgeMode = args.has("--list-sensors")
  ? "list-sensors"
  : args.has("--dry-run")
    ? "dry-run"
    : "live";
const once = args.has("--once") || mode === "list-sensors";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (msg: string) => console.log(`[sensorpush-bridge ${new Date().toISOString()}] ${msg}`);

let lastSensorPushRequestAt = 0;
let accessToken: string | null = null;
let accessTokenAt = 0;

async function sensorPushPost(path: string, body: unknown, token: string | null): Promise<unknown> {
  const wait = lastSensorPushRequestAt + SENSORPUSH_MIN_REQUEST_INTERVAL_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastSensorPushRequestAt = Date.now();
  const res = await fetch(`${SENSORPUSH_API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      // SensorPush's own curl examples send the bare access token, not "Bearer <token>".
      ...(token ? { authorization: token } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`SensorPush ${path} answered HTTP ${res.status}`);
  return res.json();
}

async function getAccessToken(config: SensorPushBridgeConfig): Promise<string> {
  if (accessToken && Date.now() - accessTokenAt < ACCESS_TOKEN_TTL_MS) return accessToken;
  const auth = (await sensorPushPost(
    "/oauth/authorize",
    { email: config.email, password: config.password },
    null,
  )) as { authorization?: unknown };
  if (typeof auth.authorization !== "string")
    throw new Error("SensorPush sign-in returned no authorization code");
  const tok = (await sensorPushPost(
    "/oauth/accesstoken",
    { authorization: auth.authorization },
    null,
  )) as {
    accesstoken?: unknown;
  };
  if (typeof tok.accesstoken !== "string") throw new Error("SensorPush returned no access token");
  accessToken = tok.accesstoken;
  accessTokenAt = Date.now();
  return accessToken;
}

async function listSensors(config: SensorPushBridgeConfig): Promise<void> {
  const token = await getAccessToken(config);
  const sensors = (await sensorPushPost("/devices/sensors", {}, token)) as Record<string, unknown>;
  for (const [id, info] of Object.entries(sensors ?? {})) {
    const name =
      info && typeof info === "object" && typeof (info as { name?: unknown }).name === "string"
        ? (info as { name: string }).name
        : "(no name)";
    console.log(`${id}\t${name}`);
  }
}

async function pollOnce(config: SensorPushBridgeConfig, cursor: string): Promise<string> {
  const token = await getAccessToken(config);
  const json = await sensorPushPost(
    "/samples",
    buildSensorPushSamplesRequestBody({
      sensorId: config.sensorId as string,
      startTime: cursor,
      limit: SAMPLES_PER_CALL,
    }),
    token,
  );
  const parsed = parseSensorPushSamplesResponse(json);
  if (!parsed.ok) throw new Error(`Unexpected samples response: ${parsed.error}`);

  const plan = buildSensorPushEnvelopes({
    samples: parsed.value.samples,
    tentId: config.tentId as string,
    now: new Date(),
  });
  for (const s of plan.skipped) log(`skipped sample observed=${s.observed} reason=${s.reason}`);

  for (const envelope of plan.envelopes) {
    const summary = `captured_at=${String(envelope.captured_at)} readings=${(envelope.readings as unknown[]).length}`;
    if (mode === "dry-run") {
      log(`dry-run ${summary}`);
      continue;
    }
    const signed = await signSensorPushEnvelope({
      envelope,
      ingestUrl: config.ingestUrl as string,
      bridgeId: config.bridgeId as string,
      bridgeSecret: config.bridgeSecret as string,
      now: new Date(),
    });
    const res = await fetch(config.ingestUrl as string, {
      method: "POST",
      headers: signed.headers,
      body: signed.body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) {
      // Keep the cursor where it was so the same samples are retried next cycle.
      throw new Error(`Verdant ingest answered HTTP ${res.status} for ${summary}`);
    }
    const out = (await res.json().catch(() => null)) as {
      inserted?: unknown;
      rejected?: unknown;
    } | null;
    log(`sent ${summary} inserted=${String(out?.inserted)} duplicates=${String(out?.rejected)}`);
  }

  return nextSensorPushCursor({ previous: cursor, parsed: parsed.value, now: new Date() });
}

async function main(): Promise<number> {
  const parsed = parseSensorPushBridgeConfig(process.env, mode);
  if (!parsed.ok) {
    for (const e of parsed.errors) console.error(`config error: ${e}`);
    return 2;
  }
  const config = parsed.config;

  if (mode === "list-sensors") {
    await listSensors(config);
    return 0;
  }

  let cursor = new Date(Date.now() - config.backfillMinutes * 60_000).toISOString();
  log(
    `mode=${mode} tent=${String(config.tentId)} sensor=${String(config.sensorId)} start=${cursor}`,
  );
  for (;;) {
    try {
      cursor = await pollOnce(config, cursor);
    } catch (err) {
      log(`cycle failed: ${err instanceof Error ? err.message : String(err)}`);
      accessToken = null;
      if (once) return 1;
    }
    if (once) return 0;
    await sleep(config.pollIntervalMs);
  }
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(`fatal: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  },
);
