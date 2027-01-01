import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createContext, runInContext } from "node:vm";
import ts from "typescript";

type Row = Record<string, unknown>;
type PaddleEnv = "sandbox" | "live";
export type PaddleRequest = { url: URL; headers: Record<string, string> };

/** Joined at run time so no secret scanner reads a fixture as a real key. */
const fixtureKey = (mode: string) => ["pdl", mode, "apikey", "fixture"].join("_");
export const LIVE_KEY = fixtureKey("live");
export const SANDBOX_KEY = fixtureKey("sdbx");
export const LOVABLE_KEY = "synthetic-lovable-key";

export function price(overrides: Row = {}): Row {
  return {
    id: "pri_pro_monthly_fixture",
    status: "active",
    billing_cycle: { interval: "month", frequency: 1 },
    import_meta: { external_id: "pro_monthly", imported_from: "fixture" },
    product: { id: "pro_fixture", import_meta: { external_id: "verdant_pro" } },
    ...overrides,
  };
}

export function pricePage(data: unknown[], hasMore = false): Response {
  return new Response(JSON.stringify({ data, meta: { pagination: { has_more: hasMore } } }), {
    status: 200,
  });
}

/**
 * Runs the real get-paddle-price entry point with the real shared Paddle code.
 * Only the Supabase client, the Paddle SDK class and `fetch` are substituted,
 * so a test sees the exact request that would leave for Paddle. No network.
 */
export function paddleDirectHarness(
  options: {
    environment?: string;
    liveKey?: string;
    sandboxKey?: string;
    /** Sets PADDLE_API_TRANSPORT; leave out for the default direct connection. */
    transport?: string;
    /** Pass null to remove LOVABLE_API_KEY from the fixture environment. */
    lovableKey?: string | null;
    respond?: (request: PaddleRequest, index: number) => Response | Promise<Response>;
  } = {},
) {
  const env = new Map([
    ["SUPABASE_URL", "https://fixture.invalid"],
    ["SUPABASE_ANON_KEY", "fixture-only-key"],
    ["LOVABLE_API_KEY", LOVABLE_KEY],
    ["PADDLE_PRICE_PRO_MONTHLY", "pri_pro_monthly_fixture"],
  ]);
  if (options.environment) env.set("PAYMENTS_ENVIRONMENT", options.environment);
  if (options.liveKey !== undefined) env.set("PADDLE_LIVE_API_KEY", options.liveKey);
  if (options.sandboxKey !== undefined) env.set("PADDLE_SANDBOX_API_KEY", options.sandboxKey);
  if (options.transport !== undefined) env.set("PADDLE_API_TRANSPORT", options.transport);
  if (options.lovableKey === null) env.delete("LOVABLE_API_KEY");
  else if (options.lovableKey !== undefined) env.set("LOVABLE_API_KEY", options.lovableKey);

  const requests: PaddleRequest[] = [];
  const logs: string[] = [];
  const clients: Array<{ key: string; options: Row }> = [];
  const log = (...args: unknown[]) => void logs.push(args.map(String).join(" "));
  let handler!: (request: Request) => Promise<Response>;

  class FixturePaddle {
    constructor(key: string, clientOptions: Row) {
      // Copied out of the VM realm so tests can compare it with a plain object.
      clients.push({ key, options: structuredClone(clientOptions) });
    }
  }
  const context = createContext({
    Request,
    Response,
    URL,
    URLSearchParams,
    console: { log, warn: log, error: log },
    Deno: {
      env: { get: (key: string) => env.get(key) },
      serve: (fn: typeof handler) => {
        handler = fn;
      },
    },
    fetch: async (url: string, init?: RequestInit) => {
      const request = {
        url: new URL(url),
        headers: Object.fromEntries(new Headers(init?.headers)),
      };
      requests.push(request);
      return await (options.respond ?? (() => pricePage([price()])))(request, requests.length - 1);
    },
  });
  const modules = new Map<string, { exports: Row }>();
  function load(file: string): Row {
    const cached = modules.get(file);
    if (cached) return cached.exports;
    const mod = { exports: {} as Row };
    modules.set(file, mod);
    const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const requireFixture = (name: string) => {
      if (name === "npm:@supabase/supabase-js@2/cors") return { corsHeaders: {} };
      if (name === "npm:@supabase/supabase-js@2") {
        const user = { data: { user: { id: "user-fixture" } }, error: null };
        return { createClient: () => ({ auth: { getUser: async () => user } }) };
      }
      if (name === "npm:@paddle/paddle-node-sdk") return { Paddle: FixturePaddle, EventName: {} };
      if (!name.startsWith(".")) throw new Error(`Unexpected external import: ${name}`);
      return load(resolve(dirname(file), name));
    };
    runInContext(`(function(require, module, exports) {${outputText}\n})`, context, {
      filename: file,
    })(requireFixture, mod, mod.exports);
    return mod.exports;
  }
  load(resolve(__dirname, "../get-paddle-price/index.ts"));
  const shared = load(resolve(__dirname, "paddle.ts")) as {
    getPaddleClient: (env: PaddleEnv) => unknown;
    gatewayFetch: (env: PaddleEnv, path: string) => Promise<Response>;
  };

  return {
    requests,
    logs,
    clients,
    shared,
    /** The `stage` of each catalog log line get-paddle-price wrote. */
    stages: () => logs.map((line) => (JSON.parse(line) as { stage: string }).stage),
    async checkout(plan = "pro_monthly") {
      const response = await handler(
        new Request("https://fixture.invalid/functions/v1/get-paddle-price", {
          method: "POST",
          headers: { Authorization: "Bearer fixture-jwt", "Content-Type": "application/json" },
          body: JSON.stringify({ priceId: plan }),
        }),
      );
      return { status: response.status, body: (await response.json()) as Row };
    },
  };
}
