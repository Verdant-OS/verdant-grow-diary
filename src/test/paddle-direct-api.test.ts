/**
 * Verdant's server functions call Paddle's own API with the account's own key,
 * not Lovable's connector gateway. These run the real get-paddle-price entry
 * point and the real shared Paddle code; only `fetch`, the Supabase client and
 * the SDK class are fixtures. Nothing here reaches Paddle.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { paddleFailureCode } from "../../supabase/functions/_shared/paddleDirectApi";
import {
  LIVE_KEY,
  LOVABLE_KEY,
  paddleDirectHarness,
  price,
  pricePage,
  SANDBOX_KEY,
} from "../../supabase/functions/_shared/paddleDirectTestHarness";

const FUNCTIONS = resolve(__dirname, "../../supabase/functions");
const UNAVAILABLE = { error: "price_resolution_unavailable" };
const NOT_CONFIGURED = { error: "price_not_configured" };
const UPSTREAM_MARKER = "synthetic-upstream-body-marker";
const WEBHOOK_SECRET = ["pdl", "ntfset", "fixture"].join("_");
const BOTH_KEYS = { liveKey: LIVE_KEY, sandboxKey: SANDBOX_KEY };

const ENVIRONMENTS = [
  {
    environment: "live",
    host: "https://api.paddle.com",
    key: LIVE_KEY,
    sdk: "production",
  },
  {
    environment: "sandbox",
    host: "https://sandbox-api.paddle.com",
    key: SANDBOX_KEY,
    sdk: "sandbox",
  },
] as const;

function expectNoLeak(harness: { logs: string[] }, result: unknown) {
  const visible = `${harness.logs.join("\n")}\n${JSON.stringify(result)}`;
  for (const secret of [LIVE_KEY, SANDBOX_KEY, LOVABLE_KEY, WEBHOOK_SECRET, UPSTREAM_MARKER]) {
    expect(visible).not.toContain(secret);
  }
}

describe.each(ENVIRONMENTS)("$environment goes straight to Paddle", (target) => {
  it("looks the price up at its own host with its own key", async () => {
    const h = paddleDirectHarness({ environment: target.environment, ...BOTH_KEYS });
    expect(await h.checkout()).toEqual({
      status: 200,
      body: { paddleId: "pri_pro_monthly_fixture" },
    });
    expect(h.requests).toHaveLength(1);
    const { url, headers } = h.requests[0]!;
    expect(url.origin + url.pathname).toBe(`${target.host}/prices`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      status: "active",
      include: "product",
      per_page: "200",
    });
    // The whole header set: no Lovable key and no gateway header goes to Paddle.
    expect(headers).toEqual({ authorization: `Bearer ${target.key}`, "paddle-version": "1" });
    expect(h.logs).toEqual([]);
  });

  it("builds the SDK client for it with no gateway header", () => {
    const h = paddleDirectHarness(BOTH_KEYS);
    h.shared.getPaddleClient(target.environment);
    expect(h.clients).toEqual([
      {
        key: target.key,
        options: { environment: target.sdk, customHeaders: { "Paddle-Version": "1" } },
      },
    ]);
  });

  it("ignores spaces and a line break pasted around the key", () => {
    const h = paddleDirectHarness({ liveKey: ` ${LIVE_KEY}\n`, sandboxKey: `\t${SANDBOX_KEY} ` });
    h.shared.getPaddleClient(target.environment);
    expect(h.clients[0]!.key).toBe(target.key);
  });
});

describe("a key that cannot be right is refused before any request", () => {
  const cases = [
    {
      name: "live, key missing",
      environment: "live",
      keys: { sandboxKey: SANDBOX_KEY },
      code: "paddle_api_key_missing",
    },
    {
      name: "live, key blank",
      environment: "live",
      keys: { liveKey: "  " },
      code: "paddle_api_key_missing",
    },
    {
      name: "sandbox, key missing",
      environment: "sandbox",
      keys: { liveKey: LIVE_KEY },
      code: "paddle_api_key_missing",
    },
    {
      name: "live with a sandbox key",
      environment: "live",
      keys: { liveKey: SANDBOX_KEY },
      code: "paddle_api_key_environment_mismatch",
    },
    {
      name: "sandbox with a live key",
      environment: "sandbox",
      keys: { sandboxKey: LIVE_KEY },
      code: "paddle_api_key_environment_mismatch",
    },
    {
      name: "live with a webhook secret",
      environment: "live",
      keys: { liveKey: WEBHOOK_SECRET },
      code: "paddle_api_key_environment_mismatch",
    },
    {
      name: "live with a line break inside the key",
      environment: "live",
      keys: { liveKey: `${LIVE_KEY}\nx` },
      code: "paddle_api_key_malformed",
    },
  ] as const;

  it.each(cases)("$name", async ({ environment, keys, code }) => {
    const h = paddleDirectHarness({ environment, ...keys });
    const result = await h.checkout();
    expect(result).toEqual({ status: 500, body: UNAVAILABLE });
    expect(h.stages()).toEqual(["exception"]);
    let message = "";
    try {
      h.shared.getPaddleClient(environment);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toBe(code);
    expect(h.requests).toEqual([]);
    expect(h.clients).toEqual([]);
    expectNoLeak(h, result);
  });

  it("passes on an older key with no prefix, for Paddle itself to accept or refuse", async () => {
    const legacyKey = "a1".repeat(25);
    const h = paddleDirectHarness({ environment: "live", liveKey: legacyKey });
    expect((await h.checkout()).status).toBe(200);
    expect(h.requests[0]!.headers.authorization).toBe(`Bearer ${legacyKey}`);
  });

  it.each([{ environment: undefined }, { environment: "production" }])(
    "asks Paddle nothing when the environment setting is $environment",
    async ({ environment }) => {
      const h = paddleDirectHarness({ environment, ...BOTH_KEYS });
      expect(await h.checkout()).toEqual({ status: 503, body: UNAVAILABLE });
      expect(h.requests).toEqual([]);
    },
  );
});

describe("a Paddle failure closes checkout and shows nothing of the answer", () => {
  it.each([400, 401, 403, 404, 429, 500, 503])("HTTP %i", async (status) => {
    const h = paddleDirectHarness({
      environment: "live",
      ...BOTH_KEYS,
      respond: ({ headers }) =>
        new Response(JSON.stringify({ error: UPSTREAM_MARKER, echo: headers.authorization }), {
          status,
        }),
    });
    const result = await h.checkout();
    expect(result).toEqual({ status: 502, body: UNAVAILABLE });
    expect(h.stages()).toEqual(["gateway"]);
    expect(h.requests).toHaveLength(1);
    expectNoLeak(h, result);

    const direct = await h.shared.gatewayFetch("live", "/prices?external_id=pro_monthly");
    expect(direct.status).toBe(status);
    expect(await direct.text()).toBe("");
  });

  it("a network error whose text holds the key", async () => {
    const h = paddleDirectHarness({
      environment: "live",
      ...BOTH_KEYS,
      respond: ({ headers }) => {
        throw new TypeError(`${UPSTREAM_MARKER} ${headers.authorization}`);
      },
    });
    const result = await h.checkout();
    expect(result).toEqual({ status: 500, body: UNAVAILABLE });
    expectNoLeak(h, result);
  });

  it.each([
    { name: "not JSON", body: UPSTREAM_MARKER },
    { name: "no price list", body: JSON.stringify({ meta: { pagination: { has_more: false } } }) },
    { name: "no paging answer", body: JSON.stringify({ data: [price()] }) },
  ])("an unreadable answer: $name", async ({ body }) => {
    const h = paddleDirectHarness({
      environment: "live",
      ...BOTH_KEYS,
      respond: () => new Response(body),
    });
    const result = await h.checkout();
    expect(result).toEqual({ status: 502, body: UNAVAILABLE });
    expectNoLeak(h, result);
  });
});

describe("checkout opens only for a price the webhook can turn into access", () => {
  const checkoutWith = async (overrides: Record<string, unknown>) =>
    await paddleDirectHarness({
      environment: "live",
      ...BOTH_KEYS,
      respond: () => pricePage([price(overrides)]),
    }).checkout();

  it("refuses a price that is not the configured one", async () => {
    expect(await checkoutWith({ id: "pri_other" })).toEqual({ status: 502, body: UNAVAILABLE });
  });

  it.each([
    { name: "the price has no external id", overrides: { import_meta: null } },
    {
      name: "the price is another plan's",
      overrides: { import_meta: { external_id: "pro_annual" } },
    },
    { name: "the price is archived", overrides: { status: "archived" } },
    { name: "the product has no external id", overrides: { product: { import_meta: null } } },
    {
      name: "the product's external id is empty",
      overrides: { product: { import_meta: { external_id: "" } } },
    },
    { name: "the product is missing", overrides: { product: undefined } },
    { name: "a monthly plan is a one-time price", overrides: { billing_cycle: null } },
    { name: "the billing cycle is missing", overrides: { billing_cycle: undefined } },
    {
      name: "a monthly plan bills yearly",
      overrides: { billing_cycle: { interval: "year", frequency: 1 } },
    },
    {
      name: "a monthly plan bills every three months",
      overrides: { billing_cycle: { interval: "month", frequency: 3 } },
    },
  ])("refuses the configured price when $name", async ({ overrides }) => {
    expect(await checkoutWith(overrides)).toEqual({ status: 404, body: NOT_CONFIGURED });
  });

  const month = { interval: "month", frequency: 1 };
  const year = { interval: "year", frequency: 1 };
  it.each([
    { plan: "pro_monthly", right: month, wrong: [null, year] },
    { plan: "pro_annual", right: year, wrong: [null, month] },
    { plan: "credit_pack_50", right: null, wrong: [month, year] },
    { plan: "credit_pack_150", right: null, wrong: [month, year] },
    { plan: "not_a_plan", right: undefined, wrong: [null, month, year] },
  ])("finds $plan only when it is billed the way the webhook grants it", async (row) => {
    const cycles = [row.right, ...row.wrong].filter((cycle) => cycle !== undefined);
    const prices = cycles.map((billing_cycle, index) =>
      price({ id: `pri_${index}`, billing_cycle, import_meta: { external_id: row.plan } }),
    );
    const h = paddleDirectHarness({ ...BOTH_KEYS, respond: () => pricePage(prices) });
    const response = await h.shared.gatewayFetch("live", `/prices?external_id=${row.plan}`);
    expect(await response.json()).toEqual({
      data: row.right === undefined ? [] : [{ id: "pri_0" }],
    });
  });

  it("needs no product external id for a one-time price, as the webhook does not", async () => {
    const pack = price({
      id: "pri_pack_fixture",
      billing_cycle: null,
      import_meta: { external_id: "credit_pack_50" },
      product: { import_meta: null },
    });
    const h = paddleDirectHarness({ ...BOTH_KEYS, respond: () => pricePage([pack]) });
    const response = await h.shared.gatewayFetch("live", "/prices?external_id=credit_pack_50");
    expect(await response.json()).toEqual({ data: [{ id: "pri_pack_fixture" }] });
  });

  it("finds a price on a later page, on the same host", async () => {
    const other = price({ id: "pri_first", import_meta: null });
    const h = paddleDirectHarness({
      environment: "live",
      ...BOTH_KEYS,
      respond: (_request, index) => (index === 0 ? pricePage([other], true) : pricePage([price()])),
    });
    expect((await h.checkout()).body).toEqual({ paddleId: "pri_pro_monthly_fixture" });
    expect(h.requests.map(({ url }) => [url.origin, url.searchParams.get("after")])).toEqual([
      ["https://api.paddle.com", null],
      ["https://api.paddle.com", "pri_first"],
    ]);
  });

  it.each([
    { name: "repeats itself", idFor: () => "pri_same", requestCount: 2 },
    { name: "never ends", idFor: (index: number) => `pri_${index}`, requestCount: 10 },
  ])("gives up on a list that $name", async ({ idFor, requestCount }) => {
    const h = paddleDirectHarness({
      environment: "live",
      ...BOTH_KEYS,
      respond: (_request, index) => pricePage([price({ id: idFor(index) })], true),
    });
    expect(await h.checkout()).toEqual({ status: 502, body: UNAVAILABLE });
    expect(h.requests).toHaveLength(requestCount);
  });

  it("serves no other Paddle path", async () => {
    const h = paddleDirectHarness(BOTH_KEYS);
    const message = await h.shared.gatewayFetch("live", "/customers?external_id=x").then(
      () => "",
      (error: Error) => error.message,
    );
    expect(message).toBe("paddle_path_not_supported");
    expect(h.requests).toEqual([]);
  });
});

describe("a failed Paddle call is stored as a code", () => {
  it("never keeps the message, which can hold Paddle's answer", () => {
    const sdkError = Object.assign(new Error(UPSTREAM_MARKER), { code: "forbidden" });
    expect(paddleFailureCode(sdkError)).toBe("paddle_forbidden");
    expect(paddleFailureCode(new Error("paddle_api_key_missing"))).toBe("paddle_api_key_missing");
    for (const error of [
      new Error(UPSTREAM_MARKER),
      Object.assign(new Error("x"), { code: `${UPSTREAM_MARKER} text` }),
      UPSTREAM_MARKER,
      null,
      undefined,
    ]) {
      expect(paddleFailureCode(error)).toBe("paddle_request_failed");
    }
  });

  it("payments-webhook uses the code for both of its Paddle calls", () => {
    const source = readFileSync(join(FUNCTIONS, "payments-webhook/index.ts"), "utf8");
    expect(source.match(/paddleFailureCode\(e\)/g)).toHaveLength(2);
    expect(source).not.toMatch(/\be\.message\b/);
  });
});

describe("the gateway is used only when PADDLE_API_TRANSPORT is exactly gateway", () => {
  const CONNECTION_KEY = "synthetic-connection-key";
  const GATEWAY = "https://connector-gateway.lovable.dev";

  it.each(["live", "sandbox"] as const)(
    "%s looks the price up through the gateway",
    async (environment) => {
      const h = paddleDirectHarness({
        environment,
        transport: "gateway",
        liveKey: CONNECTION_KEY,
        sandboxKey: CONNECTION_KEY,
      });
      expect(await h.checkout()).toEqual({
        status: 200,
        body: { paddleId: "pri_pro_monthly_fixture" },
      });
      expect(h.requests).toHaveLength(1);
      const { url, headers } = h.requests[0]!;
      expect(url.origin + url.pathname).toBe(`${GATEWAY}/paddle/prices`);
      expect(Object.fromEntries(url.searchParams)).toEqual({
        external_id: "pro_monthly",
        status: "active",
        include: "product",
        per_page: "200",
      });
      // The whole header set: the connection key never goes out as a Paddle bearer key.
      expect(headers).toEqual({
        "x-connection-api-key": CONNECTION_KEY,
        "lovable-api-key": LOVABLE_KEY,
      });
    },
  );

  it("builds the SDK client against the gateway with both headers", () => {
    const h = paddleDirectHarness({ transport: "gateway", sandboxKey: CONNECTION_KEY });
    h.shared.getPaddleClient("sandbox");
    expect(h.clients).toEqual([
      {
        key: CONNECTION_KEY,
        options: {
          environment: `${GATEWAY}/paddle`,
          customHeaders: {
            "X-Connection-Api-Key": CONNECTION_KEY,
            "Lovable-API-Key": LOVABLE_KEY,
          },
        },
      },
    ]);
  });

  it("still refuses a price that cannot grant access", async () => {
    const h = paddleDirectHarness({
      environment: "sandbox",
      transport: "gateway",
      sandboxKey: CONNECTION_KEY,
      respond: () => pricePage([price({ billing_cycle: null })]),
    });
    expect(await h.checkout()).toEqual({ status: 404, body: NOT_CONFIGURED });
  });

  it.each([
    { name: "connection key missing", keys: {}, lovableKey: undefined },
    { name: "connection key blank", keys: { sandboxKey: " " }, lovableKey: undefined },
    { name: "Lovable key missing", keys: { sandboxKey: CONNECTION_KEY }, lovableKey: null },
  ])("asks nothing when the $name", async ({ keys, lovableKey }) => {
    const h = paddleDirectHarness({
      environment: "sandbox",
      transport: "gateway",
      ...keys,
      ...(lovableKey === null ? { lovableKey } : {}),
    });
    const result = await h.checkout();
    expect(result).toEqual({ status: 500, body: UNAVAILABLE });
    expect(h.requests).toEqual([]);
    expect(() => h.shared.getPaddleClient("sandbox")).toThrow();
    expect(h.clients).toEqual([]);
  });

  it("a gateway failure closes checkout and shows nothing of the answer or the keys", async () => {
    const h = paddleDirectHarness({
      environment: "sandbox",
      transport: "gateway",
      sandboxKey: CONNECTION_KEY,
      respond: ({ headers }) =>
        new Response(
          JSON.stringify({ error: UPSTREAM_MARKER, echo: headers["x-connection-api-key"] }),
          { status: 401 },
        ),
    });
    const result = await h.checkout();
    expect(result).toEqual({ status: 502, body: UNAVAILABLE });
    const visible = `${h.logs.join("\n")}\n${JSON.stringify(result)}`;
    for (const secret of [CONNECTION_KEY, LOVABLE_KEY, UPSTREAM_MARKER]) {
      expect(visible).not.toContain(secret);
    }
  });

  it.each(["Gateway", "gateway ", "direct", ""])(
    "stays on Paddle's own host when the setting is %j",
    async (transport) => {
      const h = paddleDirectHarness({ environment: "live", transport, ...BOTH_KEYS });
      expect((await h.checkout()).status).toBe(200);
      expect(h.requests[0]!.url.origin).toBe("https://api.paddle.com");
      expect(h.requests[0]!.headers).toEqual({
        authorization: `Bearer ${LIVE_KEY}`,
        "paddle-version": "1",
      });
    },
  );
});

describe("the gateway is confined to one module", () => {
  const sources = (readdirSync(FUNCTIONS, { recursive: true }) as string[])
    .filter((file) => file.endsWith(".ts") && !/(\.test|_test|TestHarness)\.ts$/.test(file))
    .map((file) => ({
      file: file.replace(/\\/g, "/"),
      text: readFileSync(join(FUNCTIONS, file), "utf8"),
    }));

  it("only the gateway module names the gateway host", () => {
    expect(sources.length).toBeGreaterThan(50);
    const named = sources.filter(({ text }) => /connector-gateway/i.test(text));
    expect(named.map(({ file }) => file)).toEqual(["_shared/paddleGatewayApi.ts"]);
  });

  it("the direct Paddle code reads no Lovable key and no gateway header", () => {
    const source = sources.find(({ file }) => file === "_shared/paddleDirectApi.ts");
    expect(source?.text).toBeDefined();
    expect(source?.text).not.toContain("LOVABLE_API_KEY");
    expect(source?.text).not.toMatch(/X-Connection-Api-Key/i);
  });

  it("every function that calls Paddle goes through the shared code", () => {
    const callers = sources
      .filter(({ text }) => /getPaddleClient\(|gatewayFetch\(/.test(text))
      .map(({ file }) => file);
    expect(callers.sort()).toEqual([
      "_shared/paddle.ts",
      "delete-account/index.ts",
      "get-paddle-price/index.ts",
      "paddle-portal-session/index.ts",
      "payments-webhook/index.ts",
    ]);
    const sdkUsers = sources.filter(({ text }) => /npm:@paddle\/paddle-node-sdk/.test(text));
    expect(sdkUsers.map(({ file }) => file)).toEqual(["_shared/paddle.ts"]);
  });
});
