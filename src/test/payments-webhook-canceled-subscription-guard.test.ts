/**
 * A late or retried Paddle subscription event must never turn a canceled
 * mirror row back to active.
 *
 * Paddle does not promise delivery order and retries any event that got a
 * 5xx. Before this guard, a `subscription.updated` (status active) retried
 * after `subscription.canceled` upserted over the canceled row and restored
 * Pro until the old period end. The Stripe sink already guards this case
 * (stripe-webhook updateRowUnlessCanceled); this pins the same rule for the
 * Paddle write path in supabase/functions/payments-webhook/subscriptionWrite.ts.
 *
 * Purely in-memory: the fake client below models the PostgREST calls the
 * write path makes, with SQL-like filter semantics.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  upsertPaddleSubscription,
  type SubscriptionsClient,
} from "../../supabase/functions/payments-webhook/subscriptionWrite";

type Row = {
  user_id: string;
  paddle_subscription_id: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  environment: string;
};

type Filter = (r: Row) => boolean;

function fakeDb(initial: Row[], fail: { update?: string; upsert?: string } = {}) {
  const rows: Row[] = initial.map((r) => ({ ...r }));
  const calls: string[] = [];
  const client = {
    from(table: string) {
      if (table !== "subscriptions") throw new Error(`unexpected table ${table}`);
      return {
        upsert(row: Row, opts: { onConflict: string; ignoreDuplicates?: boolean }) {
          calls.push(`upsert:${opts.onConflict}:${opts.ignoreDuplicates ? "ignore" : "merge"}`);
          if (fail.upsert) return Promise.resolve({ error: { message: fail.upsert } });
          const key = opts.onConflict as keyof Row;
          const i = rows.findIndex((r) => r[key] === row[key]);
          if (i >= 0) {
            if (!opts.ignoreDuplicates) rows[i] = { ...rows[i], ...row };
          } else {
            rows.push({ ...row });
          }
          return Promise.resolve({ error: null });
        },
        update(patch: Row) {
          const filters: Filter[] = [];
          const chain = {
            eq(col: keyof Row, value: unknown) {
              filters.push((r) => r[col] === value);
              return chain;
            },
            // SQL `<>` never matches a NULL column.
            neq(col: keyof Row, value: unknown) {
              filters.push((r) => r[col] !== null && r[col] !== value);
              return chain;
            },
            select(_cols: string) {
              calls.push("update");
              if (fail.update) {
                return Promise.resolve({ data: null, error: { message: fail.update } });
              }
              const hit = rows.filter((r) => filters.every((f) => f(r)));
              for (const r of hit) Object.assign(r, patch);
              return Promise.resolve({
                data: hit.map((r) => ({ paddle_subscription_id: r.paddle_subscription_id })),
                error: null,
              });
            },
          };
          return chain;
        },
      };
    },
  };
  return { client: client as unknown as SubscriptionsClient<Row>, rows, calls };
}

const CANCELED: Row = {
  user_id: "user-1",
  paddle_subscription_id: "sub_1",
  status: "canceled",
  current_period_end: "2026-12-20T00:00:00Z",
  cancel_at_period_end: true,
  environment: "live",
};

const LATE_ACTIVE: Row = {
  user_id: "user-1",
  paddle_subscription_id: "sub_1",
  status: "active",
  current_period_end: "2027-01-01T00:00:00Z",
  cancel_at_period_end: false,
  environment: "live",
};

describe("upsertPaddleSubscription keeps a canceled row canceled", () => {
  it("a late active event after a cancel leaves the row canceled", async () => {
    const db = fakeDb([CANCELED]);
    const res = await upsertPaddleSubscription(db.client, LATE_ACTIVE);
    expect(res).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("canceled");
  });

  it("does not restore the old period end on the canceled row", async () => {
    const db = fakeDb([CANCELED]);
    await upsertPaddleSubscription(db.client, LATE_ACTIVE);
    expect(db.rows[0].current_period_end).toBe("2026-12-20T00:00:00Z");
    expect(db.rows[0].cancel_at_period_end).toBe(true);
  });

  it("still updates a live, non-canceled row (active to past_due)", async () => {
    const db = fakeDb([{ ...LATE_ACTIVE }]);
    const res = await upsertPaddleSubscription(db.client, {
      ...LATE_ACTIVE,
      status: "past_due",
    });
    expect(res).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("past_due");
  });

  it("still inserts a brand-new subscription id", async () => {
    const db = fakeDb([CANCELED]);
    const res = await upsertPaddleSubscription(db.client, {
      ...LATE_ACTIVE,
      paddle_subscription_id: "sub_2",
    });
    expect(res).toEqual({ ok: true });
    expect(db.rows.map((r) => [r.paddle_subscription_id, r.status])).toEqual([
      ["sub_1", "canceled"],
      ["sub_2", "active"],
    ]);
  });

  it("is idempotent when the same active event is delivered twice", async () => {
    const db = fakeDb([]);
    await upsertPaddleSubscription(db.client, LATE_ACTIVE);
    await upsertPaddleSubscription(db.client, LATE_ACTIVE);
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("active");
  });

  it("reports a database error so the event is marked failed and retried", async () => {
    const db = fakeDb([CANCELED], { update: "boom-update", upsert: "boom-upsert" });
    const res = await upsertPaddleSubscription(db.client, LATE_ACTIVE);
    expect(res.ok).toBe(false);
  });
});

describe("payments-webhook index.ts writes subscriptions only through the guard", () => {
  // @source-scan-justified: index.ts is a Deno entry point that imports
  // npm: and https: specifiers vitest cannot resolve, so the wiring of
  // buildDeps().upsertSubscription can only be pinned from its source.
  const INDEX = readFileSync(
    resolve(__dirname, "../../supabase/functions/payments-webhook/index.ts"),
    "utf8",
  );

  it("routes upsertSubscription through upsertPaddleSubscription", () => {
    expect(INDEX).toMatch(/upsertPaddleSubscription\(/);
  });

  it("has no direct subscriptions upsert left in index.ts", () => {
    expect(INDEX).not.toMatch(/from\("subscriptions"\)\s*\.upsert\(/);
  });
});
