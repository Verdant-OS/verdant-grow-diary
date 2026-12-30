/**
 * Rules for running the local EcoWitt HTTP receiver unattended
 * (`ecowitt-http-local-bridge.ts --always-on`).
 *
 * Pure: no network, no files, no logging. The clock is injected.
 *
 * What the gateway can prove about itself: very little. A "Customized" upload
 * lets the owner choose only the protocol, host, path, port and interval. It
 * goes out as plain HTTP with no header or signature we can check. So the one
 * sender control available here is a hard-to-guess path, and that path is a
 * BEARER VALUE, not proof of who sent the upload:
 *   - anyone who can read the LAN traffic, the gateway's own settings page or
 *     this process's environment can copy it and use it;
 *   - the PASSKEY in the body travels in the same clear text, so it adds nothing
 *     against someone who already copied one upload;
 *   - the replay check below stops exact copies. It cannot stop a holder of the
 *     path from writing a new upload with a new time and made-up values.
 * A firewall or source address rule narrows who can try. It is not
 * authentication either.
 */
import { createHash, timingSafeEqual } from "node:crypto";

/** Same prefix as the direct upload route, so one shape is reviewed once. */
export const GUARD_PATH_PREFIX = "/ew/";
export const PATH_TOKEN_ENV = "ECOWITT_HTTP_PATH_TOKEN";
export const SOIL_CHANNELS_ENV = "ECOWITT_HTTP_SOIL_CHANNELS";

/** Largest request body read, in every mode. */
export const MAX_BODY_BYTES = 16 * 1024;
export const MAX_FIELDS = 400;
export const MAX_VALUE_LENGTH = 128;
/** Whole request must arrive within this time. */
export const REQUEST_TIMEOUT_MS = 10_000;
/** An MQTT publish that has not settled by then is answered with 502. */
export const PUBLISH_TIMEOUT_MS = 5_000;
/** Kept by Node. Bun ignored it when tried, so it is no protection there. */
export const MAX_CONNECTIONS = 16;
/** Requests on the right path, per rolling minute. The gateway's fastest documented example is 8 s. */
export const RATE_LIMIT = { max: 12, windowMs: 60_000 } as const;
/** An upload older than this, or further ahead than the skew, is refused. */
export const MAX_UPLOAD_AGE_MS = 10 * 60_000;
export const MAX_FUTURE_SKEW_MS = 2 * 60_000;

export interface GuardConfig {
  /** Bearer path value. Never log it, echo it or put it in an MQTT message. */
  pathToken: string;
  /** Soil channels passed on. Every other reading is dropped before MQTT. */
  soilChannels: number[];
}

export type GuardConfigProblem =
  | "missing_path_token"
  | "weak_path_token"
  | "missing_soil_channels"
  | "invalid_soil_channels"
  | "endpoint_not_allowed"
  | "show_raw_not_allowed"
  | "path_token_without_always_on"
  | "soil_channels_without_always_on";

/** Thrown for a refused start. The message is a fixed code, never a value. */
export class GuardConfigError extends Error {
  constructor(readonly problem: GuardConfigProblem) {
    super(problem);
    this.name = "GuardConfigError";
  }
}

const PATH_TOKEN_RE = /^[A-Za-z0-9]{32,64}$/;
const MIN_DISTINCT_CHARACTERS = 10;

/** Reads the guard settings. Throws GuardConfigError rather than starting open. */
export function readGuardConfig(
  argv: readonly string[],
  env: Record<string, string | undefined>,
): GuardConfig | null {
  const token = env[PATH_TOKEN_ENV]?.trim() ?? "";
  const rawChannels = env[SOIL_CHANNELS_ENV]?.trim() ?? "";
  if (!argv.includes("--always-on")) {
    // Someone who set either value expects it to be enforced.
    if (token) throw new GuardConfigError("path_token_without_always_on");
    if (rawChannels) throw new GuardConfigError("soil_channels_without_always_on");
    return null;
  }
  if (!token) throw new GuardConfigError("missing_path_token");
  if (!PATH_TOKEN_RE.test(token) || new Set(token).size < MIN_DISTINCT_CHARACTERS) {
    throw new GuardConfigError("weak_path_token");
  }
  // A custom endpoint would put the path in shell history and process lists.
  if (argv.includes("--endpoint") || env.ECOWITT_HTTP_ENDPOINT) {
    throw new GuardConfigError("endpoint_not_allowed");
  }
  if (argv.includes("--show-raw")) throw new GuardConfigError("show_raw_not_allowed");

  if (!rawChannels) throw new GuardConfigError("missing_soil_channels");
  const parts = rawChannels.split(",").map((part) => part.trim());
  if (parts.some((part) => !/^[1-8]$/.test(part)) || new Set(parts).size !== parts.length) {
    throw new GuardConfigError("invalid_soil_channels");
  }
  return { pathToken: token, soilChannels: parts.map(Number).sort((a, b) => a - b) };
}

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/**
 * True only for `/ew/<token>`, with one optional trailing slash. Extra leading
 * slashes are ignored because some EcoWitt screens add one themselves. A query
 * string never matches: the gateway sends none.
 */
export function guardedPathMatches(requestUrl: string, token: string): boolean {
  const path = requestUrl.replace(/^\/+/, "/").replace(/\/$/, "");
  // Hash both sides so the comparison takes the same time for any input length.
  return timingSafeEqual(sha256(path), sha256(GUARD_PATH_PREFIX + token));
}

/** Rolling-window limiter. Memory is bounded by `max`. */
export class RollingRateLimiter {
  private hits: number[] = [];
  constructor(
    private readonly max: number = RATE_LIMIT.max,
    private readonly windowMs: number = RATE_LIMIT.windowMs,
  ) {}
  allow(nowMs: number): boolean {
    // Math.abs: after the clock is set back, old hits must not count for ever.
    this.hits = this.hits.filter((t) => Math.abs(nowMs - t) < this.windowMs);
    if (this.hits.length >= this.max) return false;
    this.hits.push(nowMs);
    return true;
  }
}

export type UploadRejection =
  | "malformed_form"
  | "too_many_fields"
  | "duplicate_field"
  | "invalid_field"
  | "invalid_passkey"
  | "invalid_dateutc"
  | "stale_dateutc"
  | "future_dateutc";

/** Why a listed soil channel was not passed on. It stays missing, never zero. */
export type SoilGap = "missing" | "invalid" | "conflicting_keys";

export interface ValidUpload {
  ok: true;
  passkey: string;
  capturedMs: number;
  /** PASSKEY, dateutc, optional model names, and the listed soil readings only. */
  payload: Record<string, string | number>;
  soilKeys: string[];
  soilGaps: Record<number, SoilGap>;
  /** Known EcoWitt channel names in the upload; names only, safe to log. */
  channelKeysSeen: string[];
}
export type UploadCheck = ValidUpload | { ok: false; reason: UploadRejection };

const FIELD_NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const PASSKEY_RE = /^[0-9A-Fa-f]{32}$/;
const DATEUTC_RE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
const MOISTURE_RE = /^\d{1,3}(?:\.\d{1,2})?$/;
const LABEL_RE = /^[A-Za-z0-9_.\- ]{1,64}$/;
const CHANNEL_KEY_RE = /^(?:temp[1-8]f|humidity[1-8]|soilmoisture[1-8]|soil_ec_hum[1-8])$/;

function parseForm(body: string): Map<string, string> | UploadRejection {
  const fields = new Map<string, string>();
  const pairs = body.trim().split("&");
  if (pairs.length > MAX_FIELDS) return "too_many_fields";
  for (const pair of pairs) {
    // A stray `&`, such as one at the end, is harmless.
    if (!pair) continue;
    const eq = pair.indexOf("=");
    if (eq <= 0) return "malformed_form";
    let name: string;
    let value: string;
    try {
      name = decodeURIComponent(pair.slice(0, eq).replace(/\+/g, " "));
      value = decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, " "));
    } catch {
      return "malformed_form";
    }
    if (
      !FIELD_NAME_RE.test(name) ||
      value.length > MAX_VALUE_LENGTH ||
      /[\x00-\x1f\x7f]/.test(value)
    ) {
      return "invalid_field";
    }
    const key = name.toLowerCase();
    // Two spellings of one field would let a reader downstream pick the other one.
    if (fields.has(key)) return "duplicate_field";
    fields.set(key, value.trim());
  }
  return fields.size > 0 ? fields : "malformed_form";
}

function parseDateutc(value: string): number | null {
  const m = DATEUTC_RE.exec(value);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.000Z`;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && new Date(ms).toISOString() === iso ? ms : null;
}

function readMoisture(
  fields: Map<string, string>,
  channel: number,
): { key: string; value: number } | SoilGap {
  const present = [`soilmoisture${channel}`, `soil_ec_hum${channel}`]
    .map((key) => ({ key, raw: fields.get(key) }))
    .filter((entry): entry is { key: string; raw: string } => !!entry.raw);
  if (present.length === 0) return "missing";
  const values = present.map(({ raw }) => (MOISTURE_RE.test(raw) ? Number(raw) : NaN));
  if (values.some((value) => !(value >= 0 && value <= 100))) return "invalid";
  // The cloud router prefers `soilmoistureN` even at 0, which could hide a real
  // reading under the other name. Two different answers are no answer.
  if (values.length === 2 && values[0] !== values[1]) return "conflicting_keys";
  return { key: present[0].key, value: values[0] };
}

/** Checks one upload and keeps only what the soil-only setup may pass on. */
export function checkUpload(body: string, config: GuardConfig, nowMs: number): UploadCheck {
  const fields = parseForm(body);
  if (typeof fields === "string") return { ok: false, reason: fields };

  const passkey = fields.get("passkey") ?? "";
  if (!PASSKEY_RE.test(passkey)) return { ok: false, reason: "invalid_passkey" };
  const dateutc = fields.get("dateutc") ?? "";
  const capturedMs = parseDateutc(dateutc);
  if (capturedMs === null) return { ok: false, reason: "invalid_dateutc" };
  if (nowMs - capturedMs > MAX_UPLOAD_AGE_MS) return { ok: false, reason: "stale_dateutc" };
  if (capturedMs - nowMs > MAX_FUTURE_SKEW_MS) return { ok: false, reason: "future_dateutc" };

  const payload: Record<string, string | number> = { PASSKEY: passkey, dateutc };
  for (const label of ["stationtype", "model"]) {
    const value = fields.get(label);
    if (value && LABEL_RE.test(value)) payload[label] = value;
  }
  const soilKeys: string[] = [];
  const soilGaps: Record<number, SoilGap> = {};
  for (const channel of config.soilChannels) {
    const reading = readMoisture(fields, channel);
    if (typeof reading === "string") {
      soilGaps[channel] = reading;
      continue;
    }
    payload[reading.key] = reading.value;
    soilKeys.push(reading.key);
  }
  const channelKeysSeen = [...fields.keys()].filter((key) => CHANNEL_KEY_RE.test(key)).sort();
  return { ok: true, passkey, capturedMs, payload, soilKeys, soilGaps, channelKeysSeen };
}

/**
 * Refuses exact copies, also after a restart.
 *
 * While it runs, it remembers each PASSKEY and gateway time it accepted. A new
 * process has no such memory, so it refuses every time an earlier process could
 * have accepted: anything up to its own start plus the allowed clock skew. The
 * cost is a gap of about two minutes after each start. A missing reading is
 * better than the same reading twice.
 *
 * While it runs, a small clock correction (up to two minutes back) costs no
 * reading and lets no copy through. A much larger one can reopen times it no
 * longer remembers, because nothing is kept on disk.
 */
export class ReplayGuard {
  private readonly seen = new Map<string, number>();
  /** Every gateway time up to here is refused: it may have been accepted and forgotten. */
  private notAfterMs: number;
  constructor(startedAtMs: number) {
    this.notAfterMs = startedAtMs + MAX_FUTURE_SKEW_MS;
  }
  /** Claims the upload before publishing, so two copies in flight cannot both pass. */
  claim(passkey: string, capturedMs: number, nowMs: number): "ok" | "replayed" | "before_start" {
    for (const [key, t] of this.seen) {
      if (nowMs - t <= MAX_UPLOAD_AGE_MS) continue;
      this.seen.delete(key);
      this.notAfterMs = Math.max(this.notAfterMs, t);
    }
    // A clock that started fast and was then corrected must not block real
    // uploads until the wrong start time comes round again. Only lower the
    // cutoff, and only when it is too far ahead for a small correction.
    if (this.notAfterMs > nowMs + 2 * MAX_FUTURE_SKEW_MS) {
      this.notAfterMs = nowMs + MAX_FUTURE_SKEW_MS;
    }
    if (capturedMs <= this.notAfterMs) return "before_start";
    const key = this.key(passkey, capturedMs);
    if (this.seen.has(key)) return "replayed";
    this.seen.set(key, capturedMs);
    return "ok";
  }
  /** Gives the time back when publishing certainly failed, so a real retry still works. */
  release(passkey: string, capturedMs: number): void {
    this.seen.delete(this.key(passkey, capturedMs));
  }
  get size(): number {
    return this.seen.size;
  }
  private key(passkey: string, capturedMs: number): string {
    return `${passkey.toUpperCase()}|${capturedMs}`;
  }
}
