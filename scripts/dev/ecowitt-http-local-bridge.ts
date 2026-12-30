#!/usr/bin/env -S bun run
/**
 * Local EcoWitt HTTP → MQTT bridge (Windows-safe workaround).
 *
 * Purpose:
 *   Replace Python `ecowitt2mqtt` on machines where the asyncio
 *   `add_reader` Windows Proactor incompatibility prevents the Python
 *   bridge from publishing. Receives EcoWitt "Customized upload" POSTs
 *   on a local HTTP endpoint and republishes them as JSON onto a local
 *   MQTT broker so the existing Verdant dry-run runner can consume
 *   them downstream.
 *
 * Hard safety rules (enforced by tests):
 *   - No Supabase SDK import. No service_role. No direct DB writes.
 *   - No Action Queue writes. No alert creation. No automation.
 *   - No call to the Verdant ingest webhook. No bridge token use.
 *   - Logs never include raw env secrets or MQTT password.
 *   - This bridge only moves local HTTP -> local MQTT.
 *
 * CLI flags:
 *   --port <n>          (default 8080 or ECOWITT_HTTP_PORT)
 *   --endpoint <path>   (default /data/report or ECOWITT_HTTP_ENDPOINT)
 *   --mqtt-url <url>    (default mqtt://127.0.0.1:1883 or ECOWITT_MQTT_URL)
 *   --topic <topic>     (default ecowitt/grow or ECOWITT_MQTT_TOPIC)
 *   --dry-run           Parse + log only. Do not publish to MQTT.
 *   --once              Exit after first successfully handled POST.
 *   --always-on         Unattended mode. Needs ECOWITT_HTTP_PATH_TOKEN and
 *                       ECOWITT_HTTP_SOIL_CHANNELS, and refuses to start without them.
 *                       Accepts uploads on /ew/<path token> only, checks every field,
 *                       refuses exact copies, and passes on the listed soil channels only.
 *                       Uploads in about the first two minutes after a start are not
 *                       passed on, so a copy from before a restart cannot be used again.
 *                       The path travels over plain HTTP: it is a bearer value, not proof
 *                       of the sender. See ecowitt-http-receiver-guard.ts.
 *
 * Every mode caps body size, body read time and request rate, and never logs a
 * custom endpoint. The connection cap and the header timeout work in Node only:
 * Bun ignored them when tried.
 */

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import {
  checkUpload,
  GuardConfigError,
  guardedPathMatches,
  MAX_BODY_BYTES,
  MAX_CONNECTIONS,
  PUBLISH_TIMEOUT_MS,
  RATE_LIMIT,
  readGuardConfig,
  ReplayGuard,
  REQUEST_TIMEOUT_MS,
  RollingRateLimiter,
  type GuardConfig,
} from "./ecowitt-http-receiver-guard";

export const DEFAULT_HTTP_PORT = 8080;
export const DEFAULT_HTTP_ENDPOINT = "/data/report";
export const DEFAULT_MQTT_URL = "mqtt://127.0.0.1:1883";
export const DEFAULT_MQTT_TOPIC = "ecowitt/grow";
export const TRANSPORT = "ecowitt_http_local_bridge";

export interface BridgeFlags {
  port: number;
  endpoint: string;
  mqttUrl: string;
  topic: string;
  dryRun: boolean;
  once: boolean;
  showRaw: boolean;
  mqttUsername: string | null;
  mqttPassword: string | null;
  /** Set only with --always-on. */
  guard?: GuardConfig | null;
}

export function parseFlags(
  argv: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): BridgeFlags {
  const get = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    if (i >= 0 && i + 1 < argv.length) return argv[i + 1];
    return undefined;
  };
  const portRaw = get("--port") ?? env.ECOWITT_HTTP_PORT;
  const port = portRaw ? Number(portRaw) : DEFAULT_HTTP_PORT;
  return {
    port: Number.isFinite(port) && port > 0 ? port : DEFAULT_HTTP_PORT,
    endpoint: get("--endpoint") ?? env.ECOWITT_HTTP_ENDPOINT ?? DEFAULT_HTTP_ENDPOINT,
    mqttUrl: get("--mqtt-url") ?? env.ECOWITT_MQTT_URL ?? DEFAULT_MQTT_URL,
    topic: get("--topic") ?? env.ECOWITT_MQTT_TOPIC ?? DEFAULT_MQTT_TOPIC,
    dryRun: argv.includes("--dry-run"),
    once: argv.includes("--once"),
    showRaw: argv.includes("--show-raw"),
    mqttUsername: env.ECOWITT_MQTT_USERNAME ?? null,
    mqttPassword: env.ECOWITT_MQTT_PASSWORD ?? null,
    guard: readGuardConfig(argv, env),
  };
}

/** Strip userinfo from an mqtt:// URL so logs never leak credentials. */
export function redactBrokerUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.username || u.password) {
      u.username = "";
      u.password = "";
      return u.toString();
    }
    return url;
  } catch {
    return url;
  }
}

/** Normalize trailing slash: /data/report and /data/report/ both match. */
export function pathMatches(requestPath: string, endpoint: string): boolean {
  const strip = (s: string) => s.replace(/\/+$/g, "") || "/";
  // Drop querystring.
  const onlyPath = requestPath.split("?")[0] ?? requestPath;
  return strip(onlyPath) === strip(endpoint);
}

/**
 * Parse an EcoWitt POST body into a plain key/value object.
 * Supports application/x-www-form-urlencoded (default EcoWitt customized
 * upload format) and JSON for manual testing.
 */
export function parseEcowittBody(
  body: string,
  contentType: string | undefined,
): Record<string, string | number> | null {
  const ct = (contentType ?? "").toLowerCase();
  if (!body || body.length === 0) return null;

  try {
    if (ct.includes("application/json")) {
      const obj = JSON.parse(body) as Record<string, unknown>;
      if (!obj || typeof obj !== "object") return null;
      const out: Record<string, string | number> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === "number" || typeof v === "string") out[k] = v;
        else if (v != null) out[k] = String(v);
      }
      return Object.keys(out).length > 0 ? out : null;
    }
  } catch {
    return null;
  }

  // Form-urlencoded or raw key=value&key=value (EcoWitt default).
  const out: Record<string, string | number> = {};
  for (const pair of body.split("&")) {
    if (!pair) continue;
    const eq = pair.indexOf("=");
    if (eq < 0) continue;
    let k: string;
    let v: string;
    try {
      k = decodeURIComponent(pair.slice(0, eq).replace(/\+/g, " ")).trim();
      v = decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, " "));
    } catch {
      // A bad escape such as `%zz` used to escape as an unhandled rejection.
      return null;
    }
    if (k.length === 0) continue;
    // The PASSKEY is a credential, not a reading: a digits-only key such as
    // "000012345678" must reach the forwarder unchanged (Codex P2 on #2335).
    if (/^passkey$/i.test(k)) {
      out[k] = v;
      continue;
    }
    const num = Number(v);
    out[k] = Number.isFinite(num) && v.trim() !== "" ? num : v;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export interface MqttMessage {
  topic: string;
  payload: string;
  metricKeys: string[];
  receivedAt: string;
}

/** Build the JSON message published to MQTT for the dry-run runner. */
export function buildMqttMessage(
  parsed: Record<string, string | number>,
  topic: string,
  now: Date = new Date(),
): MqttMessage {
  const receivedAt = now.toISOString();
  const message = {
    ...parsed,
    received_at: receivedAt,
    transport: TRANSPORT,
    topic,
  };
  const metricKeys = Object.keys(parsed).filter((k) => typeof parsed[k] === "number");
  return {
    topic,
    payload: JSON.stringify(message),
    metricKeys,
    receivedAt,
  };
}

export interface MqttPublisher {
  publish(topic: string, payload: string): Promise<void>;
  end(): Promise<void>;
}

/** Test seam: callers may inject a fake publisher. */
export type PublisherFactory = (flags: BridgeFlags) => Promise<MqttPublisher>;

/** MQTT client options. The unattended mode never queues readings while the broker is away. */
export function mqttClientOptions(flags: BridgeFlags) {
  return {
    username: flags.mqttUsername ?? undefined,
    password: flags.mqttPassword ?? undefined,
    reconnectPeriod: 5000,
    // A queued upload would arrive after the outage with its old receive time.
    ...(flags.guard ? { queueQoSZero: false } : {}),
  };
}

const defaultPublisherFactory: PublisherFactory = async (flags) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mqtt: any;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mqtt = await (Function("m", "return import(m)") as any)("mqtt");
  } catch {
    throw new Error("mqtt package not installed. Run `bun add --no-save mqtt` or use --dry-run.");
  }
  const client = mqtt.connect(flags.mqttUrl, mqttClientOptions(flags));
  // Each failed reconnect emits `error`. With no listener, that would end the process.
  client.on("error", () => {});
  // The unattended mode starts without a broker. It answers 502 until there is one.
  if (!flags.guard) {
    await new Promise<void>((resolve, reject) => {
      client.once("connect", () => resolve());
      client.once("error", (e: Error) => reject(e));
    });
  }
  return {
    publish: (topic, payload) =>
      new Promise<void>((resolve, reject) =>
        client.publish(topic, payload, (e: Error | undefined) => (e ? reject(e) : resolve())),
      ),
    end: () => new Promise<void>((resolve) => client.end(false, {}, () => resolve())),
  };
};

export interface HandleResult {
  status: number;
  body: string;
  published: boolean;
  metricKeys: string[];
  /** True when a 200 only acknowledges an upload that was not passed on. */
  ignored?: boolean;
}

/** The outcome is unknown: the message may still be delivered. */
class PublishTimeoutError extends Error {
  constructor() {
    super("publish_timeout");
    this.name = "PublishTimeoutError";
  }
}

/** A publish that never settles must not hold the gateway's request open. */
async function publishWithTimeout(
  publisher: MqttPublisher,
  topic: string,
  payload: string,
  timeoutMs: number,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      publisher.publish(topic, payload),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new PublishTimeoutError()), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Field names come from the sender, so only plain, non-credential names are logged. */
function loggableKeys(keys: readonly string[]): string[] {
  return keys
    .filter(
      (k) =>
        /^[a-z][a-z0-9_]{0,39}$/i.test(k) &&
        !/^(vbt|sk|sbp)_|passkey|password|token|secret/i.test(k),
    )
    .slice(0, 64);
}

/**
 * Always-on request handler. The path is checked by the server before the body
 * is read; it is checked again here so this function is safe on its own.
 */
export async function handleGuardedRequest(
  req: { method?: string; url?: string; body: string; sourceIp?: string },
  flags: BridgeFlags & { guard: GuardConfig },
  publisher: MqttPublisher | null,
  replay: ReplayGuard,
  now: Date = new Date(),
  publishTimeoutMs: number = PUBLISH_TIMEOUT_MS,
): Promise<HandleResult> {
  const refuse = (status: number, body: string): HandleResult => ({
    status,
    body,
    published: false,
    metricKeys: [],
  });
  if (!guardedPathMatches(req.url ?? "/", flags.guard.pathToken)) return refuse(404, "not_found");
  if ((req.method ?? "").toUpperCase() !== "POST") return refuse(405, "method_not_allowed");

  const source = { source_ip: req.sourceIp ?? "?" };
  const upload = checkUpload(req.body, flags.guard, now.getTime());
  if (!upload.ok) {
    safeLog("rejected", { ...source, reason: upload.reason });
    return refuse(400, "invalid_payload");
  }
  const seen = {
    ...source,
    channel_keys_seen: upload.channelKeysSeen,
    soil_keys: upload.soilKeys,
    soil_gaps: upload.soilGaps,
  };
  const acknowledge = (event: string, extra: Record<string, unknown> = {}): HandleResult => {
    safeLog(event, { ...seen, ...extra, published: false });
    return { ...refuse(200, "ok"), metricKeys: upload.soilKeys, ignored: true };
  };
  if (upload.soilKeys.length === 0) return acknowledge("no soil reading to pass on");
  const claim = replay.claim(upload.passkey, upload.capturedMs, now.getTime());
  if (claim !== "ok") return acknowledge("copy ignored", { reason: claim });

  const msg = buildMqttMessage(upload.payload, flags.topic, now);
  if (flags.dryRun || !publisher) {
    return { ...acknowledge("dry-run parsed"), ignored: false };
  }
  try {
    await publishWithTimeout(publisher, msg.topic, msg.payload, publishTimeoutMs);
  } catch (e) {
    // After a timeout the first message may still arrive, so a retry stays refused.
    const unknown = e instanceof PublishTimeoutError;
    if (!unknown) replay.release(upload.passkey, upload.capturedMs);
    safeLog("publish_error", {
      ...seen,
      topic: flags.topic,
      reason: unknown ? "timeout_delivery_unknown" : "not_sent",
    });
    return { ...refuse(502, "mqtt_publish_failed"), metricKeys: upload.soilKeys };
  }
  safeLog("published", { ...seen, topic: flags.topic, published: true });
  return { status: 200, body: "ok", published: true, metricKeys: upload.soilKeys };
}

/**
 * Pure-ish request handler used by the HTTP server AND tests.
 * Returns an HTTP-shaped result and (optionally) publishes via the
 * provided publisher. Never touches Supabase, never calls fetch().
 */
export async function handleRequest(
  req: {
    method?: string;
    url?: string;
    headers: Record<string, string | string[] | undefined>;
    body: string;
    sourceIp?: string;
  },
  flags: BridgeFlags,
  publisher: MqttPublisher | null,
  now: Date = new Date(),
): Promise<HandleResult> {
  const method = (req.method ?? "").toUpperCase();
  if (method !== "POST") {
    return { status: 405, body: "method_not_allowed", published: false, metricKeys: [] };
  }
  const path = req.url ?? "/";
  if (!pathMatches(path, flags.endpoint)) {
    return { status: 404, body: "not_found", published: false, metricKeys: [] };
  }
  const ct = req.headers["content-type"];
  const contentType = Array.isArray(ct) ? ct[0] : ct;
  const parsed = parseEcowittBody(req.body, contentType);
  if (!parsed) {
    return { status: 400, body: "invalid_payload", published: false, metricKeys: [] };
  }
  const msg = buildMqttMessage(parsed, flags.topic, now);

  if (flags.showRaw) {
    console.warn(
      "[ecowitt-http-bridge] WARNING --show-raw is enabled. Raw payload may contain device identifiers. Local debugging only.",
    );
    safeLog("raw", { source_ip: req.sourceIp ?? "?", raw: parsed });
  }

  if (flags.dryRun || !publisher) {
    safeLog("dry-run parsed", {
      method,
      source_ip: req.sourceIp ?? "?",
      topic: flags.topic,
      metric_keys: loggableKeys(msg.metricKeys),
      published: false,
    });
    // Always return a small ack body so Ecowitt gateways do not retry.
    return { status: 200, body: "ok", published: false, metricKeys: msg.metricKeys };
  }

  try {
    await publishWithTimeout(publisher, msg.topic, msg.payload, PUBLISH_TIMEOUT_MS);
  } catch (e) {
    safeLog("publish_error", {
      topic: flags.topic,
      error: e instanceof Error ? e.message : "unknown",
    });
    return {
      status: 502,
      body: "mqtt_publish_failed",
      published: false,
      metricKeys: msg.metricKeys,
    };
  }
  safeLog("published", {
    method,
    source_ip: req.sourceIp ?? "?",
    topic: flags.topic,
    metric_keys: loggableKeys(msg.metricKeys),
    published: true,
  });
  return { status: 200, body: "ok", published: true, metricKeys: msg.metricKeys };
}

function safeLog(event: string, fields: Record<string, unknown>): void {
  // Defensive redaction — never echo MQTT password or token-like strings.
  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (/password|token|secret/i.test(k)) safe[k] = "(redacted)";
    else if (typeof v === "string" && /^(vbt_|sk_|sbp_)/.test(v)) safe[k] = "(redacted)";
    else safe[k] = v;
  }

  console.log(`[ecowitt-http-bridge] ${event}`, safe);
}

type BodyRead = { ok: true; body: string } | { ok: false; status: number; body: string };

/** Reads at most MAX_BODY_BYTES, within `timeoutMs`. Never buffers the rest. */
async function readBody(req: IncomingMessage, timeoutMs: number): Promise<BodyRead> {
  const tooLarge: BodyRead = { ok: false, status: 413, body: "payload_too_large" };
  if (Number(req.headers["content-length"] ?? 0) > MAX_BODY_BYTES) return tooLarge;
  return await new Promise<BodyRead>((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const finish = (result: BodyRead) => {
      clearTimeout(timer);
      if (!result.ok) {
        req.pause();
        req.removeAllListeners("data");
      }
      resolve(result);
    };
    const timer = setTimeout(
      () => finish({ ok: false, status: 408, body: "request_timeout" }),
      timeoutMs,
    );
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) finish(tooLarge);
      else chunks.push(c);
    });
    req.on("end", () => finish({ ok: true, body: Buffer.concat(chunks).toString("utf8") }));
    req.on("error", () => finish({ ok: false, status: 400, body: "request_aborted" }));
    req.on("aborted", () => finish({ ok: false, status: 400, body: "request_aborted" }));
  });
}

/** Test seam: shorter waits and an earlier start, so the tests stay fast. */
export interface ServerTimeouts {
  requestMs?: number;
  publishMs?: number;
  startedAtMs?: number;
}

export async function startServer(
  flags: BridgeFlags,
  publisherFactory: PublisherFactory = defaultPublisherFactory,
  timeouts: ServerTimeouts = {},
): Promise<{ close: () => Promise<void>; port: number }> {
  const publisher: MqttPublisher | null = flags.dryRun ? null : await publisherFactory(flags);
  const requestMs = timeouts.requestMs ?? REQUEST_TIMEOUT_MS;
  const { guard } = flags;
  const replay = new ReplayGuard(timeouts.startedAtMs ?? Date.now());
  const limiter = new RollingRateLimiter();
  const lastRefusalLogMs = new Map<string, number>();

  const respond = async (req: IncomingMessage): Promise<HandleResult> => {
    const refuse = (status: number, body: string): HandleResult => {
      // At most one line a minute for each reason, so refusals cannot fill the log
      // and a scan of wrong paths cannot hide the gateway's own refusals.
      if (Math.abs(Date.now() - (lastRefusalLogMs.get(body) ?? 0)) >= RATE_LIMIT.windowMs) {
        lastRefusalLogMs.set(body, Date.now());
        safeLog("refused", { status, reason: body, source_ip: req.socket?.remoteAddress ?? "?" });
      }
      return { status, body, published: false, metricKeys: [] };
    };
    const url = req.url ?? "/";
    const pathOk = guard
      ? guardedPathMatches(url, guard.pathToken)
      : pathMatches(url, flags.endpoint);
    // Wrong paths are refused before the rate limit, so they cannot use up the
    // gateway's share, and before the body is read.
    if (!pathOk) return refuse(404, "not_found");
    if ((req.method ?? "").toUpperCase() !== "POST") return refuse(405, "method_not_allowed");
    if (!limiter.allow(Date.now())) return refuse(429, "rate_limited");
    const read = await readBody(req, requestMs);
    if (!read.ok) return refuse(read.status, read.body);

    const request = {
      method: req.method,
      url,
      headers: req.headers as Record<string, string | string[] | undefined>,
      body: read.body,
      sourceIp: req.socket?.remoteAddress ?? "?",
    };
    return guard
      ? await handleGuardedRequest(
          request,
          { ...flags, guard },
          publisher,
          replay,
          new Date(),
          timeouts.publishMs,
        )
      : await handleRequest(request, flags, publisher);
  };

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    let result: HandleResult;
    try {
      result = await respond(req);
    } catch {
      safeLog("internal_error", {});
      result = { status: 500, body: "internal_error", published: false, metricKeys: [] };
    }
    res.statusCode = result.status;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Connection", "close");
    // Part of the body may still be unread. Drop it with the connection.
    res.on("finish", () => setTimeout(() => req.socket?.destroy(), 50));
    res.end(result.body);
    if (flags.once && result.status === 200 && !result.ignored) {
      setTimeout(() => {
        void (async () => {
          await publisher?.end();
          server.close();
          process.exit(0);
        })();
      }, 50);
    }
  });
  server.maxConnections = MAX_CONNECTIONS;
  server.headersTimeout = requestMs;
  server.requestTimeout = requestMs;

  await new Promise<void>((resolve) => server.listen(flags.port, "0.0.0.0", () => resolve()));
  const port = (server.address() as AddressInfo).port;
  // Only the documented default path is printed. A custom one may be private.
  const shownPath = guard
    ? "/ew/(hidden)"
    : flags.endpoint === DEFAULT_HTTP_ENDPOINT
      ? flags.endpoint
      : "(custom, hidden)";
  safeLog("listening", {
    url: `http://0.0.0.0:${port}`,
    accepted_path: shownPath,
    always_on: Boolean(guard),
    soil_channels: guard?.soilChannels ?? "all fields passed on",
    topic: flags.topic,
    broker: redactBrokerUrl(flags.mqttUrl),
    dry_run: flags.dryRun,
    show_raw: flags.showRaw,
    mqtt_password: flags.mqttPassword ? "(redacted)" : "(none)",
    ecowitt_app_hint: `Protocol: Ecowitt | Port: ${port} | Path: ${shownPath} | Interval: 60s`,
  });

  return {
    port,
    close: () =>
      new Promise<void>((resolve) => {
        void publisher?.end();
        server.close(() => resolve());
      }),
  };
}

const invokedDirectly =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  typeof process.argv[1] === "string" &&
  process.argv[1].includes("ecowitt-http-local-bridge");

if (invokedDirectly) {
  void (async () => {
    try {
      await startServer(parseFlags(process.argv.slice(2)));
    } catch (e) {
      // A refused start prints a fixed code, never the setting's value.
      if (!(e instanceof GuardConfigError)) throw e;
      console.error(`[ecowitt-http-bridge] refused to start: ${e.problem}`);
      process.exit(2);
    }
  })();
}
