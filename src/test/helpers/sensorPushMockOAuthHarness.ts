/** Isolated SensorPush OAuth Phase 2 test harness. Zero network. Receive-only. Simulated. */
import {
  SENSORPUSH_AIR_TEMP_MAX_C,
  SENSORPUSH_AIR_TEMP_MIN_C,
  SENSORPUSH_DEFAULT_POLL_INTERVAL_MS,
  SENSORPUSH_FUTURE_TOLERANCE_MS,
  SENSORPUSH_MIN_REQUEST_INTERVAL_MS,
  buildSensorPushEnvelopes,
  nextSensorPushCursor,
  parseSensorPushSamplesResponse,
  type SensorPushSample,
} from "@/lib/sensorPushSampleRules";
import { calculateAirVpdKpa, fahrenheitToCelsius } from "@/lib/vpdRules";

export const SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI =
  "https://verdantgrowdiary.com/sensors/sensorpush/callback" as const;
export const SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI =
  "http://localhost:8080/sensors/sensorpush/callback" as const;
export const SENSORPUSH_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
export const SENSORPUSH_OAUTH_ACCESS_TTL_MS = 60 * 60 * 1000;
export const SENSORPUSH_SIMULATED_MODE = "simulated" as const;
const ALLOWED = new Set<string>([
  SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI,
  SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI,
]);

export type SimulatedLabel = { readonly mode: "simulated"; readonly simulated: true };
export type HarnessResult<T> =
  | ({ readonly ok: true } & SimulatedLabel & T)
  | ({ readonly ok: false; readonly error: string } & SimulatedLabel);
export type SensorPushVendorSample = {
  observed: string;
  temperature?: number | null;
  humidity?: number | null;
  vpd?: number | null;
};
export type SensorPushPersistedReading = {
  userId: string;
  connectionId: string;
  tentId: string;
  sensorId: string;
  metric: "temperature_c" | "humidity_pct" | "vpd_kpa";
  value: number;
  unit: "C" | "%" | "kPa";
  capturedAt: string;
  quality: "ok" | "degraded";
  source: "simulated";
  simulated: true;
  mode: "simulated";
  vendorTemperatureF: number | null;
};
export type SensorPushSimulatedConnection = {
  id: string;
  userId: string;
  sessionId: string;
  providerAccountId: string;
  status: "pending_bind" | "bound" | "disconnected";
  statusLabel: string;
  simulated: true;
  mode: "simulated";
  sensorId: string | null;
  tentId: string | null;
};
export type SensorPushSyncStatus = {
  connectionId: string | null;
  status: "disconnected" | "pending_bind" | "bound" | "polling" | "idle";
  statusLabel: string;
  simulated: true;
  mode: "simulated";
  lastPollAtMs: number | null;
  cursor: string | null;
  readingCount: number;
};
type Session = { sessionId: string; userId: string };
type User = { userId: string; entitled: boolean; tents: Set<string> };
type OauthState = {
  state: string;
  userId: string;
  sessionId: string;
  redirectUri: string;
  createdAtMs: number;
  used: boolean;
};
type Tokens = { accessToken: string; refreshToken: string; accessExpiresAtMs: number };
type Conn = {
  id: string;
  userId: string;
  sessionId: string;
  providerAccountId: string;
  status: "pending_bind" | "bound" | "disconnected";
  sensorId: string | null;
  tentId: string | null;
  generation: number;
  pollInFlight: boolean;
  lastPollAtMs: number | null;
  cursor: string | null;
};

export class SensorPushCallbackUriRules {
  static allowedUris(): readonly string[] {
    return [SENSORPUSH_OAUTH_PRODUCTION_CALLBACK_URI, SENSORPUSH_OAUTH_LOCAL_CALLBACK_URI];
  }
  static validate(uri: string): HarnessResult<{ uri: string }> {
    if (typeof uri !== "string" || !uri)
      return SensorPushSimulated.fail("callback uri is required");
    if (uri.includes("?") || uri.includes("#")) {
      return SensorPushSimulated.fail("callback uri must not include query or fragment");
    }
    if (uri.endsWith("/"))
      return SensorPushSimulated.fail("callback uri must not include a trailing slash");
    if (!ALLOWED.has(uri))
      return SensorPushSimulated.fail("callback uri is not an allowed exact origin and path");
    return SensorPushSimulated.ok({ uri });
  }
}

export class SensorPushSecretRedaction {
  static readonly PLACEHOLDER = "[redacted]";
  static collectSecrets(values: readonly (string | null | undefined)[]): string[] {
    return values.filter((v): v is string => typeof v === "string" && v.length >= 8);
  }
  static redact(text: string, secrets: readonly string[]): string {
    let out = text;
    for (const secret of secrets) if (secret) out = out.split(secret).join(this.PLACEHOLDER);
    return out;
  }
  static containsSecret(text: string, secrets: readonly string[]): boolean {
    return secrets.some((s) => s.length >= 8 && text.includes(s));
  }
}

export class SensorPushSampleTruthRules {
  static persistableMetrics(sample: SensorPushSample, nowMs: number) {
    const observedMs = Date.parse(sample.observed);
    const empty = (skipped: string) => ({
      skipped,
      temperatureC: null as number | null,
      humidityPct: null as number | null,
      humidityQuality: null as "ok" | "degraded" | null,
      vpdKpa: null as number | null,
    });
    if (!Number.isFinite(observedMs)) return empty("invalid_observed");
    if (observedMs - nowMs > SENSORPUSH_FUTURE_TOLERANCE_MS) return empty("observed_in_future");
    let temperatureC: number | null = null;
    if (sample.temperatureF !== null) {
      const c = fahrenheitToCelsius(sample.temperatureF);
      if (c >= SENSORPUSH_AIR_TEMP_MIN_C && c <= SENSORPUSH_AIR_TEMP_MAX_C) temperatureC = c;
    }
    let humidityPct: number | null = null;
    let humidityQuality: "ok" | "degraded" | null = null;
    if (sample.humidityPct !== null && sample.humidityPct >= 0 && sample.humidityPct <= 100) {
      humidityPct = sample.humidityPct;
      humidityQuality = sample.humidityPct === 0 || sample.humidityPct === 100 ? "degraded" : "ok";
    }
    if (temperatureC === null && humidityPct === null) return empty("no_usable_readings");
    const vpdKpa =
      temperatureC !== null && humidityPct !== null && humidityQuality === "ok"
        ? calculateAirVpdKpa({ tempC: temperatureC, rhPercent: humidityPct })
        : null;
    return { skipped: null, temperatureC, humidityPct, humidityQuality, vpdKpa };
  }
}

export class SensorPushSimulated {
  static ok<T extends object>(value: T): HarnessResult<T> {
    return { ok: true, mode: SENSORPUSH_SIMULATED_MODE, simulated: true, ...value };
  }
  static fail(error: string): HarnessResult<never> {
    return { ok: false, mode: SENSORPUSH_SIMULATED_MODE, simulated: true, error };
  }
}

export class SensorPushDeterministicClock {
  private currentMs: number;
  constructor(startMs: number) {
    this.currentMs = startMs;
  }
  nowMs(): number {
    return this.currentMs;
  }
  now(): Date {
    return new Date(this.currentMs);
  }
  advanceMs(ms: number): void {
    if (!Number.isFinite(ms) || ms < 0)
      throw new Error("advanceMs requires a non-negative finite number");
    this.currentMs += ms;
  }
}

export class SensorPushInMemoryStore {
  readonly sessions = new Map<string, Session>();
  readonly users = new Map<string, User>();
  readonly oauthStates = new Map<string, OauthState>();
  readonly connections = new Map<string, Conn>();
  readonly tokens = new Map<string, Tokens>();
  readonly rateLimits = new Map<string, { lastCallAtMs: number | null; backoffUntilMs: number }>();
  readonly discoveredSensors = new Map<string, string[]>();
  readonly readings: SensorPushPersistedReading[] = [];
  readonly readingKeys = new Set<string>();
  readonly audit: string[] = [];
  readonly refreshInFlight = new Map<string, { refreshToken: string; promise: Promise<Tokens> }>();
  nextId = 1;
  log(message: string): void {
    this.audit.push(message);
  }
  allocateId(prefix: string): string {
    return `${prefix}-${this.nextId++}`;
  }
}

export class SensorPushFakeProvider {
  readonly accounts = new Map<string, Map<string, SensorPushVendorSample[]>>();
  readonly codes = new Map<string, { accountId: string; redirectUri: string; used: boolean }>();
  readonly refreshTokens = new Map<string, { accountId: string }>();
  refreshCalls = 0;
  listCalls = 0;
  nextHttpStatus: number | null = null;
  nextRetryAfterSeconds: number | null = null;
  samplesGate: Promise<void> | null = null;
  refreshGate: Promise<void> | null = null;
  truncatedOnce = false;
  failSamplesOnce = false;
  replayPage = false;
  seedAccount(accountId: string, sensorIds: readonly string[]): void {
    this.accounts.set(accountId, new Map(sensorIds.map((id) => [id, []])));
  }
  addSample(accountId: string, sensorId: string, sample: SensorPushVendorSample): void {
    const list = this.accounts.get(accountId)?.get(sensorId);
    if (!list) throw new Error("unknown fake sensor");
    list.push(sample);
  }
  issueCode(accountId: string, redirectUri: string): string {
    const code = `code-${accountId}-${this.codes.size + 1}-fixture`;
    this.codes.set(code, { accountId, redirectUri, used: false });
    return code;
  }
  exchangeCode(code: string, redirectUri: string, nowMs: number) {
    const row = this.codes.get(code);
    if (!row || row.used || row.redirectUri !== redirectUri) {
      return { ok: false as const, error: "invalid authorization code" };
    }
    row.used = true;
    return this.mint(row.accountId, nowMs);
  }
  async refresh(refreshToken: string, nowMs: number) {
    this.refreshCalls += 1;
    if (this.refreshGate) await this.refreshGate;
    const row = this.refreshTokens.get(refreshToken);
    if (!row) return { ok: false as const, error: "invalid refresh token" };
    return this.mint(row.accountId, nowMs);
  }
  listSensors(accountId: string) {
    this.listCalls += 1;
    const sensors = [...(this.accounts.get(accountId)?.keys() ?? [])];
    return this.take429() ?? { ok: true as const, sensors };
  }
  async fetchSamples(input: { accountId: string; sensorId: string; startTime: string }) {
    if (this.samplesGate) await this.samplesGate;
    const limited = this.take429();
    if (limited) return limited;
    if (this.failSamplesOnce) {
      this.failSamplesOnce = false;
      return { ok: false as const, status: 503, retryAfterSeconds: null };
    }
    const list = this.accounts.get(input.accountId)?.get(input.sensorId);
    if (!list) return { ok: false as const, status: 404, retryAfterSeconds: null };
    const startMs = Date.parse(input.startTime);
    const samples = list.filter((s) => {
      const ms = Date.parse(s.observed);
      return Number.isFinite(ms) && (!Number.isFinite(startMs) || ms >= startMs);
    });
    if (this.truncatedOnce && samples.length > 1) {
      this.truncatedOnce = false;
      const first = samples[0];
      return {
        ok: true as const,
        body: {
          status: "OK",
          truncated: true,
          last_time: first.observed,
          sensors: { [input.sensorId]: [first] },
        },
      };
    }
    return {
      ok: true as const,
      body: {
        status: "OK",
        truncated: false,
        sensors: { [input.sensorId]: this.replayPage ? [...samples, ...samples] : samples },
      },
    };
  }
  private take429() {
    if (this.nextHttpStatus !== 429) return null;
    const retryAfterSeconds = this.nextRetryAfterSeconds;
    this.nextHttpStatus = this.nextRetryAfterSeconds = null;
    return { ok: false as const, status: 429 as const, retryAfterSeconds };
  }
  private mint(accountId: string, nowMs: number) {
    const n = this.refreshTokens.size + 1;
    const accessToken = `access-${accountId}-${n}-fixturexx`;
    const refreshToken = `refresh-${accountId}-${n}-fixturexx`;
    this.refreshTokens.set(refreshToken, { accountId });
    return {
      ok: true as const,
      accountId,
      accessToken,
      refreshToken,
      expiresAtMs: nowMs + SENSORPUSH_OAUTH_ACCESS_TTL_MS,
    };
  }
}

export class SensorPushMockOAuthHarness {
  readonly clock: SensorPushDeterministicClock;
  readonly store: SensorPushInMemoryStore;
  readonly provider: SensorPushFakeProvider;
  readonly clientSecret: string;
  constructor(input: {
    clock: SensorPushDeterministicClock;
    store: SensorPushInMemoryStore;
    provider: SensorPushFakeProvider;
    clientSecret?: string;
  }) {
    this.clock = input.clock;
    this.store = input.store;
    this.provider = input.provider;
    this.clientSecret = input.clientSecret ?? "client-secret-fixture-value";
  }
  seedUser(userId: string, sessionId: string, tentIds: readonly string[], entitled = true): void {
    this.store.users.set(userId, { userId, entitled, tents: new Set(tentIds) });
    this.store.sessions.set(sessionId, { sessionId, userId });
  }
  setEntitled(userId: string, entitled: boolean): void {
    const user = this.store.users.get(userId);
    if (user) user.entitled = entitled;
  }
  secrets(): string[] {
    const values = [this.clientSecret];
    for (const t of this.store.tokens.values()) values.push(t.accessToken, t.refreshToken);
    values.push(...this.store.oauthStates.keys(), ...this.provider.codes.keys());
    return SensorPushSecretRedaction.collectSecrets(values);
  }
  dumpPublic(): string {
    return JSON.stringify({
      audit: this.store.audit,
      readings: this.store.readings,
      connections: [...this.store.connections.values()].map((c) => this.pub(c)),
    });
  }
  connect(sessionId: string, redirectUri: string) {
    const session = this.session(sessionId);
    if (!session.ok) return session;
    const entitled = this.entitled(session.userId);
    if (!entitled.ok) return entitled;
    const uri = SensorPushCallbackUriRules.validate(redirectUri);
    if (!uri.ok) return uri;
    const state = this.store.allocateId("state-token-fixture");
    this.store.oauthStates.set(state, {
      state,
      userId: session.userId,
      sessionId,
      redirectUri,
      createdAtMs: this.clock.nowMs(),
      used: false,
    });
    this.store.log(`simulated connect started for ${session.userId}`);
    return SensorPushSimulated.ok({
      authorizeUrl: `https://oauth.sensorpush.example/authorize?state=${encodeURIComponent(state)}`,
      state,
    });
  }
  simulateProviderAuthorize(input: {
    accountId: string;
    redirectUri: string;
    state: string;
    deny?: string;
  }) {
    if (input.deny) {
      return SensorPushSimulated.ok({
        callbackQuery: `error=${encodeURIComponent(input.deny)}&state=${encodeURIComponent(input.state)}`,
      });
    }
    const code = this.provider.issueCode(input.accountId, input.redirectUri);
    return SensorPushSimulated.ok({
      callbackQuery: `code=${encodeURIComponent(code)}&state=${encodeURIComponent(input.state)}`,
    });
  }
  handleCallback(sessionId: string, callbackUri: string, query: string) {
    const uri = SensorPushCallbackUriRules.validate(callbackUri);
    if (!uri.ok) return uri;
    const session = this.session(sessionId);
    if (!session.ok) return session;
    const params = new URLSearchParams(query);
    const error = params.get("error");
    const state = params.get("state");
    if (!state) return this.fail("missing oauth state");
    const stored = this.store.oauthStates.get(state);
    if (!stored) return this.fail("unknown oauth state");
    if (stored.used) return this.fail("oauth state already used");
    if (this.clock.nowMs() - stored.createdAtMs > SENSORPUSH_OAUTH_STATE_TTL_MS) {
      stored.used = true;
      return this.fail("oauth state expired");
    }
    if (stored.sessionId !== sessionId || stored.userId !== session.userId) {
      return this.fail("oauth callback session mismatch");
    }
    if (stored.redirectUri !== callbackUri) return this.fail("oauth callback uri mismatch");
    stored.used = true;
    if (error) return this.fail(`oauth denied: ${error}`);
    const entitled = this.entitled(session.userId);
    if (!entitled.ok) return entitled;
    const code = params.get("code");
    if (!code) return this.fail("missing authorization code");
    const exchanged = this.provider.exchangeCode(code, callbackUri, this.clock.nowMs());
    if (!exchanged.ok) return this.fail(exchanged.error);
    const id = this.store.allocateId("conn");
    this.store.connections.set(id, {
      id,
      userId: session.userId,
      sessionId,
      providerAccountId: exchanged.accountId,
      status: "pending_bind",
      sensorId: null,
      tentId: null,
      generation: 1,
      pollInFlight: false,
      lastPollAtMs: null,
      cursor: null,
    });
    this.store.tokens.set(exchanged.accountId, {
      accessToken: exchanged.accessToken,
      refreshToken: exchanged.refreshToken,
      accessExpiresAtMs: exchanged.expiresAtMs,
    });
    this.store.log(`simulated callback completed for ${session.userId}`);
    const connection = this.store.connections.get(id);
    if (!connection) return this.fail("connection missing after callback");
    return SensorPushSimulated.ok({ connection: this.pub(connection) });
  }
  async listSensors(sessionId: string, connectionId: string) {
    const owned = this.owned(sessionId, connectionId);
    if (!owned.ok) return owned;
    const entitled = this.entitled(owned.connection.userId);
    if (!entitled.ok) return entitled;
    if (owned.connection.status === "disconnected") return this.fail("connection is disconnected");
    const generation = owned.connection.generation;
    const tokens = await this.ensureAccessToken(owned.connection);
    if (!tokens.ok) return tokens;
    if (!this.active(owned.connection, generation)) return this.fail("connection is disconnected");
    const rate = this.consumeRate(owned.connection.providerAccountId);
    if (!rate.ok) return rate;
    const listed = this.provider.listSensors(owned.connection.providerAccountId);
    if (!listed.ok) {
      this.apply429(owned.connection.providerAccountId, listed.retryAfterSeconds);
      return this.fail("provider rate limited");
    }
    this.store.discoveredSensors.set(owned.connection.providerAccountId, listed.sensors);
    return SensorPushSimulated.ok({ sensors: listed.sensors });
  }
  inspectConnection(sessionId: string, connectionId: string) {
    const owned = this.owned(sessionId, connectionId);
    if (!owned.ok) return owned;
    return SensorPushSimulated.ok({ connection: this.pub(owned.connection) });
  }
  bind(input: { sessionId: string; connectionId: string; sensorId: string; tentId: string }) {
    const owned = this.owned(input.sessionId, input.connectionId);
    if (!owned.ok) return owned;
    const entitled = this.entitled(owned.connection.userId);
    if (!entitled.ok) return entitled;
    if (owned.connection.status === "disconnected") return this.fail("connection is disconnected");
    if (owned.connection.pollInFlight) return this.fail("poll already in flight");
    const discovered = this.store.discoveredSensors.get(owned.connection.providerAccountId);
    if (!discovered) return this.fail("sensor discovery required");
    if (!discovered.includes(input.sensorId))
      return this.fail("sensor is not owned by the connected provider account");
    if (!this.store.users.get(owned.connection.userId)?.tents.has(input.tentId)) {
      return this.fail("tent is not owned by the user");
    }
    owned.connection.sensorId = input.sensorId;
    owned.connection.tentId = input.tentId;
    owned.connection.status = "bound";
    this.store.log(`simulated bind for ${owned.connection.userId}`);
    return SensorPushSimulated.ok({ connection: this.pub(owned.connection) });
  }
  syncStatus(sessionId: string, connectionId?: string) {
    const session = this.session(sessionId);
    if (!session.ok) return session;
    const connection = connectionId
      ? this.store.connections.get(connectionId)
      : [...this.store.connections.values()].find(
          (c) => c.userId === session.userId && c.status !== "disconnected",
        );
    if (connection && connection.userId !== session.userId)
      return this.fail("connection not found");
    const disconnected = !connection || connection.status === "disconnected";
    const polling = Boolean(connection?.pollInFlight);
    const bound = connection?.status === "bound";
    return SensorPushSimulated.ok({
      status: {
        connectionId: connection?.id ?? null,
        status: disconnected
          ? "disconnected"
          : polling
            ? "polling"
            : bound
              ? "idle"
              : "pending_bind",
        statusLabel: disconnected
          ? "simulated_disconnected"
          : polling
            ? "simulated_polling"
            : bound
              ? "simulated_bound"
              : "simulated_pending_bind",
        simulated: true as const,
        mode: SENSORPUSH_SIMULATED_MODE,
        lastPollAtMs: connection?.lastPollAtMs ?? null,
        cursor: disconnected ? null : (connection?.cursor ?? null),
        readingCount: disconnected
          ? 0
          : this.store.readings.filter((r) => r.connectionId === connection?.id).length,
      } satisfies SensorPushSyncStatus,
    });
  }
  readingsFor(sessionId: string, connectionId: string) {
    const owned = this.owned(sessionId, connectionId);
    if (!owned.ok) return owned;
    return SensorPushSimulated.ok({
      readings: this.store.readings.filter((r) => r.connectionId === connectionId),
    });
  }
  async refreshIfExpired(sessionId: string, connectionId: string) {
    const owned = this.owned(sessionId, connectionId);
    if (!owned.ok) return owned;
    const entitled = this.entitled(owned.connection.userId);
    if (!entitled.ok) return entitled;
    if (owned.connection.status === "disconnected") return this.fail("connection is disconnected");
    const generation = owned.connection.generation;
    const tokens = await this.ensureAccessToken(owned.connection);
    if (!tokens.ok) return tokens;
    if (!this.active(owned.connection, generation)) return this.fail("connection is disconnected");
    return tokens;
  }
  async poll(sessionId: string, connectionId: string, workerId = "worker-1") {
    void workerId;
    const owned = this.owned(sessionId, connectionId);
    if (!owned.ok) return owned;
    const entitled = this.entitled(owned.connection.userId);
    if (!entitled.ok) return entitled;
    const c = owned.connection;
    if (c.status !== "bound" || !c.sensorId || !c.tentId)
      return this.fail("connection is not bound");
    if (c.pollInFlight) return this.fail("poll already in flight");
    const now = this.clock.nowMs();
    if (c.lastPollAtMs !== null && now - c.lastPollAtMs < SENSORPUSH_DEFAULT_POLL_INTERVAL_MS) {
      return this.fail("poll cadence not elapsed");
    }
    const generation = c.generation;
    c.pollInFlight = true;
    try {
      const tokens = await this.ensureAccessToken(c);
      if (!tokens.ok) return tokens;
      if (!this.active(c, generation)) return this.fail("connection disconnected during poll");
      const rate = this.consumeRate(c.providerAccountId);
      if (!rate.ok) return rate;
      const startTime = c.cursor ?? new Date(now - 30 * 60 * 1000).toISOString();
      const fetched = await this.provider.fetchSamples({
        accountId: c.providerAccountId,
        sensorId: c.sensorId,
        startTime,
      });
      if (!this.active(c, generation)) return this.fail("connection disconnected during poll");
      if (!fetched.ok) {
        if (fetched.status === 429) {
          this.apply429(c.providerAccountId, fetched.retryAfterSeconds);
          return this.fail("provider rate limited");
        }
        return this.fail("transient provider error");
      }
      const parsed = parseSensorPushSamplesResponse(fetched.body);
      if (!parsed.ok) return this.fail(parsed.error);
      const plan = buildSensorPushEnvelopes({
        samples: parsed.value.samples,
        tentId: c.tentId,
        now: this.clock.now(),
      });
      let written = 0;
      for (const sample of parsed.value.samples) written += this.persist(c, sample);
      if (!this.active(c, generation)) {
        this.drop(c.id);
        return this.fail("connection disconnected during poll");
      }
      c.cursor = nextSensorPushCursor({
        previous: c.cursor ?? startTime,
        parsed: parsed.value,
        now: new Date(now),
      });
      c.lastPollAtMs = this.clock.nowMs();
      this.store.log(`simulated poll wrote ${written} readings`);
      return SensorPushSimulated.ok({ written, skipped: plan.skipped.length });
    } finally {
      c.pollInFlight = false;
    }
  }
  disconnect(sessionId: string, connectionId: string) {
    const owned = this.owned(sessionId, connectionId);
    if (!owned.ok) return owned;
    owned.connection.generation += 1;
    owned.connection.status = "disconnected";
    owned.connection.sensorId = null;
    owned.connection.tentId = null;
    const stillUsed = [...this.store.connections.values()].some(
      (c) =>
        c.id !== connectionId &&
        c.providerAccountId === owned.connection.providerAccountId &&
        c.status !== "disconnected",
    );
    if (!stillUsed) this.store.tokens.delete(owned.connection.providerAccountId);
    this.store.log(`simulated disconnect for ${owned.connection.userId}`);
    return SensorPushSimulated.ok({ connection: this.pub(owned.connection) });
  }
  private persist(connection: Conn, sample: SensorPushSample): number {
    if (!connection.tentId || !connection.sensorId) return 0;
    const truth = SensorPushSampleTruthRules.persistableMetrics(sample, this.clock.nowMs());
    if (truth.skipped) return 0;
    let written = 0;
    const rows: Array<
      ["temperature_c" | "humidity_pct" | "vpd_kpa", number, "C" | "%" | "kPa", "ok" | "degraded"]
    > = [];
    if (truth.temperatureC !== null) rows.push(["temperature_c", truth.temperatureC, "C", "ok"]);
    if (truth.humidityPct !== null && truth.humidityQuality) {
      rows.push(["humidity_pct", truth.humidityPct, "%", truth.humidityQuality]);
    }
    if (truth.vpdKpa !== null) rows.push(["vpd_kpa", truth.vpdKpa, "kPa", "ok"]);
    for (const [metric, value, unit, quality] of rows) {
      written += this.write(connection, metric, value, unit, sample.observed, quality, sample);
    }
    return written;
  }
  private write(
    connection: Conn,
    metric: SensorPushPersistedReading["metric"],
    value: number,
    unit: SensorPushPersistedReading["unit"],
    capturedAt: string,
    quality: "ok" | "degraded",
    sample: SensorPushSample,
  ): number {
    if (!connection.tentId || !connection.sensorId) return 0;
    const key = `${connection.userId}|${connection.id}|${connection.sensorId}|${metric}|${capturedAt}`;
    if (this.store.readingKeys.has(key)) return 0;
    this.store.readingKeys.add(key);
    this.store.readings.push({
      userId: connection.userId,
      connectionId: connection.id,
      tentId: connection.tentId,
      sensorId: connection.sensorId,
      metric,
      value,
      unit,
      capturedAt,
      quality,
      source: "simulated",
      simulated: true,
      mode: "simulated",
      vendorTemperatureF: sample.temperatureF,
    });
    return 1;
  }
  private async ensureAccessToken(connection: Conn) {
    const tokens = this.store.tokens.get(connection.providerAccountId);
    if (!tokens) return this.fail("tokens missing");
    if (this.clock.nowMs() < tokens.accessExpiresAtMs - 5_000) {
      return SensorPushSimulated.ok({ accessToken: tokens.accessToken });
    }
    const existing = this.store.refreshInFlight.get(connection.providerAccountId);
    if (existing?.refreshToken === tokens.refreshToken)
      return existing.promise.then(
        (tokens) => SensorPushSimulated.ok({ accessToken: tokens.accessToken }),
        (err: unknown) => this.fail(err instanceof Error ? err.message : "refresh failed"),
      );
    const pending = Promise.resolve().then(async () => {
      const current = this.store.tokens.get(connection.providerAccountId);
      if (!current) throw new Error("tokens missing");
      const startedRefreshToken = current.refreshToken;
      const refreshed = await this.provider.refresh(startedRefreshToken, this.clock.nowMs());
      if (!refreshed.ok) throw new Error(refreshed.error);
      const latest = this.store.tokens.get(connection.providerAccountId);
      if (!latest || latest.refreshToken !== startedRefreshToken) {
        throw new Error("tokens missing");
      }
      const next = {
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        accessExpiresAtMs: refreshed.expiresAtMs,
      };
      this.store.tokens.set(connection.providerAccountId, next);
      return next;
    });
    this.store.refreshInFlight.set(connection.providerAccountId, {
      refreshToken: tokens.refreshToken,
      promise: pending,
    });
    try {
      return SensorPushSimulated.ok({ accessToken: (await pending).accessToken });
    } catch (err) {
      return this.fail(err instanceof Error ? err.message : "refresh failed");
    } finally {
      if (this.store.refreshInFlight.get(connection.providerAccountId)?.promise === pending) {
        this.store.refreshInFlight.delete(connection.providerAccountId);
      }
    }
  }
  private consumeRate(accountId: string) {
    const now = this.clock.nowMs();
    const state = this.store.rateLimits.get(accountId) ?? {
      lastCallAtMs: null,
      backoffUntilMs: 0,
    };
    if (
      now < state.backoffUntilMs ||
      (state.lastCallAtMs !== null && now < state.lastCallAtMs + SENSORPUSH_MIN_REQUEST_INTERVAL_MS)
    ) {
      return this.fail("shared provider account rate limit");
    }
    state.lastCallAtMs = now;
    this.store.rateLimits.set(accountId, state);
    return SensorPushSimulated.ok({ allowed: true as const });
  }
  private apply429(accountId: string, retryAfterSeconds: number | null): void {
    const now = this.clock.nowMs();
    const retryMs = retryAfterSeconds && retryAfterSeconds > 0 ? retryAfterSeconds * 1000 : 0;
    const state = this.store.rateLimits.get(accountId) ?? { lastCallAtMs: now, backoffUntilMs: 0 };
    state.backoffUntilMs = now + Math.max(SENSORPUSH_MIN_REQUEST_INTERVAL_MS, retryMs);
    this.store.rateLimits.set(accountId, state);
  }
  private active(connection: Conn, generation: number): boolean {
    const current = this.store.connections.get(connection.id);
    return Boolean(
      current && current.generation === generation && current.status !== "disconnected",
    );
  }
  private drop(connectionId: string): void {
    if (this.store.connections.get(connectionId)?.status !== "disconnected") return;
    for (let i = this.store.readings.length - 1; i >= 0; i -= 1) {
      const row = this.store.readings[i];
      if (row?.connectionId !== connectionId) continue;
      this.store.readingKeys.delete(
        `${row.userId}|${row.connectionId}|${row.sensorId}|${row.metric}|${row.capturedAt}`,
      );
      this.store.readings.splice(i, 1);
    }
  }
  private session(sessionId: string): HarnessResult<{ userId: string }> {
    const session = this.store.sessions.get(sessionId);
    if (!session) return this.fail("unknown session");
    return SensorPushSimulated.ok({ userId: session.userId });
  }
  private entitled(userId: string) {
    if (!this.store.users.get(userId)?.entitled) return this.fail("entitlement required");
    return SensorPushSimulated.ok({ entitled: true as const });
  }
  private owned(sessionId: string, connectionId: string) {
    const session = this.session(sessionId);
    if (!session.ok) return session;
    const connection = this.store.connections.get(connectionId);
    if (!connection || connection.userId !== session.userId)
      return this.fail("connection not found");
    return { ok: true as const, connection };
  }
  private pub(connection: Conn): SensorPushSimulatedConnection {
    return {
      id: connection.id,
      userId: connection.userId,
      sessionId: connection.sessionId,
      providerAccountId: connection.providerAccountId,
      status: connection.status,
      statusLabel:
        connection.status === "disconnected"
          ? "simulated_disconnected"
          : connection.status === "bound"
            ? "simulated_bound"
            : "simulated_pending_bind",
      simulated: true,
      mode: "simulated",
      sensorId: connection.sensorId,
      tentId: connection.tentId,
    };
  }
  private fail(error: string): HarnessResult<never> {
    const redacted = SensorPushSecretRedaction.redact(error, this.secrets());
    this.store.log(redacted);
    return SensorPushSimulated.fail(redacted);
  }
}

export class SensorPushMockOAuthHarnessFactory {
  static create(nowMs = Date.parse("2026-12-18T12:00:00.000Z")) {
    const clock = new SensorPushDeterministicClock(nowMs);
    const store = new SensorPushInMemoryStore();
    const provider = new SensorPushFakeProvider();
    return {
      clock,
      store,
      provider,
      harness: new SensorPushMockOAuthHarness({ clock, store, provider }),
    };
  }
  static createShared(nowMs = Date.parse("2026-12-18T12:00:00.000Z")) {
    const env = SensorPushMockOAuthHarnessFactory.create(nowMs);
    return {
      ...env,
      workerB: new SensorPushMockOAuthHarness({
        clock: env.clock,
        store: env.store,
        provider: env.provider,
      }),
    };
  }
}
