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
 *     per minute) within one process. Separate runs do not share the
 *     spacing, so wait a minute between commands.
 *
 * Env vars:
 *   SENSORPUSH_EMAIL, SENSORPUSH_PASSWORD   SensorPush account sign-in
 *   SENSORPUSH_SENSOR_ID                    sensor to read (see --list-sensors)
 *   VERDANT_TENT_ID                         target tent UUID
 *   VERDANT_PI_INGEST_URL                   https://<ref>.supabase.co/functions/v1/pi-ingest-readings
 *                                           (signed as /pi-ingest-readings, the path the function sees)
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

export const ACCESS_TOKEN_TTL_MS = 50 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 30_000;
const SAMPLES_PER_CALL = 20;
/**
 * Pages one cycle may read to catch up. At one request per 61 s this is
 * about 30 minutes of calls and 600 samples, enough to drain the largest
 * backfill (1440 one-minute samples) within a few cycles.
 */
export const MAX_PAGES_PER_CYCLE = 30;

/** Everything the bridge touches outside itself, so tests can inject it. */
export interface SensorPushBridgeDeps {
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  readonly now: () => Date;
  readonly sleep: (ms: number) => Promise<void>;
  readonly log: (msg: string) => void;
}

export interface SensorPushBridge {
  listSensors(): Promise<Array<{ id: string; name: string }>>;
  /** One page. Returns the next cursor; throws (cursor unchanged) on failure. */
  pollOnce(cursor: string): Promise<string>;
  /**
   * One cycle: reads pages until SensorPush has nothing more after the
   * cursor (a page shorter than the limit and not truncated), the cursor
   * stops moving, or MAX_PAGES_PER_CYCLE is reached. Never throws: returns
   * the cursor after the last page that fully succeeded, and the error.
   */
  pollCycle(cursor: string): Promise<{ cursor: string; pages: number; error: Error | null }>;
  /** Drop the cached access token so the next call signs in again. */
  resetToken(): void;
}

export function createSensorPushBridge(
  config: SensorPushBridgeConfig,
  mode: SensorPushBridgeMode,
  deps: SensorPushBridgeDeps,
): SensorPushBridge {
  let lastSensorPushRequestAt: number | null = null;
  let accessToken: string | null = null;
  let accessTokenAt = 0;

  async function sensorPushPost(path: string, body: unknown, token: string | null) {
    if (lastSensorPushRequestAt !== null) {
      const wait =
        lastSensorPushRequestAt + SENSORPUSH_MIN_REQUEST_INTERVAL_MS - deps.now().getTime();
      if (wait > 0) await deps.sleep(wait);
    }
    lastSensorPushRequestAt = deps.now().getTime();
    const res = await deps.fetch(`${SENSORPUSH_API_BASE_URL}${path}`, {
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
    return (await res.json()) as unknown;
  }

  async function getAccessToken(): Promise<string> {
    if (accessToken && deps.now().getTime() - accessTokenAt < ACCESS_TOKEN_TTL_MS) {
      return accessToken;
    }
    const auth = (await sensorPushPost(
      "/oauth/authorize",
      { email: config.email, password: config.password },
      null,
    )) as { authorization?: unknown };
    if (typeof auth.authorization !== "string") {
      throw new Error("SensorPush sign-in returned no authorization code");
    }
    const tok = (await sensorPushPost(
      "/oauth/accesstoken",
      { authorization: auth.authorization },
      null,
    )) as { accesstoken?: unknown };
    if (typeof tok.accesstoken !== "string") throw new Error("SensorPush returned no access token");
    accessToken = tok.accesstoken;
    accessTokenAt = deps.now().getTime();
    return accessToken;
  }

  return {
    resetToken() {
      accessToken = null;
    },

    async listSensors() {
      const token = await getAccessToken();
      const sensors = (await sensorPushPost("/devices/sensors", {}, token)) as Record<
        string,
        unknown
      >;
      return Object.entries(sensors ?? {}).map(([id, info]) => ({
        id,
        name:
          info && typeof info === "object" && typeof (info as { name?: unknown }).name === "string"
            ? (info as { name: string }).name
            : "(no name)",
      }));
    },

    async pollOnce(cursor) {
      return (await pollPage(cursor)).cursor;
    },

    async pollCycle(start) {
      let cursor = start;
      let pages = 0;
      try {
        while (pages < MAX_PAGES_PER_CYCLE) {
          const page = await pollPage(cursor);
          pages += 1;
          const moved = page.cursor !== cursor;
          cursor = page.cursor;
          if (!page.more || !moved) break;
        }
        return { cursor, pages, error: null };
      } catch (err) {
        return { cursor, pages, error: err instanceof Error ? err : new Error(String(err)) };
      }
    },
  };

  async function pollPage(cursor: string): Promise<{ cursor: string; more: boolean }> {
    const token = await getAccessToken();
    const json = await sensorPushPost(
      "/samples",
      buildSensorPushSamplesRequestBody({
        sensorId: config.sensorId as string,
        startTime: cursor,
        limit: SAMPLES_PER_CALL,
      }),
      token,
    );
    // The time the samples were read. Both the future check and the cursor
    // use it, so time spent posting to Verdant cannot widen either.
    const fetchedAt = deps.now();
    const parsed = parseSensorPushSamplesResponse(json);
    if (!parsed.ok) throw new Error(`Unexpected samples response: ${parsed.error}`);

    const plan = buildSensorPushEnvelopes({
      samples: parsed.value.samples,
      tentId: config.tentId as string,
      now: fetchedAt,
    });
    for (const s of plan.skipped)
      deps.log(`skipped sample observed=${s.observed} reason=${s.reason}`);

    for (const envelope of plan.envelopes) {
      const summary = `captured_at=${String(envelope.captured_at)} readings=${(envelope.readings as unknown[]).length}`;
      if (mode === "dry-run") {
        deps.log(`dry-run ${summary}`);
        continue;
      }
      const signed = await signSensorPushEnvelope({
        envelope,
        ingestUrl: config.ingestUrl as string,
        bridgeId: config.bridgeId as string,
        bridgeSecret: config.bridgeSecret as string,
        now: deps.now(),
      });
      const res = await deps.fetch(config.ingestUrl as string, {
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
      deps.log(
        `sent ${summary} inserted=${String(out?.inserted)} duplicates=${String(out?.rejected)}`,
      );
    }

    return {
      cursor: nextSensorPushCursor({ previous: cursor, parsed: parsed.value, now: fetchedAt }),
      // startTime fills from the oldest sample, and a full page does not set
      // `truncated`, so a full page means more may be waiting.
      more: parsed.value.truncated || parsed.value.samples.length >= SAMPLES_PER_CALL,
    };
  }
}

async function main(): Promise<number> {
  const args = new Set(process.argv.slice(2));
  const mode: SensorPushBridgeMode = args.has("--list-sensors")
    ? "list-sensors"
    : args.has("--dry-run")
      ? "dry-run"
      : "live";
  const once = args.has("--once") || mode === "list-sensors";

  const parsed = parseSensorPushBridgeConfig(process.env, mode);
  if (!parsed.ok) {
    for (const e of parsed.errors) console.error(`config error: ${e}`);
    return 2;
  }
  const config = parsed.config;
  const deps: SensorPushBridgeDeps = {
    fetch: (url, init) => fetch(url, init),
    now: () => new Date(),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    log: (msg) => console.log(`[sensorpush-bridge ${new Date().toISOString()}] ${msg}`),
  };
  const bridge = createSensorPushBridge(config, mode, deps);

  if (mode === "list-sensors") {
    for (const s of await bridge.listSensors()) console.log(`${s.id}\t${s.name}`);
    return 0;
  }

  let cursor = new Date(Date.now() - config.backfillMinutes * 60_000).toISOString();
  deps.log(
    `mode=${mode} tent=${String(config.tentId)} sensor=${String(config.sensorId)} start=${cursor}`,
  );
  for (;;) {
    const cycle = await bridge.pollCycle(cursor);
    cursor = cycle.cursor;
    if (cycle.error) {
      deps.log(`cycle failed after ${cycle.pages} page(s): ${cycle.error.message}`);
      bridge.resetToken();
      if (once) return 1;
    }
    if (once) return 0;
    await deps.sleep(config.pollIntervalMs);
  }
}

// Bun sets import.meta.main when this file is run directly; importing it
// (tests) never starts the bridge.
const isMain = (import.meta as unknown as { main?: boolean }).main === true;
if (isMain) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(`fatal: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    },
  );
}
