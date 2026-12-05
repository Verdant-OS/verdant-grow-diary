/**
 * #3175: on the production Worker, process.env has no SUPABASE_URL or
 * SUPABASE_PUBLISHABLE_KEY. requireSupabaseAuth threw before it read the
 * token, so getBlueprintAccess never returned allowed and every Craft and
 * Founder grower saw the Blueprint paywall. The middleware now falls back to
 * the public VITE_ build values, which the browser client already uses.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Ctx = Record<string, unknown>;
type Next = (opts: { context: Ctx }) => Promise<unknown>;
type ServerMiddleware = { server: (args: { context: Ctx; next: Next }) => Promise<unknown> };
type FakeServerFn = {
  middlewares: ServerMiddleware[];
  handlerFn: (args: { context: Ctx }) => Promise<unknown>;
};

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const fn = {
      middlewares: [] as unknown[],
      handlerFn: null as unknown,
      middleware(list: unknown[]) {
        fn.middlewares = list;
        return fn;
      },
      handler(h: unknown) {
        fn.handlerFn = h;
        return fn;
      },
    };
    return fn;
  },
  createMiddleware: () => ({ server: (server: unknown) => ({ server }) }),
}));

const io = vi.hoisted(() => ({
  clients: [] as Array<{ url: string; key: string }>,
  liveRows: [] as unknown[],
}));

vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => ({
    headers: new Headers({ authorization: "Bearer header.payload.signature" }),
  }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: (url: string, key: string) => {
    io.clients.push({ url, key });
    const chain = {
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      limit: () => Promise.resolve({ data: io.liveRows, error: null }),
    };
    return {
      auth: {
        getClaims: async () => ({ data: { claims: { sub: "user-verified" } }, error: null }),
      },
      from: () => chain,
    };
  },
}));

import { getBlueprintAccess } from "@/lib/blueprintAccess.functions";

const fn = getBlueprintAccess as unknown as FakeServerFn;

function call(): Promise<unknown> {
  const run = (i: number, context: Ctx): Promise<unknown> =>
    i < fn.middlewares.length
      ? fn.middlewares[i].server({
          context,
          next: ({ context: c }) => run(i + 1, { ...context, ...c }),
        })
      : fn.handlerFn({ context });
  return run(0, {});
}

const founderLifetime = {
  id: "row-founder",
  user_id: "user-verified",
  paddle_subscription_id: "lifetime_txn_1",
  paddle_customer_id: "ctm_1",
  product_id: "prod",
  price_id: "founder_lifetime",
  status: "active",
  current_period_end: null,
  environment: "live",
  created_at: "2026-11-01T00:00:00.000Z",
};

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
  vi.stubEnv("VITE_SUPABASE_URL", "https://build.supabase.co");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_build");
  vi.stubEnv("PAYMENTS_ENVIRONMENT", "");
  io.clients = [];
  io.liveRows = [founderLifetime];
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("requireSupabaseAuth — host without server-only Supabase variables", () => {
  it("allows a Founder Lifetime grower through the VITE_ build values", async () => {
    expect(await call()).toEqual({ allowed: true, reason: "allowed" });
    expect(io.clients).toEqual([{ url: "https://build.supabase.co", key: "sb_publishable_build" }]);
  });

  it("prefers the server variables when the host sets them", async () => {
    vi.stubEnv("SUPABASE_URL", "https://server.supabase.co");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_server");
    await call();
    expect(io.clients).toEqual([
      { url: "https://server.supabase.co", key: "sb_publishable_server" },
    ]);
  });

  it("still fails closed when neither source has a value", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(call()).rejects.toThrow(/^Missing Supabase environment variable/);
    expect(io.clients).toEqual([]);
  });
});
