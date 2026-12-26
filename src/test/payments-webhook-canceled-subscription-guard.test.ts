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
import { createHmac, webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createContext, runInContext } from "node:vm";
import ts from "typescript";
import {
  settleUnmatchedSubscriptionCancel,
  upsertPaddleSubscription,
  type SubscriptionsClient,
} from "../../supabase/functions/payments-webhook/subscriptionWrite";
import {
  handleVerifiedEvent,
  type Deps,
} from "../../supabase/functions/payments-webhook/orchestrator";
import { harness, START, subscription } from "../../supabase/functions/payments-webhook/rawWireTestHarness";
import { subscriptionGrantsAccess } from "../lib/paddleSubscriptionAccessRules";

type Row = {
  user_id: string;
  paddle_subscription_id: string;
  paddle_customer_id?: string;
  product_id?: string;
  price_id?: string;
  status: string;
  current_period_start?: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  scheduled_change_action?: string | null;
  scheduled_change_at?: string | null;
  environment: string;
  updated_at?: string;
  created_at?: string;
};

type Filter = (r: Row) => boolean;

type LoggedEvent = {
  paddle_event_id: string;
  environment: string;
  paddle_subscription_id: string;
  processing_status: string;
  payload: Record<string, unknown>;
};

type EventTime = {
  occurredAt: string | null;
  eventId: string;
  environment: string;
};

const EVENT_LOG_PAGE = 500;

function eventLogQuery(events: LoggedEvent[], fail?: string) {
  const filters: Array<(event: LoggedEvent) => boolean> = [];
  let ordered = false;
  let range: { from: number; to: number } | null = null;
  const chain = {
    eq(column: keyof LoggedEvent, value: unknown) {
      filters.push((event) => event[column] === value);
      return chain;
    },
    order(column: "paddle_event_id", options?: { ascending?: boolean }) {
      if (column !== "paddle_event_id" || options?.ascending === false) {
        throw new Error("event log order must be paddle_event_id ascending");
      }
      ordered = true;
      return chain;
    },
    range(from: number, to: number) {
      range = { from, to };
      return chain;
    },
    then(
      onFulfilled?: (value: { data: LoggedEvent[] | null; error: { message: string } | null }) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) {
      if (fail) {
        return Promise.resolve({ data: null, error: { message: fail } }).then(onFulfilled, onRejected);
      }
      const matched = events.filter((event) => filters.every((keep) => keep(event))).map((event) => ({ ...event }));
      // PostgREST returns one page when the caller does not ask for a range.
      // Without a stable order, a later page can omit the newest producer.
      const orderedRows = [...matched].sort((left, right) =>
        left.paddle_event_id.localeCompare(right.paddle_event_id),
      );
      const visibleRows = ordered || !range ? orderedRows : orderedRows.slice(0, -1);
      const data = range
        ? visibleRows.slice(range.from, range.to + 1)
        : visibleRows.slice(0, EVENT_LOG_PAGE);
      return Promise.resolve({ data, error: null }).then(onFulfilled, onRejected);
    },
  };
  return chain;
}

function fakeDb(
  initial: Row[],
  fail: { update?: string; upsert?: string; upsertSelect?: string; events?: string } = {},
  events: LoggedEvent[] = [],
) {
  const rows: Row[] = initial.map((r) => ({ ...r }));
  const calls: string[] = [];
  const client = {
    from(table: string) {
      if (table === "lovable_paddle_events") {
        calls.push("select-events");
        return { select: (_cols: string) => eventLogQuery(events, fail.events) };
      }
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
          const result = Promise.resolve({ error: null, inserted: i < 0 });
          return {
            select(_cols: string) {
              if (fail.upsertSelect) {
                return Promise.resolve({ data: null, error: { message: fail.upsertSelect } });
              }
              return result.then((done) => ({
                data: done.inserted ? [{ paddle_subscription_id: row.paddle_subscription_id }] : [],
                error: done.error,
              }));
            },
            then(
              onFulfilled?: (value: { error: null }) => unknown,
              onRejected?: (reason: unknown) => unknown,
            ) {
              return result.then((done) => ({ error: done.error })).then(onFulfilled, onRejected);
            },
          };
        },
        select(_cols: string) {
          const filters: Filter[] = [];
          const chain = {
            eq(col: keyof Row, value: unknown) {
              filters.push((r) => r[col] === value);
              return chain;
            },
            maybeSingle() {
              calls.push("select");
              const hit = rows.find((r) => filters.every((f) => f(r))) ?? null;
              return Promise.resolve({ data: hit ? { ...hit } : null, error: null });
            },
          };
          return chain;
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

  it("reports an insert error from the upsert select", async () => {
    const db = fakeDb([], { upsertSelect: "boom-upsert-select" });
    const res = await upsertPaddleSubscription(db.client, LATE_ACTIVE);
    expect(res).toEqual({ ok: false, error: "boom-upsert-select" });
    expect(db.rows).toHaveLength(1);
  });

  it("reports an insert error from a bare upsert", async () => {
    const db = fakeDb([], { upsert: "boom-upsert" });
    const res = await upsertPaddleSubscription(db.client, LATE_ACTIVE);
    expect(res).toEqual({ ok: false, error: "boom-upsert" });
    expect(db.rows).toHaveLength(0);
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

const PAUSED: Row = {
  user_id: "user-1",
  paddle_subscription_id: "sub_new",
  status: "paused",
  current_period_start: "2026-12-01T00:00:00Z",
  current_period_end: "2027-01-01T00:00:00Z",
  cancel_at_period_end: false,
  scheduled_change_at: null,
  environment: "live",
  updated_at: "2026-12-23T03:00:00.000Z",
};

const TIMESTAMP_FIELDS = ["current_period_start", "current_period_end", "scheduled_change_at", "updated_at", "created_at"] as const;

/** PostgREST returns timestamptz as +00:00; webhook payloads use Z. */
function databaseTimestamp(value: unknown): unknown {
  if (typeof value !== "string") return value;
  // Keep a database-returned value, including microseconds, exactly as stored.
  if (value.endsWith("+00:00")) return value;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return value;
  return new Date(ms).toISOString().replace(/\.000Z$/, "+00:00").replace(/Z$/, "+00:00");
}

function databaseRow<T extends Record<string, unknown>>(row: T): T {
  const stored: Record<string, unknown> = { ...row };
  for (const key of TIMESTAMP_FIELDS) {
    if (key in stored) stored[key] = databaseTimestamp(stored[key]);
  }
  return stored as T;
}

const NEW_ACTIVE: Row = {
  ...PAUSED,
  status: "active",
};

const NEW_CANCELED: Row = {
  ...PAUSED,
  status: "canceled",
  cancel_at_period_end: true,
};

type ParkedOp = {
  kind: "update" | "upsert";
  status: string;
  run: () => void;
};

/**
 * In-memory subscriptions table that parks each update/upsert until the test
 * releases it, so two unseen-id writes can both finish their first update
 * before either insert runs.
 */
function concurrentFakeDb(initial: Row[], events: LoggedEvent[] = [], failEvents?: string) {
  const rows: Row[] = initial.map((r) => ({ ...r }));
  const parked: ParkedOp[] = [];
  const upsertCalls: Array<{ omittedUpdatedAt: boolean; defaultToNull: boolean }> = [];
  const waiters: Array<() => void> = [];
  const heldUpserts = new Map<string, () => void>();
  let holdUpsertStatus: string | null = null;

  const notify = () => {
    const pending = waiters.splice(0, waiters.length);
    for (const waiter of pending) waiter();
  };

  const park = <T>(kind: ParkedOp["kind"], status: string, execute: () => T) =>
    new Promise<T>((resolve) => {
      parked.push({
        kind,
        status,
        run: () => {
          const result = execute();
          if (kind === "upsert" && holdUpsertStatus === status) {
            heldUpserts.set(status, () => resolve(result));
            notify();
            return;
          }
          resolve(result);
        },
      });
      notify();
    });

  const client = {
    from(table: string) {
      if (table === "lovable_paddle_events") {
        return { select: (_cols: string) => eventLogQuery(events, failEvents) };
      }
      if (table !== "subscriptions") throw new Error(`unexpected table ${table}`);
      return {
        upsert(
          row: Row,
          opts: { onConflict: string; ignoreDuplicates?: boolean; defaultToNull?: boolean },
        ) {
          let pending: Promise<{ inserted: boolean; error: null }> | null = null;
          const start = () => {
            if (!pending) {
              pending = park("upsert", row.status, () => {
                upsertCalls.push({
                  omittedUpdatedAt: row.updated_at === undefined,
                  defaultToNull: opts.defaultToNull !== false,
                });
                const key = opts.onConflict as keyof Row;
                const i = rows.findIndex((r) => r[key] === row[key]);
                if (i >= 0) {
                  if (!opts.ignoreDuplicates) rows[i] = { ...rows[i], ...row };
                  return { inserted: false, error: null };
                }
                const insertedAt = nextStamp();
                rows.push(
                  databaseRow({
                    ...row,
                    created_at: insertedAt,
                    // Preserve an explicitly supplied updated_at. Only an omitted
                    // value takes the same default stamp as created_at.
                    updated_at: row.updated_at ?? insertedAt,
                  }) as Row,
                );
                return { inserted: true, error: null };
              });
            }
            return pending;
          };
          return {
            select(_cols: string) {
              return start().then((result) => ({
                data: result.inserted
                  ? [{ paddle_subscription_id: row.paddle_subscription_id }]
                  : [],
                error: result.error,
              }));
            },
            then(
              onFulfilled?: (value: { error: null }) => unknown,
              onRejected?: (reason: unknown) => unknown,
            ) {
              return start()
                .then((result) => ({ error: result.error }))
                .then(onFulfilled, onRejected);
            },
          };
        },
        select(_cols: string) {
          const filters: Filter[] = [];
          const chain = {
            eq(col: keyof Row, value: unknown) {
              filters.push((r) => r[col] === value);
              return chain;
            },
            maybeSingle() {
              const hit = rows.find((r) => filters.every((f) => f(r))) ?? null;
              return Promise.resolve({ data: hit ? databaseRow({ ...hit }) : null, error: null });
            },
          };
          return chain;
        },
        update(patch: Row) {
          const filters: Filter[] = [];
          const chain = {
            eq(col: keyof Row, value: unknown) {
              filters.push((r) => r[col] === value);
              return chain;
            },
            neq(col: keyof Row, value: unknown) {
              filters.push((r) => r[col] !== null && r[col] !== value);
              return chain;
            },
            select(_cols: string) {
              return park("update", patch.status, () => {
                const hit = rows.filter((r) => filters.every((f) => f(r)));
                for (const r of hit) {
                  Object.assign(r, databaseRow({ ...patch }));
                  (r as Row & { updated_at: string }).updated_at = String(
                    databaseTimestamp(nextStamp()),
                  );
                }
                return {
                  data: hit.map((r) => ({ paddle_subscription_id: r.paddle_subscription_id })),
                  error: null,
                };
              });
            },
          };
          return chain;
        },
      };
    },
  };

  const parkedCount = (kind: ParkedOp["kind"]) => parked.filter((op) => op.kind === kind).length;

  const waitUntilParked = async (kind: ParkedOp["kind"], count: number) => {
    const started = Date.now();
    while (parkedCount(kind) < count) {
      if (Date.now() - started > 2000) {
        throw new Error(`timed out waiting for ${count} parked ${kind} call(s)`);
      }
      await new Promise<void>((resolve) => {
        waiters.push(resolve);
        setTimeout(resolve, 10);
      });
    }
  };

  const releaseParked = (kind: ParkedOp["kind"]) => {
    const batch = parked.filter((op) => op.kind === kind);
    for (let i = parked.length - 1; i >= 0; i -= 1) {
      if (parked[i].kind === kind) parked.splice(i, 1);
    }
    for (const op of batch) op.run();
  };

  const releaseOne = (kind: ParkedOp["kind"], status: string) => {
    const index = parked.findIndex((op) => op.kind === kind && op.status === status);
    if (index < 0) throw new Error(`no parked ${kind} for status ${status}`);
    const [op] = parked.splice(index, 1);
    op.run();
  };

  const holdUpsert = (status: string) => {
    holdUpsertStatus = status;
  };

  // Model the subscriptions defaults and the BEFORE UPDATE trigger: a fresh
  // insert leaves created_at equal to updated_at, and any later update moves
  // updated_at forward.
  let stamp = 0;
  const nextStamp = () => {
    stamp += 1;
    return `2026-12-23T00:00:${String(stamp).padStart(2, "0")}+00:00`;
  };

  const releaseHeldUpsert = (status: string) => {
    const resume = heldUpserts.get(status);
    if (!resume) throw new Error(`no held upsert for status ${status}`);
    heldUpserts.delete(status);
    holdUpsertStatus = null;
    resume();
  };

  const waitUntilHeldUpsert = async (status: string) => {
    const started = Date.now();
    while (!heldUpserts.has(status)) {
      if (Date.now() - started > 2000) {
        throw new Error(`timed out waiting for held upsert ${status}`);
      }
      await new Promise<void>((resolve) => {
        waiters.push(resolve);
        setTimeout(resolve, 10);
      });
    }
  };

  return {
    client: client as unknown as SubscriptionsClient<Row>,
    rows,
    waitUntilParked,
    releaseParked,
    releaseOne,
    parkedCount,
    holdUpsert,
    releaseHeldUpsert,
    waitUntilHeldUpsert,
    upsertCalls,
  };
}

async function drainUntilSettled(
  calls: Array<Promise<unknown>>,
  db: ReturnType<typeof concurrentFakeDb>,
) {
  let settled = false;
  const all = Promise.all(calls).then(() => {
    settled = true;
  });
  while (!settled) {
    if (db.parkedCount("update") > 0) db.releaseParked("update");
    if (db.parkedCount("upsert") > 0) db.releaseParked("upsert");
    await Promise.race([all, new Promise((resolve) => setTimeout(resolve, 10))]);
  }
  await all;
}

async function overlapUnseenInserts(first: Row, second: Row) {
  const db = concurrentFakeDb([]);
  const firstCall = upsertPaddleSubscription(db.client, first);
  const secondCall = upsertPaddleSubscription(db.client, second);

  await db.waitUntilParked("upsert", 2);
  db.releaseOne("upsert", first.status);

  // Unfixed path returns after the insert. Fixed path parks the reapplied update.
  let firstDone = false;
  void firstCall.then(() => {
    firstDone = true;
  });
  const started = Date.now();
  while (!firstDone && db.parkedCount("update") < 1) {
    if (Date.now() - started > 2000) {
      throw new Error("timed out waiting for the first insert to finish or reapply");
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  if (db.parkedCount("update") > 0) db.releaseParked("update");

  db.releaseOne("upsert", second.status);
  await drainUntilSettled([firstCall, secondCall], db);
  return {
    db,
    firstResult: await firstCall,
    secondResult: await secondCall,
  };
}

describe("upsertPaddleSubscription concurrent insert of a previously unseen id", () => {
  it("keeps paused when active and paused both update before either insert, and active inserts first", async () => {
    const { db, firstResult, secondResult } = await overlapUnseenInserts(NEW_ACTIVE, PAUSED);
    expect(firstResult).toEqual({ ok: true });
    expect(secondResult).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("paused");
  });

  it("keeps canceled when canceled and active both update before either insert, and canceled inserts first", async () => {
    const { db, firstResult, secondResult } = await overlapUnseenInserts(NEW_CANCELED, NEW_ACTIVE);
    expect(firstResult).toEqual({ ok: true });
    expect(secondResult).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("canceled");
  });

  it("keeps paused when the active inserter resumes after the paused write has already finished", async () => {
    const db = concurrentFakeDb([]);
    db.holdUpsert("active");
    const activeCall = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    const pausedCall = upsertPaddleSubscription(db.client, PAUSED);

    await db.waitUntilParked("upsert", 2);
    db.releaseOne("upsert", "active");
    await db.waitUntilHeldUpsert("active");
    expect(db.rows[0]?.status).toBe("active");

    db.releaseOne("upsert", "paused");
    let pausedDone = false;
    void pausedCall.then(() => {
      pausedDone = true;
    });
    const started = Date.now();
    while (!pausedDone) {
      if (db.parkedCount("update") > 0) db.releaseParked("update");
      if (Date.now() - started > 2000) {
        throw new Error("timed out waiting for the paused write to finish");
      }
      await Promise.race([pausedCall, new Promise((resolve) => setTimeout(resolve, 10))]);
    }
    expect(await pausedCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("paused");

    db.releaseHeldUpsert("active");
    await drainUntilSettled([activeCall], db);
    expect(await activeCall).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("paused");
  });

  it("keeps paused when the ignored-conflict active response resumes after the pause has finished", async () => {
    const db = concurrentFakeDb([]);
    const firstActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    const secondActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);

    await db.waitUntilParked("upsert", 2);
    db.releaseOne("upsert", "active");
    let firstDone = false;
    void firstActive.then(() => {
      firstDone = true;
    });
    const insertStarted = Date.now();
    while (!firstDone) {
      if (Date.now() - insertStarted > 2000) {
        throw new Error("timed out waiting for the first active insert");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(await firstActive).toEqual({ ok: true });
    expect(db.rows[0]?.status).toBe("active");

    db.holdUpsert("active");
    db.releaseOne("upsert", "active");
    await db.waitUntilHeldUpsert("active");

    const pausedCall = upsertPaddleSubscription(db.client, PAUSED);
    let pausedDone = false;
    void pausedCall.then(() => {
      pausedDone = true;
    });
    const pauseStarted = Date.now();
    while (!pausedDone) {
      if (db.parkedCount("update") > 0) db.releaseParked("update");
      if (db.parkedCount("upsert") > 0) db.releaseParked("upsert");
      if (Date.now() - pauseStarted > 2000) {
        throw new Error("timed out waiting for the paused write to finish");
      }
      await Promise.race([pausedCall, new Promise((resolve) => setTimeout(resolve, 10))]);
    }
    expect(await pausedCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("paused");

    db.releaseHeldUpsert("active");
    await drainUntilSettled([secondActive], db);
    expect(await secondActive).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("paused");
  });

  it("stores canceled when a delayed canceled conflict resumes after a later active update", async () => {
    const db = concurrentFakeDb([]);
    const activeCall = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    const canceledCall = upsertPaddleSubscription(db.client, NEW_CANCELED);

    await db.waitUntilParked("upsert", 2);
    db.releaseOne("upsert", "active");
    let activeDone = false;
    void activeCall.then(() => {
      activeDone = true;
    });
    const insertStarted = Date.now();
    while (!activeDone) {
      if (Date.now() - insertStarted > 2000) {
        throw new Error("timed out waiting for the active insert");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(await activeCall).toEqual({ ok: true });
    expect(db.rows[0]?.status).toBe("active");

    db.holdUpsert("canceled");
    db.releaseOne("upsert", "canceled");
    await db.waitUntilHeldUpsert("canceled");

    const laterActive = upsertPaddleSubscription(db.client, {
      ...NEW_ACTIVE,
      current_period_end: "2027-02-01T00:00:00Z",
    });
    let laterDone = false;
    void laterActive.then(() => {
      laterDone = true;
    });
    const laterStarted = Date.now();
    while (!laterDone) {
      if (db.parkedCount("update") > 0) db.releaseParked("update");
      if (db.parkedCount("upsert") > 0) db.releaseParked("upsert");
      if (Date.now() - laterStarted > 2000) {
        throw new Error("timed out waiting for the later active update");
      }
      await Promise.race([laterActive, new Promise((resolve) => setTimeout(resolve, 10))]);
    }
    expect(await laterActive).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");

    db.releaseHeldUpsert("canceled");
    await drainUntilSettled([canceledCall], db);
    expect(await canceledCall).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("canceled");
  });

  it("keeps paused when a duplicate active conflict sees database-normalized timestamps", async () => {
    const db = concurrentFakeDb([]);
    const firstActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    const secondActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    const pausedCall = upsertPaddleSubscription(db.client, PAUSED);

    await db.waitUntilParked("upsert", 3);
    db.releaseOne("upsert", "active");
    const insertStarted = Date.now();
    while (db.rows.length < 1) {
      if (Date.now() - insertStarted > 2000) {
        throw new Error("timed out waiting for the first active insert");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(db.rows[0]?.status).toBe("active");
    expect(db.rows[0]?.current_period_end).toBe("2027-01-01T00:00:00+00:00");

    db.releaseOne("upsert", "active");
    let firstDone = false;
    let secondDone = false;
    void firstActive.then(() => {
      firstDone = true;
    });
    void secondActive.then(() => {
      secondDone = true;
    });
    const secondStarted = Date.now();
    while (!firstDone || !secondDone) {
      if (db.parkedCount("update") > 0) db.releaseParked("update");
      if (Date.now() - secondStarted > 2000) {
        throw new Error("timed out waiting for the duplicate active conflict");
      }
      await Promise.race([
        firstActive,
        secondActive,
        new Promise((resolve) => setTimeout(resolve, 10)),
      ]);
    }
    expect(await firstActive).toEqual({ ok: true });
    expect(await secondActive).toEqual({ ok: true });

    db.releaseOne("upsert", "paused");
    await drainUntilSettled([pausedCall], db);
    expect(await pausedCall).toEqual({ ok: true });
    expect(await firstActive).toEqual({ ok: true });
    expect(await secondActive).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("paused");
  });

  it("keeps paused when a duplicate active update lands before the paused conflict resumes", async () => {
    const db = concurrentFakeDb([]);
    const firstActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    const pausedCall = upsertPaddleSubscription(db.client, PAUSED);

    await db.waitUntilParked("upsert", 2);
    db.releaseOne("upsert", "active");
    let firstDone = false;
    void firstActive.then(() => {
      firstDone = true;
    });
    const insertStarted = Date.now();
    while (!firstDone) {
      if (Date.now() - insertStarted > 2000) {
        throw new Error("timed out waiting for the first active insert");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(await firstActive).toEqual({ ok: true });
    expect(db.rows[0]?.status).toBe("active");
    const insertedUpdatedAt = db.rows[0]?.updated_at;

    const duplicateActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    let duplicateDone = false;
    void duplicateActive.then(() => {
      duplicateDone = true;
    });
    const duplicateStarted = Date.now();
    while (!duplicateDone) {
      if (db.parkedCount("update") > 0) db.releaseParked("update");
      if (Date.now() - duplicateStarted > 2000) {
        throw new Error("timed out waiting for the duplicate active update");
      }
      await Promise.race([duplicateActive, new Promise((resolve) => setTimeout(resolve, 10))]);
    }
    expect(await duplicateActive).toEqual({ ok: true });
    expect(db.rows[0]?.updated_at).toBe(insertedUpdatedAt);

    db.releaseOne("upsert", "paused");
    await drainUntilSettled([pausedCall], db);
    expect(await pausedCall).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("paused");
  });

  it("keeps paused when a same-millisecond pause moved updated_at by microseconds", async () => {
    const db = concurrentFakeDb([]);
    const firstActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    const secondActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);

    await db.waitUntilParked("upsert", 2);
    db.releaseOne("upsert", "active");
    let firstDone = false;
    void firstActive.then(() => {
      firstDone = true;
    });
    const insertStarted = Date.now();
    while (!firstDone) {
      if (Date.now() - insertStarted > 2000) {
        throw new Error("timed out waiting for the first active insert");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(await firstActive).toEqual({ ok: true });

    db.holdUpsert("active");
    db.releaseOne("upsert", "active");
    await db.waitUntilHeldUpsert("active");

    const pausedCall = upsertPaddleSubscription(db.client, PAUSED);
    let pausedDone = false;
    void pausedCall.then(() => {
      pausedDone = true;
    });
    const pauseStarted = Date.now();
    while (!pausedDone) {
      if (db.parkedCount("update") > 0) db.releaseParked("update");
      if (db.parkedCount("upsert") > 0) db.releaseParked("upsert");
      if (Date.now() - pauseStarted > 2000) {
        throw new Error("timed out waiting for the paused write to finish");
      }
      await Promise.race([pausedCall, new Promise((resolve) => setTimeout(resolve, 10))]);
    }
    expect(await pausedCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("paused");

    const createdAt = "2026-12-23T00:00:00.123100+00:00";
    const pausedAt = "2026-12-23T00:00:00.123900+00:00";
    (db.rows[0] as Row & { created_at: string }).created_at = createdAt;
    db.rows[0].updated_at = pausedAt;

    db.releaseHeldUpsert("active");
    await drainUntilSettled([secondActive], db);
    expect(await secondActive).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("paused");
    expect(db.rows[0].updated_at).toBe(pausedAt);
  });

  it("keeps paused when a duplicate active read misses and its update runs after the insert", async () => {
    const db = concurrentFakeDb([]);
    const firstActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    const pausedCall = upsertPaddleSubscription(db.client, PAUSED);

    await db.waitUntilParked("upsert", 2);

    const duplicateActive = upsertPaddleSubscription(db.client, NEW_ACTIVE);
    await db.waitUntilParked("upsert", 3);

    db.releaseOne("upsert", "active");
    let firstDone = false;
    void firstActive.then(() => {
      firstDone = true;
    });
    const insertStarted = Date.now();
    while (!firstDone) {
      if (Date.now() - insertStarted > 2000) {
        throw new Error("timed out waiting for the first active insert");
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(await firstActive).toEqual({ ok: true });
    expect(db.rows[0]?.status).toBe("active");
    const insertedUpdatedAt = db.rows[0]?.updated_at;

    db.releaseOne("upsert", "active");
    let duplicateDone = false;
    void duplicateActive.then(() => {
      duplicateDone = true;
    });
    const duplicateStarted = Date.now();
    while (!duplicateDone) {
      if (Date.now() - duplicateStarted > 2000) {
        throw new Error("timed out waiting for the duplicate active write");
      }
      await Promise.race([duplicateActive, new Promise((resolve) => setTimeout(resolve, 10))]);
    }
    expect(await duplicateActive).toEqual({ ok: true });
    expect(db.rows[0]?.updated_at).toBe(insertedUpdatedAt);

    db.releaseOne("upsert", "paused");
    await drainUntilSettled([pausedCall], db);
    expect(await pausedCall).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("paused");
  });

  it("omits updated_at on insert and asks PostgREST to use column defaults", async () => {
    const { db, firstResult, secondResult } = await overlapUnseenInserts(NEW_ACTIVE, PAUSED);
    expect(firstResult).toEqual({ ok: true });
    expect(secondResult).toEqual({ ok: true });
    expect(db.upsertCalls.length).toBeGreaterThan(0);
    expect(db.upsertCalls.every((call) => call.omittedUpdatedAt && !call.defaultToNull)).toBe(true);
  });
});

function logged(
  eventId: string,
  status: string,
  occurredAt: string,
  processingStatus = "received",
): LoggedEvent {
  return {
    paddle_event_id: eventId,
    environment: "live",
    paddle_subscription_id: "sub_new",
    processing_status: processingStatus,
    payload: {
      event_id: eventId,
      occurred_at: occurredAt,
      data: { id: "sub_new", status },
    },
  };
}

async function deliverCancelWhileRowAppears(
  matchData: "selected" | "missing" = "selected",
): Promise<{
  result: { code: number; status: string };
  statusAfter: unknown;
  lastError: unknown;
}> {
  const events = new Map<string, Record<string, unknown>>();
  const subscriptions = new Map<string, Record<string, unknown>>();
  if (matchData === "missing") {
    subscriptions.set("sub_fixture", {
      paddle_subscription_id: "sub_fixture",
      environment: "sandbox",
      status: "active",
    });
  }
  const secret = "paddle-wire-fixture-secret";
  let handler!: (request: Request) => Promise<Response>;
  const client = {
    from(table: string) {
      const rows = table === "lovable_paddle_events" ? events : subscriptions;
      const filters: Array<(row: Record<string, unknown>) => boolean> = [];
      let patch: Record<string, unknown> | undefined;
      let selected = false;
      const query = {
        select: () => {
          selected = true;
          return query;
        },
        update: (value: Record<string, unknown>) => {
          patch = value;
          return query;
        },
        eq: (key: string, value: unknown) => {
          filters.push((row) => row[key] === value);
          return query;
        },
        in: (key: string, values: unknown[]) => {
          filters.push((row) => values.includes(row[key]));
          return query;
        },
        not: (key: string) => {
          filters.push((row) => !String(row[key]).startsWith("lifetime_"));
          return query;
        },
        neq: (key: string, value: unknown) => {
          filters.push((row) => row[key] !== value);
          return query;
        },
        async insert(row: Record<string, unknown>) {
          const id = String(row.paddle_event_id);
          if (rows.has(id)) return { error: { code: "23505", message: "duplicate fixture event" } };
          rows.set(id, structuredClone(row));
          return { error: null };
        },
        async upsert(row: Record<string, unknown>) {
          rows.set(String(row.paddle_subscription_id), structuredClone(row));
          return { error: null };
        },
        async maybeSingle() {
          return {
            data: [...rows.values()].find((row) => filters.every((keep) => keep(row))) ?? null,
            error: null,
          };
        },
        then(
          onfulfilled: (value: {
            data: Record<string, unknown>[] | null;
            error: null;
          }) => unknown,
        ) {
          const found = [...rows.values()].filter((row) => filters.every((keep) => keep(row)));
          if (patch) {
            for (const row of found) Object.assign(row, patch);
            if (matchData === "selected" && table === "subscriptions" && found.length === 0) {
              subscriptions.set("sub_fixture", {
                paddle_subscription_id: "sub_fixture",
                environment: "sandbox",
                status: "active",
              });
            }
          }
          const data =
            table === "subscriptions" && patch && (!selected || matchData === "missing")
              ? null
              : found;
          return Promise.resolve({ data, error: null }).then(onfulfilled);
        },
      };
      return query;
    },
    async rpc() {
      return { data: { ok: true }, error: null };
    },
    auth: { admin: { async getUserById() { return { data: { user: { email: "fixture@example.invalid" } }, error: null }; } } },
  };
  const context = createContext({
    Request,
    Response,
    URL,
    TextEncoder,
    Uint8Array,
    crypto: webcrypto,
    console: { log() {}, error() {}, warn() {} },
    Deno: {
      env: {
        get: (key: string) =>
          key === ["PAYMENTS", "SANDBOX", "WEBHOOK", "SECRET"].join("_")
            ? secret
            : key === "SUPABASE_URL"
              ? "https://fixture.invalid"
              : "fixture-only-key",
      },
      serve: (fn: typeof handler) => {
        handler = fn;
      },
    },
    fetch: async () => new Response("{}", { status: 200 }),
  });
  const modules = new Map<string, { exports: Record<string, unknown> }>();
  const indexFile = resolve(__dirname, "../../supabase/functions/payments-webhook/index.ts");
  function load(file: string): Record<string, unknown> {
    const cached = modules.get(file);
    if (cached) return cached.exports;
    const mod = { exports: {} as Record<string, unknown> };
    modules.set(file, mod);
    const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const requireFixture = (name: string) => {
      if (name === "npm:@supabase/supabase-js@2") return { createClient: () => client };
      if (name === "npm:@paddle/paddle-node-sdk") {
        return { Paddle: class {}, Environment: {}, EventName: {} };
      }
      if (!name.startsWith(".")) throw new Error(`Unexpected external import: ${name}`);
      return load(resolve(dirname(file), name));
    };
    runInContext(`(function(require, module, exports) {${outputText}\n})`, context, {
      filename: file,
    })(requireFixture, mod, mod.exports);
    return mod.exports;
  }
  load(indexFile);
  const payload = {
    ...subscription("subscription.canceled", { status: "canceled" }),
    event_id: "evt_cancel_row_appears",
    occurred_at: "2026-12-23T02:00:00.000000Z",
  };
  const body = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000);
  const digest = createHmac("sha256", secret).update(`${timestamp}:${body}`).digest("hex");
  const response = await handler(
    new Request("https://fixture.invalid/payments-webhook?env=sandbox", {
      method: "POST",
      body,
      headers: { "paddle-signature": `ts=${timestamp};h1=${digest}` },
    }),
  );
  const text = await response.text();
  return {
    result: { code: response.status, status: text.startsWith("{") ? JSON.parse(text).status : text },
    statusAfter: subscriptions.get("sub_fixture")?.status,
    lastError: events.get("evt_cancel_row_appears")?.last_error,
  };
}

function eventTime(event: LoggedEvent): EventTime {
  const occurred = event.payload.occurred_at;
  return {
    occurredAt: typeof occurred === "string" ? occurred : null,
    eventId: event.paddle_event_id,
    environment: event.environment,
  };
}

async function pausedInsertsFirst(
  loser: Row,
  loserEvent: LoggedEvent,
  pausedEvent: LoggedEvent,
  touchedUpdatedAt?: string,
) {
  const db = concurrentFakeDb([], [pausedEvent, loserEvent]);
  const pausedCall = upsertPaddleSubscription(db.client, PAUSED, eventTime(pausedEvent));
  const loserCall = upsertPaddleSubscription(db.client, loser, eventTime(loserEvent));

  await db.waitUntilParked("upsert", 2);
  db.releaseOne("upsert", "paused");
  let pausedDone = false;
  void pausedCall.then(() => {
    pausedDone = true;
  });
  const started = Date.now();
  while (!pausedDone) {
    if (Date.now() - started > 2000) throw new Error("timed out waiting for the paused insert");
    await Promise.race([pausedCall, new Promise((resolve) => setTimeout(resolve, 10))]);
  }
  expect(await pausedCall).toEqual({ ok: true });
  expect(db.rows[0]?.status).toBe("paused");
  if (touchedUpdatedAt) db.rows[0].updated_at = touchedUpdatedAt;

  db.releaseOne("upsert", "active");
  await drainUntilSettled([loserCall], db);
  return { db, loserResult: await loserCall };
}

describe("upsertPaddleSubscription orders a conflict loser by Paddle event time", () => {
  it("keeps paused when paused inserts first and an older active conflict loser resumes", async () => {
    const pausedEvent = logged("evt_a_paused", "paused", "2026-12-23T02:00:00.123900Z");
    const olderActive = logged("evt_z_active", "active", "2026-12-23T02:00:00.123100Z");
    const { db, loserResult } = await pausedInsertsFirst(NEW_ACTIVE, olderActive, pausedEvent);
    expect(loserResult).toEqual({ ok: false, error: "subscription event order is ambiguous" });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("paused");
  });

  it("stores active when paused inserts first and a newer resume conflict loser resumes", async () => {
    const pausedEvent = logged("evt_paused", "paused", "2026-12-23T02:00:00.000000Z");
    const newerResume = logged("evt_resume", "active", "2026-12-23T03:00:00.123900Z");
    const { db, loserResult } = await pausedInsertsFirst(NEW_ACTIVE, newerResume, pausedEvent);
    expect(loserResult).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("active");
  });

  it("stores active when a newer resume conflict loser resumes after the paused row was touched", async () => {
    const pausedEvent = logged("evt_paused", "paused", "2026-12-23T02:00:00.000000Z");
    const newerResume = logged("evt_resume", "active", "2026-12-23T03:00:00.123900Z");
    const { db, loserResult } = await pausedInsertsFirst(
      NEW_ACTIVE,
      newerResume,
      pausedEvent,
      "2026-12-23T00:00:02+00:00",
    );
    expect(loserResult).toEqual({ ok: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].status).toBe("active");
  });

  it("stores active when the same occurred_at resume has the greater event id", async () => {
    const pausedEvent = logged("evt_a_paused", "paused", "2026-12-23T02:00:00.123900Z");
    const resume = logged("evt_z_resume", "active", "2026-12-23T02:00:00.123900Z");
    const { db, loserResult } = await pausedInsertsFirst(
      NEW_ACTIVE,
      resume,
      pausedEvent,
      "2026-12-23T00:00:02+00:00",
    );
    expect(loserResult).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
  });

  it("keeps paused when the same occurred_at active loser has the smaller event id", async () => {
    const pausedEvent = logged("evt_z_paused", "paused", "2026-12-23T02:00:00.123900Z");
    const olderId = logged("evt_a_active", "active", "2026-12-23T02:00:00.123900Z");
    const { db, loserResult } = await pausedInsertsFirst(
      NEW_ACTIVE,
      olderId,
      pausedEvent,
      "2026-12-23T00:00:02+00:00",
    );
    expect(loserResult).toEqual({ ok: false, error: "subscription event order is ambiguous" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries the untouched conflict-loser reapply when occurred_at is unparseable", async () => {
    const pausedEvent = logged("evt_paused", "paused", "not-a-time");
    const active = logged("evt_active", "active", "also-not-a-time");
    const { db, loserResult } = await pausedInsertsFirst(NEW_ACTIVE, active, pausedEvent);
    expect(loserResult).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when paused inserts first with no matching logged producer and an older active conflict loser resumes", async () => {
    const pausedEvent = logged("evt_paused_noproducer", "paused", "2026-12-23T02:00:00.000000Z");
    const olderActive = logged("evt_active_noproducer", "active", "2026-12-23T01:00:00.000000Z");
    const db = concurrentFakeDb([], []);
    const pausedCall = upsertPaddleSubscription(db.client, PAUSED, eventTime(pausedEvent));
    const loserCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    await db.waitUntilParked("upsert", 2);
    db.releaseOne("upsert", "paused");
    expect(await pausedCall).toEqual({ ok: true });
    expect(db.rows[0]?.status).toBe("paused");
    db.releaseOne("upsert", "active");
    await drainUntilSettled([loserCall], db);
    expect(await loserCall).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("still reapplies a lifetime conflict loser when no logged producer matches", async () => {
    const lifePaused = { ...PAUSED, paddle_subscription_id: "lifetime_txn_loser" };
    const lifeActive = { ...NEW_ACTIVE, paddle_subscription_id: "lifetime_txn_loser" };
    const pausedEvent = logged("evt_life_paused", "paused", "2026-12-23T02:00:00.000000Z");
    const activeEvent = logged("evt_life_active", "active", "2026-12-23T01:00:00.000000Z");
    pausedEvent.paddle_subscription_id = "lifetime_txn_loser";
    activeEvent.paddle_subscription_id = "lifetime_txn_loser";
    const db = concurrentFakeDb([], []);
    const pausedCall = upsertPaddleSubscription(db.client, lifePaused, eventTime(pausedEvent));
    const loserCall = upsertPaddleSubscription(db.client, lifeActive, eventTime(activeEvent));
    await db.waitUntilParked("upsert", 2);
    db.releaseOne("upsert", "paused");
    expect(await pausedCall).toEqual({ ok: true });
    db.releaseOne("upsert", "active");
    await drainUntilSettled([loserCall], db);
    expect(await loserCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
  });

  it("keeps paused when a later-processed older active event finds the paused row already stored", async () => {
    const pausedEvent = logged("evt_a_paused", "paused", "2026-12-23T02:00:00.123900Z", "processed");
    const olderActive = logged("evt_z_active", "active", "2026-12-23T02:00:00.123100Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("paused");
  });

  it("passes the raw occurred_at and event id into the subscription write", async () => {
    let seen: unknown;
    const deps: Deps = {
      insertEventReceived: async () => ({ ok: true }),
      getExistingEvent: async () => ({ ok: true, row: null }),
      upsertSubscription: async (_row, eventTime) => {
        seen = eventTime;
        return { ok: true };
      },
      updateSubscription: async () => ({ ok: true }),
      markEvent: async () => ({ ok: true }),
    };
    const result = await handleVerifiedEvent(
      deps,
      {
        eventId: "evt_sub_1",
        eventType: "subscription.created",
        data: {
          id: "sub_new",
          customerId: "ctm_1",
          status: "active",
          customData: { userId: "user-1" },
          currentBillingPeriod: {
            startsAt: "2026-12-01T00:00:00Z",
            endsAt: "2027-01-01T00:00:00Z",
          },
          items: [
            {
              price: { id: "pri_1", importMeta: { externalId: "pro_monthly" } },
              product: { id: "pro_1", importMeta: { externalId: "verdant_pro" } },
            },
          ],
        },
      },
      "live",
      new Date("2026-12-23T00:00:00.000Z"),
      { event_id: "evt_sub_1", occurred_at: "2026-12-23T02:00:00.123900Z" },
    );
    expect(result.httpStatus).toBe(200);
    expect(seen).toEqual({
      occurredAt: "2026-12-23T02:00:00.123900Z",
      eventId: "evt_sub_1",
      environment: "live",
    });

    seen = undefined;
    const lifetime = await handleVerifiedEvent(
      deps,
      {
        eventId: "evt_life_1",
        eventType: "transaction.completed",
        data: {
          id: "txn_life_1",
          customerId: "ctm_1",
          status: "completed",
          customData: { userId: "user-1" },
          items: [
            {
              price: { id: "pri_life", importMeta: { externalId: "founder_lifetime" } },
              product: { id: "pro_life", importMeta: { externalId: "founder_lifetime" } },
            },
          ],
        },
      },
      "live",
      new Date("2026-12-23T00:00:00.000Z"),
      { event_id: "evt_life_1", occurred_at: "2026-12-23T04:00:00.000100Z" },
    );
    expect(lifetime.httpStatus).toBe(200);
    expect(seen).toEqual({
      occurredAt: "2026-12-23T04:00:00.000100Z",
      eventId: "evt_life_1",
      environment: "live",
    });
  });

  it("keeps paused when the signed webhook delivers an older active event after pause", async () => {
    const h = harness();
    const paused = {
      ...subscription("subscription.paused", { status: "paused" }),
      event_id: "evt_paused_later",
      occurred_at: "2026-12-23T02:00:00.123900Z",
    };
    const olderActive = {
      ...subscription("subscription.updated", { status: "active" }),
      event_id: "evt_active_earlier",
      occurred_at: "2026-12-23T02:00:00.123100Z",
    };
    expect(await h.deliver(paused)).toEqual({ code: 200, status: "processed:upsert_subscription" });
    expect(await h.deliver(olderActive)).toEqual({
      code: 200,
      status: "processed:upsert_subscription",
    });
    expect(h.subscriptions.get("sub_fixture")?.status).toBe("paused");
  });

  it("keeps canceled when cancel arrives before the first insert and an older active event follows", async () => {
    const h = harness();
    const cancel = {
      ...subscription("subscription.canceled", {
        status: "canceled",
        current_billing_period: {
          starts_at: "2026-11-01T00:00:00Z",
          ends_at: "2026-12-01T00:00:00Z",
        },
        scheduled_change: { action: "cancel", effective_at: "2026-12-01T00:00:00Z" },
      }),
      event_id: "evt_cancel_before_insert",
      occurred_at: "2026-12-23T02:00:00.000000Z",
    };
    const olderActive = {
      ...subscription("subscription.created", {
        status: "active",
        current_billing_period: { starts_at: START, ends_at: "2027-01-01T00:00:00Z" },
      }),
      event_id: "evt_created_before_cancel",
      occurred_at: "2026-12-23T01:00:00.000000Z",
    };
    expect(await h.deliver(cancel)).toEqual({ code: 200, status: "processed:update_subscription" });
    expect(h.subscriptions.get("sub_fixture")).toBeUndefined();
    const writesBeforeActive = h.writes.length;
    expect(await h.deliver(olderActive)).toEqual({
      code: 200,
      status: "processed:upsert_subscription",
    });
    expect(h.subscriptions.get("sub_fixture")).toMatchObject({
      status: "canceled",
      current_period_start: "2026-11-01T00:00:00Z",
      current_period_end: "2026-12-01T00:00:00Z",
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: "2026-12-01T00:00:00Z",
    });
    expect(h.writes.slice(writesBeforeActive).map((row) => row.status)).toEqual(["canceled"]);
    expect(
      subscriptionGrantsAccess(
        h.subscriptions.get("sub_fixture") as { status: string; current_period_end: string | null },
        new Date("2026-12-23T12:00:00Z"),
      ),
    ).toBe(false);
  });

  it("cancels a row that appears after the cancel update matched no row", async () => {
    const delivered = await deliverCancelWhileRowAppears();
    expect(delivered.result).toEqual({ code: 200, status: "processed:update_subscription" });
    expect(delivered.statusAfter).toBe("canceled");
  });

  it("retries a cancel when the update does not return the matched rows", async () => {
    const delivered = await deliverCancelWhileRowAppears("missing");
    expect(delivered.result.code).toBe(500);
    expect(delivered.lastError).toBe("subscription cancel match was not returned");
  });

  it("ends canceled when cancel and the first active insert overlap", async () => {
    const h = harness();
    const cancel = {
      ...subscription("subscription.canceled", { status: "canceled" }),
      event_id: "evt_cancel_overlap_wire",
      occurred_at: "2026-12-23T02:00:00.000000Z",
    };
    const active = {
      ...subscription("subscription.created", { status: "active" }),
      event_id: "evt_created_overlap_wire",
      occurred_at: "2026-12-23T01:00:00.000000Z",
    };
    const [cancelResult, activeResult] = await Promise.all([h.deliver(cancel), h.deliver(active)]);
    expect(cancelResult).toEqual({ code: 200, status: "processed:update_subscription" });
    expect(activeResult).toEqual({ code: 200, status: "processed:upsert_subscription" });
    expect(h.subscriptions.get("sub_fixture")?.status).toBe("canceled");
  });

  it("cancels an existing active row when a subscription cancel is already logged", async () => {
    const cancel = logged("evt_cancel_existing", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    (cancel.payload.data as Record<string, unknown>).current_billing_period = {
      starts_at: "2026-11-01T00:00:00Z",
      ends_at: "2026-12-01T00:00:00Z",
    };
    (cancel.payload.data as Record<string, unknown>).scheduled_change = {
      action: "cancel",
      effective_at: "2026-12-01T00:00:00Z",
    };
    const newerActive = logged("evt_active_after_logged_cancel", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [cancel, newerActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      current_period_start: "2026-11-01T00:00:00Z",
      current_period_end: "2026-12-01T00:00:00Z",
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: "2026-12-01T00:00:00Z",
    });
    expect(subscriptionGrantsAccess(db.rows[0], new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });

  it("stores canceled when a logged subscription cancel is already present before the first insert", async () => {
    const cancel = logged("evt_cancel_logged", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    (cancel.payload.data as Record<string, unknown>).current_billing_period = {
      starts_at: "2026-11-01T00:00:00Z",
      ends_at: "2026-12-01T00:00:00Z",
    };
    (cancel.payload.data as Record<string, unknown>).scheduled_change = {
      action: "cancel",
      effective_at: "2026-12-01T00:00:00Z",
    };
    const created = logged("evt_created_after_cancel", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [cancel, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      current_period_start: "2026-11-01T00:00:00Z",
      current_period_end: "2026-12-01T00:00:00Z",
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: "2026-12-01T00:00:00Z",
    });
    expect(subscriptionGrantsAccess(db.rows[0], new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });

  it("stores canceled when the logged cancel is identified only by subscription.canceled", async () => {
    const cancel = logged("evt_cancel_type_only", "active", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    const created = logged("evt_created_after_type_only", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [cancel, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
  });

  it("stores canceled when the logged cancel is identified only by camelCase eventType", async () => {
    const cancel = logged("evt_cancel_camel", "active", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.eventType = "subscription.canceled";
    const created = logged("evt_created_camel", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [cancel, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
  });

  it("leaves a live row unchanged when a sandbox cancel matches no sandbox row", async () => {
    const db = fakeDb([{ ...NEW_ACTIVE, environment: "live" }]);
    const filters: string[] = [];
    const client = {
      from(table: "subscriptions") {
        const inner = db.client.from(table);
        return {
          select(columns: "*") {
            let chain = inner.select(columns);
            const wrapped = {
              eq(column: "paddle_subscription_id" | "environment", value: string) {
                filters.push(`select:${column}`);
                chain = chain.eq(column, value);
                return wrapped;
              },
              maybeSingle() {
                return chain.maybeSingle();
              },
            };
            return wrapped;
          },
          update(row: Row) {
            let chain = inner.update(row);
            const wrapped = {
              eq(column: "paddle_subscription_id" | "updated_at" | "environment", value: string) {
                filters.push(`update:${column}`);
                chain = chain.eq(column, value);
                return wrapped;
              },
              neq(column: "status", value: "canceled") {
                chain = chain.neq(column, value);
                return wrapped;
              },
              select(columns: "paddle_subscription_id") {
                return chain.select(columns);
              },
            };
            return wrapped;
          },
        };
      },
    };
    const res = await settleUnmatchedSubscriptionCancel(
      client as unknown as SubscriptionsClient<Row>,
      "sub_new",
      { ...NEW_CANCELED, environment: "sandbox" },
      "sandbox",
    );
    expect(res).toEqual({ ok: true });
    expect(filters).toEqual(["select:paddle_subscription_id", "select:environment"]);
    expect(db.rows[0]).toMatchObject({
      status: "active",
      environment: "live",
      current_period_end: NEW_ACTIVE.current_period_end,
    });
  });

  it("leaves a stored live row unchanged when the signed sandbox cancel finds no sandbox row", async () => {
    const h = harness();
    h.subscriptions.set("sub_fixture", {
      paddle_subscription_id: "sub_fixture",
      environment: "live",
      status: "active",
      current_period_end: "2027-01-01T00:00:00Z",
      cancel_at_period_end: false,
    });
    const cancel = {
      ...subscription("subscription.canceled", { status: "canceled" }),
      event_id: "evt_sandbox_cancel_other_environment",
      occurred_at: "2026-12-23T02:00:00.000000Z",
    };
    expect(await h.deliver(cancel)).toEqual({ code: 200, status: "processed:update_subscription" });
    expect(h.subscriptions.get("sub_fixture")).toMatchObject({
      status: "active",
      environment: "live",
      current_period_end: "2027-01-01T00:00:00Z",
    });
  });

  it("leaves a sandbox row unchanged when a logged live cancel settles an existing row", async () => {
    const cancel = logged("evt_live_cancel_other_environment", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    const newerActive = logged("evt_live_active_other_environment", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{
        ...NEW_ACTIVE,
        environment: "sandbox",
        created_at: "2026-12-23T00:00:01+00:00",
        updated_at: "2026-12-23T00:00:02+00:00",
      }],
      {},
      [cancel, newerActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "active",
      environment: "sandbox",
      current_period_end: NEW_ACTIVE.current_period_end,
    });
  });

  it("clears a future period end when a snake_case cancel with a null billing period precedes the first insert", async () => {
    const cancel = logged("evt_cancel_null_period_insert", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    (cancel.payload.data as Record<string, unknown>).current_billing_period = null;
    (cancel.payload.data as Record<string, unknown>).scheduled_change = null;
    const created = logged("evt_created_after_null_period", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [cancel, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      current_period_start: null,
      current_period_end: null,
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: null,
    });
    expect(subscriptionGrantsAccess(db.rows[0], new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });

  it("stores a camelCase cancel period and scheduled change when that cancel precedes the first insert", async () => {
    const cancel = logged("evt_cancel_camel_period", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload = {
      eventId: cancel.paddle_event_id,
      eventType: "subscription.canceled",
      occurredAt: "2026-12-23T02:00:00.000000Z",
      data: {
        id: "sub_new",
        status: "canceled",
        currentBillingPeriod: {
          startsAt: "2026-11-01T00:00:00Z",
          endsAt: "2026-12-01T00:00:00Z",
        },
        scheduledChange: { action: "cancel", effectiveAt: "2026-12-01T00:00:00Z" },
      },
    };
    const created = logged("evt_created_after_camel_period", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [cancel, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      current_period_start: "2026-11-01T00:00:00Z",
      current_period_end: "2026-12-01T00:00:00Z",
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: "2026-12-01T00:00:00Z",
    });
    expect(subscriptionGrantsAccess(db.rows[0], new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });

  it("stores a camelCase cancel period and scheduled change when that cancel settles an existing active row", async () => {
    const cancel = logged("evt_cancel_camel_period_existing", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload = {
      eventId: cancel.paddle_event_id,
      eventType: "subscription.canceled",
      occurredAt: "2026-12-23T02:00:00.000000Z",
      data: {
        id: "sub_new",
        status: "canceled",
        currentBillingPeriod: {
          startsAt: "2026-11-01T00:00:00Z",
          endsAt: "2026-12-01T00:00:00Z",
        },
        scheduledChange: { action: "cancel", effectiveAt: "2026-12-01T00:00:00Z" },
      },
    };
    const newerActive = logged("evt_active_after_camel_period", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [cancel, newerActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      current_period_start: "2026-11-01T00:00:00Z",
      current_period_end: "2026-12-01T00:00:00Z",
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: "2026-12-01T00:00:00Z",
    });
    expect(subscriptionGrantsAccess(db.rows[0], new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });

  it("clears a future period end when a camelCase cancel with a null billing period precedes the first insert", async () => {
    const cancel = logged("evt_cancel_camel_null_period", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload = {
      eventId: cancel.paddle_event_id,
      eventType: "subscription.canceled",
      occurredAt: "2026-12-23T02:00:00.000000Z",
      data: {
        id: "sub_new",
        status: "canceled",
        currentBillingPeriod: null,
        scheduledChange: null,
      },
    };
    const created = logged("evt_created_after_camel_null_period", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [cancel, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      current_period_start: null,
      current_period_end: null,
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: null,
    });
    expect(subscriptionGrantsAccess(db.rows[0], new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });

  it("clears a future period end when a snake_case cancel with a null billing period cancels an existing active row", async () => {
    const cancel = logged("evt_cancel_null_period_existing", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    (cancel.payload.data as Record<string, unknown>).current_billing_period = null;
    (cancel.payload.data as Record<string, unknown>).scheduled_change = null;
    const newerActive = logged("evt_active_after_null_period", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [cancel, newerActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      current_period_start: null,
      current_period_end: null,
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: null,
    });
    expect(subscriptionGrantsAccess(db.rows[0], new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });

  it("clears a future period end when a camelCase cancel with a null billing period cancels an existing active row", async () => {
    const cancel = logged("evt_cancel_camel_null_existing", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload = {
      eventId: cancel.paddle_event_id,
      eventType: "subscription.canceled",
      occurredAt: "2026-12-23T02:00:00.000000Z",
      data: {
        id: "sub_new",
        status: "canceled",
        currentBillingPeriod: null,
        scheduledChange: null,
      },
    };
    const newerActive = logged("evt_active_after_camel_null_period", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [cancel, newerActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      current_period_start: null,
      current_period_end: null,
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: null,
    });
    expect(subscriptionGrantsAccess(db.rows[0], new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });

  it("stores the cancel event period and scheduled change instead of the delayed active period", async () => {
    const cancel = logged("evt_cancel_own_period", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    (cancel.payload.data as Record<string, unknown>).current_billing_period = {
      starts_at: "2026-11-01T00:00:00Z",
      ends_at: "2026-12-01T00:00:00Z",
    };
    (cancel.payload.data as Record<string, unknown>).scheduled_change = {
      action: "cancel",
      effective_at: "2026-12-01T00:00:00Z",
    };
    const newerActive = logged("evt_active_after_own_period", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [cancel, newerActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      current_period_start: "2026-11-01T00:00:00Z",
      current_period_end: "2026-12-01T00:00:00Z",
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: "2026-12-01T00:00:00Z",
    });
    expect(subscriptionGrantsAccess(db.rows[0], new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });

  it("stores canceled when a subscription event is logged with data status canceled", async () => {
    const cancel = logged("evt_cancel_status", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.updated";
    const created = logged("evt_created_status", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [cancel, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
  });

  it("does not treat a skipped subscription cancel as a barrier", async () => {
    const cancel = logged("evt_cancel_skipped", "canceled", "2026-12-23T02:00:00.000000Z", "skipped");
    cancel.payload.event_type = "subscription.canceled";
    const created = logged("evt_created_after_skipped_cancel", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [cancel, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
  });

  it("keeps the previous insert when eventTime is omitted and a cancel is logged", async () => {
    const cancel = logged("evt_cancel_no_time", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    const db = fakeDb([], {}, [cancel]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE);
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
  });

  it("stores canceled from a logged cancel that names only the subscription id", async () => {
    const cancel = logged("evt_cancel_sparse", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    cancel.payload.data = { id: "sub_new", status: "canceled" };
    const created = logged("evt_created_after_sparse_cancel", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [cancel, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
  });

  it("does not treat a logged transaction event as a subscription cancel", async () => {
    const transaction = logged("evt_txn_canceled", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    transaction.payload.event_type = "transaction.completed";
    const created = logged("evt_created_after_txn", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb([], {}, [transaction, created]);
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
  });

  it("cancels the inserted row when a subscription cancel is logged after the insert", async () => {
    const created = logged("evt_created_overlap", "active", "2026-12-23T01:00:00.000000Z");
    const events: LoggedEvent[] = [created];
    const db = fakeDb([], {}, events);
    const originalFrom = db.client.from.bind(db.client);
    let reads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table === "lovable_paddle_events") {
        reads += 1;
        if (reads === 2) {
          const cancel = logged("evt_cancel_overlap", "canceled", "2026-12-23T02:00:00.000000Z", "received");
          cancel.payload.event_type = "subscription.canceled";
          events.push(cancel);
        }
        return originalFrom("lovable_paddle_events");
      }
      return originalFrom("subscriptions");
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
  });

  it("cancels a bare insert when a subscription cancel is logged after that insert", async () => {
    const created = logged("evt_created_bare_overlap", "active", "2026-12-23T01:00:00.000000Z");
    const events: LoggedEvent[] = [created];
    const db = fakeDb([], {}, events);
    const originalFrom = db.client.from.bind(db.client);
    let reads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table === "lovable_paddle_events") {
        reads += 1;
        if (reads === 2) {
          const cancel = logged(
            "evt_cancel_bare_overlap",
            "canceled",
            "2026-12-23T02:00:00.000000Z",
            "received",
          );
          cancel.payload.event_type = "subscription.canceled";
          events.push(cancel);
        }
        return originalFrom("lovable_paddle_events");
      }
      const subscriptions = originalFrom("subscriptions");
      return {
        ...subscriptions,
        upsert(row: Row, opts: { onConflict: string; ignoreDuplicates?: boolean }) {
          const pending = subscriptions.upsert(row, opts);
          return Promise.resolve(pending);
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(created));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
  });

  it("cancels a subscription row that appears after an unmatched cancel update", async () => {
    const db = fakeDb([]);
    db.rows.push({ ...NEW_ACTIVE });
    const filters: string[] = [];
    const client = {
      from(table: "subscriptions") {
        const inner = db.client.from(table);
        return {
          select(columns: "*") {
            let chain = inner.select(columns);
            const wrapped = {
              eq(column: "paddle_subscription_id" | "environment", value: string) {
                filters.push(`select:${column}`);
                chain = chain.eq(column, value);
                return wrapped;
              },
              maybeSingle() {
                return chain.maybeSingle();
              },
            };
            return wrapped;
          },
          update(row: Row) {
            let chain = inner.update(row);
            const wrapped = {
              eq(column: "paddle_subscription_id" | "updated_at" | "environment", value: string) {
                filters.push(`update:${column}`);
                chain = chain.eq(column, value);
                return wrapped;
              },
              neq(column: "status", value: "canceled") {
                chain = chain.neq(column, value);
                return wrapped;
              },
              select(columns: "paddle_subscription_id") {
                return chain.select(columns);
              },
            };
            return wrapped;
          },
        };
      },
    };
    const res = await settleUnmatchedSubscriptionCancel(
      client as unknown as SubscriptionsClient<Row>,
      "sub_new",
      { ...NEW_CANCELED },
      "live",
    );
    expect(res).toEqual({ ok: true });
    expect(filters).toEqual([
      "select:paddle_subscription_id",
      "select:environment",
      "update:paddle_subscription_id",
      "update:environment",
    ]);
    expect(db.rows[0].status).toBe("canceled");
  });

  it("leaves no subscription row when an unmatched cancel still finds none", async () => {
    const db = fakeDb([]);
    const res = await settleUnmatchedSubscriptionCancel(
      db.client,
      "sub_new",
      { ...NEW_CANCELED },
      "live",
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows).toHaveLength(0);
  });

  it("retries when the event log cannot be read", async () => {
    const pausedEvent = logged("evt_paused", "paused", "2026-12-23T02:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_old", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:01+00:00" }],
      { events: "boom-events" },
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "boom-events" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when a newer matching pause is still awaiting its processed mark", async () => {
    const firstPause = logged("evt_pause_t1", "paused", "2026-12-23T01:00:00.000000Z", "processed");
    const resume = logged("evt_resume_t2", "active", "2026-12-23T02:00:00.000000Z", "processed");
    const delayedPause = logged("evt_pause_t4", "paused", "2026-12-23T04:00:00.000000Z", "received");
    const active = logged("evt_active_t3", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:04+00:00" }],
      {},
      [firstPause, resume, delayedPause, active],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(active));
    expect(res).toEqual({ ok: false, error: "subscription event order is ambiguous" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("keeps paused when the event history exceeds one page", async () => {
    const filler = Array.from({ length: EVENT_LOG_PAGE }, (_, index) =>
      logged(`evt_fill_${String(index).padStart(4, "0")}`, "active", "2026-12-23T00:00:00.000000Z", "processed"),
    );
    const pausedEvent = logged("evt_zzzz_paused", "paused", "2026-12-23T02:00:00.123900Z", "processed");
    const olderActive = logged("evt_active_old", "active", "2026-12-23T02:00:00.123100Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [...filler, pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("paused");
  });

  it("keeps paused when an older past_due update overlaps a newer pause on an existing row", async () => {
    const pausedEvent = logged("evt_pause_new", "paused", "2026-12-23T03:00:00.000000Z");
    const olderPastDue = logged("evt_past_due_old", "past_due", "2026-12-23T02:00:00.000000Z");
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      [storedActive, olderPastDue, pausedEvent],
    );
    const pastDueCall = upsertPaddleSubscription(
      db.client,
      { ...NEW_ACTIVE, status: "past_due" },
      eventTime(olderPastDue),
    );
    const pauseCall = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(pausedEvent),
    );
    await db.waitUntilParked("update", 2);
    db.releaseOne("update", "paused");
    db.releaseOne("update", "past_due");
    expect(await pauseCall).toEqual({ ok: true });
    expect(await pastDueCall).toEqual({ ok: false, error: "subscription event order is ambiguous" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("stores paused when a newer pause reapply loses the updated_at race", async () => {
    const storedActive = logged("evt_active_t1", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const pastDueRow = { ...NEW_ACTIVE, status: "past_due" };
    const pastDueEvent = logged("evt_past_due_t2", "past_due", "2026-12-23T02:00:00.000000Z");
    const pauseEvent = logged("evt_pause_t3", "paused", "2026-12-23T03:00:00.000000Z");
    const db = concurrentFakeDb([], [storedActive, pastDueEvent, pauseEvent]);
    const insertCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(storedActive));
    const pastDueLoser = upsertPaddleSubscription(db.client, pastDueRow, eventTime(pastDueEvent));
    const pauseLoser = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(pauseEvent),
    );
    await db.waitUntilParked("upsert", 3);
    db.releaseParked("upsert");
    await db.waitUntilParked("update", 2);
    db.releaseOne("update", "past_due");
    db.releaseOne("update", "paused");
    expect(await insertCall).toEqual({ ok: true });
    expect(await pastDueLoser).toEqual({ ok: true });
    const retryStarted = Date.now();
    while (db.parkedCount("update") < 1 && Date.now() - retryStarted < 500) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (db.parkedCount("update") > 0) db.releaseParked("update");
    expect(await pauseLoser).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("paused");
  });

  it("stores paused when an existing-row pause loses the updated_at race and the row is still older", async () => {
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const pauseEvent = logged("evt_pause_new", "paused", "2026-12-23T03:00:00.000000Z");
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      [storedActive, pauseEvent],
    );
    const pauseCall = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(pauseEvent),
    );
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    db.releaseParked("update");
    const retryStarted = Date.now();
    while (db.parkedCount("update") < 1 && Date.now() - retryStarted < 500) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (db.parkedCount("update") > 0) db.releaseParked("update");
    expect(await pauseCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when a bounded reread still cannot settle the subscription row", async () => {
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const pauseEvent = logged("evt_pause_new", "paused", "2026-12-23T03:00:00.000000Z");
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      [storedActive, pauseEvent],
    );
    const pauseCall = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(pauseEvent),
    );
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    db.releaseParked("update");
    const retryStarted = Date.now();
    while (db.parkedCount("update") < 1 && Date.now() - retryStarted < 500) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (db.parkedCount("update") > 0) {
      db.rows[0].updated_at = "2026-12-22T00:00:10+00:00";
      db.releaseParked("update");
    }
    expect(await pauseCall).toEqual({ ok: false, error: "subscription row changed during write" });
    expect(db.rows[0].status).toBe("active");
  });

  it("keeps active when a newer matching active fences an older pause parked on its updated_at", async () => {
    const storedActive = logged("evt_active_t1", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const olderPause = logged("evt_pause_t2", "paused", "2026-12-23T02:00:00.000000Z");
    const newerActive = logged("evt_active_t3", "active", "2026-12-23T03:00:00.000000Z");
    const events = [storedActive, olderPause];
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      events,
    );
    const pauseCall = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(olderPause),
    );
    await db.waitUntilParked("update", 1);
    events.push(newerActive);
    const newerCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    let newerDone = false;
    void newerCall.then(() => {
      newerDone = true;
    });
    const started = Date.now();
    while (!newerDone && db.parkedCount("update") < 2 && Date.now() - started < 2000) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (db.parkedCount("update") > 1) db.releaseOne("update", "active");
    expect(await newerCall).toEqual({ ok: true });
    newerActive.processing_status = "processed";
    db.releaseOne("update", "paused");
    expect(await pauseCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).not.toBe("2026-12-22T00:00:01+00:00");
  });

  it("keeps active when a newer matching active fences a paused conflict loser", async () => {
    const storedActive = logged("evt_active_insert", "active", "2026-12-23T01:00:00.000000Z");
    const olderPause = logged("evt_pause_loser", "paused", "2026-12-23T02:00:00.000000Z");
    const newerActive = logged("evt_active_newer", "active", "2026-12-23T03:00:00.000000Z");
    const events = [storedActive, olderPause];
    const db = concurrentFakeDb([], events);
    const insertCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(storedActive));
    const pauseCall = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(olderPause),
    );
    await db.waitUntilParked("upsert", 2);
    db.releaseOne("upsert", "active");
    expect(await insertCall).toEqual({ ok: true });
    db.releaseOne("upsert", "paused");
    await db.waitUntilParked("update", 1);
    events.push(newerActive);
    const newerCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    let newerDone = false;
    void newerCall.then(() => {
      newerDone = true;
    });
    const started = Date.now();
    while (!newerDone && db.parkedCount("update") < 2 && Date.now() - started < 2000) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (db.parkedCount("update") > 1) db.releaseOne("update", "active");
    expect(await newerCall).toEqual({ ok: true });
    newerActive.processing_status = "processed";
    db.releaseOne("update", "paused");
    expect(await pauseCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
  });

  it("keeps active when a newer matching active fences a pause whose first write missed", async () => {
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const olderPause = logged("evt_pause_retry", "paused", "2026-12-23T02:00:00.000000Z");
    const newerActive = logged("evt_active_newer", "active", "2026-12-23T03:00:00.000000Z");
    const events = [storedActive, olderPause];
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      events,
    );
    const pauseCall = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(olderPause),
    );
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    db.releaseParked("update");
    const retryStarted = Date.now();
    while (db.parkedCount("update") < 1 && Date.now() - retryStarted < 500) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(db.parkedCount("update")).toBe(1);
    events.push(newerActive);
    const newerCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    let newerDone = false;
    void newerCall.then(() => {
      newerDone = true;
    });
    const started = Date.now();
    while (!newerDone && db.parkedCount("update") < 2 && Date.now() - started < 2000) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (db.parkedCount("update") > 1) db.releaseOne("update", "active");
    expect(await newerCall).toEqual({ ok: true });
    newerActive.processing_status = "processed";
    db.releaseOne("update", "paused");
    expect(await pauseCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
  });

  it("keeps active when a newer matching conflict loser fences an older pause parked on its updated_at", async () => {
    const storedActive = logged("evt_active_insert", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const olderPause = logged("evt_pause_parked", "paused", "2026-12-23T02:00:00.000000Z");
    const newerActive = logged("evt_active_missed_read", "active", "2026-12-23T03:00:00.000000Z");
    const events = [storedActive];
    const db = concurrentFakeDb([], events);
    const insertCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(storedActive));
    await db.waitUntilParked("upsert", 1);
    const missedCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    await db.waitUntilParked("upsert", 2);
    db.releaseOne("upsert", "active");
    expect(await insertCall).toEqual({ ok: true });
    const pauseCall = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(olderPause),
    );
    await db.waitUntilParked("update", 1);
    events.push(olderPause, newerActive);
    db.releaseOne("upsert", "active");
    let missedDone = false;
    void missedCall.then(() => {
      missedDone = true;
    });
    const started = Date.now();
    while (!missedDone && db.parkedCount("update") < 2 && Date.now() - started < 2000) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (db.parkedCount("update") > 1) db.releaseOne("update", "active");
    expect(await missedCall).toEqual({ ok: true });
    newerActive.processing_status = "processed";
    db.releaseOne("update", "paused");
    expect(await pauseCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
  });

  it("retries when an unresolved matching pause would discard a valid resume", async () => {
    const firstPause = logged("evt_pause_t1", "paused", "2026-12-23T01:00:00.000000Z", "received");
    const laterPause = logged("evt_pause_t4", "paused", "2026-12-23T04:00:00.000000Z", "received");
    const resume = logged("evt_resume_t3", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:01+00:00" }],
      {},
      [firstPause, laterPause, resume],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(resume));
    expect(res).toEqual({ ok: false, error: "subscription event order is ambiguous" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("keeps paused when an invalid matching timestamp is followed by a valid newer pause", async () => {
    const invalidPause = logged("evt_a_paused", "paused", "not-a-time", "processed");
    const validPause = logged("evt_z_paused", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_t2", "active", "2026-12-23T02:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [invalidPause, validPause, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("paused");
  });

  it("fences when a missed newer write rereads a row that now matches", async () => {
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const storedPaused = logged("evt_pause_stored", "paused", "2026-12-23T02:00:00.000000Z", "processed");
    const newerActive = logged("evt_active_reread", "active", "2026-12-23T03:00:00.000000Z");
    const db = concurrentFakeDb(
      [{ ...PAUSED, paddle_subscription_id: "sub_new", created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      [storedActive, storedPaused, newerActive],
    );
    const newerCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    await db.waitUntilParked("update", 1);
    db.rows[0].status = "active";
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    db.releaseParked("update");
    const fenceStarted = Date.now();
    while (db.parkedCount("update") < 1 && Date.now() - fenceStarted < 500) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(db.parkedCount("update")).toBe(1);
    db.releaseParked("update");
    expect(await newerCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).not.toBe("2026-12-22T00:00:09+00:00");
  });

  it("fences when the second reread finds a row that now matches the newer event", async () => {
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const storedPaused = logged("evt_pause_stored", "paused", "2026-12-23T02:00:00.000000Z", "processed");
    const newerActive = logged("evt_active_second_reread", "active", "2026-12-23T03:00:00.000000Z");
    const db = concurrentFakeDb(
      [{ ...PAUSED, paddle_subscription_id: "sub_new", created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      [storedActive, storedPaused, newerActive],
    );
    const newerCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    db.releaseParked("update");
    const retryStarted = Date.now();
    while (db.parkedCount("update") < 1 && Date.now() - retryStarted < 500) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(db.parkedCount("update")).toBe(1);
    db.rows[0].status = "active";
    db.rows[0].updated_at = "2026-12-22T00:00:10+00:00";
    db.releaseParked("update");
    const fenceStarted = Date.now();
    while (db.parkedCount("update") < 1 && Date.now() - fenceStarted < 500) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(db.parkedCount("update")).toBe(1);
    db.releaseParked("update");
    expect(await newerCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).not.toBe("2026-12-22T00:00:10+00:00");
  });

  it("advances updated_at when a newer matching fence misses and the reread retries", async () => {
    const storedActive = logged("evt_active_t1", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const newerActive = logged("evt_active_t3", "active", "2026-12-23T03:00:00.000000Z");
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      [storedActive, newerActive],
    );
    const newerCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    db.releaseParked("update");
    const retryStarted = Date.now();
    while (db.parkedCount("update") < 1 && Date.now() - retryStarted < 500) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(db.parkedCount("update")).toBe(1);
    db.releaseParked("update");
    expect(await newerCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).not.toBe("2026-12-22T00:00:09+00:00");
  });

  it("retries when a missed existing-row write rereads with no logged producer", async () => {
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const pauseEvent = logged("evt_pause_retry_unknown", "paused", "2026-12-23T03:00:00.000000Z");
    const events = [storedActive, pauseEvent];
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      events,
    );
    const pauseCall = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(pauseEvent),
    );
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    events.splice(0, events.length);
    db.releaseParked("update");
    expect(await pauseCall).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("active");
  });

  it("retries when a second reread cannot establish order after the retry write misses", async () => {
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const pauseEvent = logged("evt_pause_second_unknown", "paused", "2026-12-23T03:00:00.000000Z");
    const events = [storedActive, pauseEvent];
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      events,
    );
    const pauseCall = upsertPaddleSubscription(
      db.client,
      { ...PAUSED, paddle_subscription_id: "sub_new" },
      eventTime(pauseEvent),
    );
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    db.releaseParked("update");
    const retryStarted = Date.now();
    while (db.parkedCount("update") < 1 && Date.now() - retryStarted < 500) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(db.parkedCount("update")).toBe(1);
    db.rows[0].updated_at = "2026-12-22T00:00:10+00:00";
    events.splice(0, events.length);
    db.releaseParked("update");
    expect(await pauseCall).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("active");
  });

  it("updates a newer past_due when other logged events exist but none match the stored row", async () => {
    const priorActive = logged("evt_prior_active", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const newerPastDue = logged("evt_past_due_newer", "past_due", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [priorActive, newerPastDue],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      { ...PAUSED, status: "past_due" },
      eventTime(newerPastDue),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("past_due");
  });

  it("retries when the newest other logged event is unresolved and the incoming past_due is not after it", async () => {
    const unresolvedActive = logged("evt_prior_unresolved", "active", "2026-12-23T02:00:00.000000Z", "received");
    const olderPastDue = logged("evt_past_due_before_unresolved", "past_due", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [unresolvedActive, olderPastDue],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      { ...PAUSED, status: "past_due" },
      eventTime(olderPastDue),
    );
    expect(res).toEqual({ ok: false, error: "subscription event order is ambiguous" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when another logged event has an unparseable occurred_at and none match the stored row", async () => {
    const priorActive = logged("evt_prior_orderable", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const badTime = logged("evt_prior_bad_time", "trialing", "not-a-time", "processed");
    const newerPastDue = logged("evt_past_due_after_bad", "past_due", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [priorActive, badTime, newerPastDue],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      { ...PAUSED, status: "past_due" },
      eventTime(newerPastDue),
    );
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("leaves the stored row unchanged when an older past_due has no matching producer", async () => {
    const priorActive = logged("evt_prior_active", "active", "2026-12-23T02:00:00.000000Z", "processed");
    const olderPastDue = logged("evt_past_due_older", "past_due", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [priorActive, olderPastDue],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      { ...PAUSED, status: "past_due" },
      eventTime(olderPastDue),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when an existing paused row has no logged producer and an older active arrives", async () => {
    const olderActive = logged("evt_active_noproducer", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when an existing-row update has an unparseable occurred_at and a newer pause is logged", async () => {
    const pausedEvent = logged("evt_paused_newer", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_bad_time", "active", "not-a-time");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when an existing-row update has a null occurred_at and a newer pause is logged", async () => {
    const pausedEvent = logged("evt_paused_newer", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_null_time", "active", "2026-12-23T01:00:00.000000Z");
    olderActive.payload.occurred_at = null;
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, {
      occurredAt: null,
      eventId: olderActive.paddle_event_id,
      environment: "live",
    });
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("still updates a lifetime pseudo-row when no logged producer matches", async () => {
    const lifetimeEvent = logged("evt_life_update", "past_due", "2026-12-23T02:00:00.000000Z");
    lifetimeEvent.paddle_subscription_id = "lifetime_txn_1";
    const db = fakeDb(
      [
        {
          ...NEW_ACTIVE,
          paddle_subscription_id: "lifetime_txn_1",
          created_at: "2026-12-23T00:00:01+00:00",
          updated_at: "2026-12-23T00:00:02+00:00",
        },
      ],
      {},
      [],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      { ...NEW_ACTIVE, paddle_subscription_id: "lifetime_txn_1", status: "past_due" },
      eventTime(lifetimeEvent),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("past_due");
  });

  it("acknowledges a canceled row with eventTime when no parseable producer is logged", async () => {
    const lateActive = logged("evt_late_active_canceled", "active", "2026-12-23T04:00:00.000000Z");
    lateActive.paddle_subscription_id = "sub_1";
    const db = fakeDb([{ ...CANCELED, created_at: "2026-12-20T00:00:01+00:00", updated_at: "2026-12-20T00:00:02+00:00" }], {}, []);
    const res = await upsertPaddleSubscription(
      db.client,
      { ...LATE_ACTIVE, paddle_subscription_id: "sub_1" },
      eventTime(lateActive),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
    expect(db.rows[0].current_period_end).toBe("2026-12-20T00:00:00Z");
  });

  it("acknowledges a canceled row with eventTime after an unresolved cancel", async () => {
    const cancelEvent = logged("evt_cancel_unresolved", "canceled", "2026-12-23T03:00:00.000000Z", "received");
    cancelEvent.paddle_subscription_id = "sub_1";
    const lateActive = logged("evt_late_active_after_cancel", "active", "2026-12-23T02:00:00.000000Z");
    lateActive.paddle_subscription_id = "sub_1";
    const db = fakeDb(
      [{ ...CANCELED, created_at: "2026-12-20T00:00:01+00:00", updated_at: "2026-12-20T00:00:02+00:00" }],
      {},
      [cancelEvent, lateActive],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      { ...LATE_ACTIVE, paddle_subscription_id: "sub_1" },
      eventTime(lateActive),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
  });

  it("acknowledges a canceled row with eventTime when the incoming occurred_at is unparseable", async () => {
    const lateActive = logged("evt_late_active_bad_time", "active", "not-a-time");
    lateActive.paddle_subscription_id = "sub_1";
    const db = fakeDb(
      [{ ...CANCELED, created_at: "2026-12-20T00:00:01+00:00", updated_at: "2026-12-20T00:00:02+00:00" }],
      {},
      [lateActive],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      { ...LATE_ACTIVE, paddle_subscription_id: "sub_1" },
      eventTime(lateActive),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
  });

  it("still cancels when a delayed cancel arrives with eventTime", async () => {
    const cancelEvent = logged("evt_delayed_cancel", "canceled", "2026-12-23T04:00:00.000000Z");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [cancelEvent],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_CANCELED, eventTime(cancelEvent));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("canceled");
  });

  it("retries when a matching active has an unparseable occurred_at and another producer is logged", async () => {
    const storedActive = logged("evt_active_t1", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const newerActive = logged("evt_active_bad_match", "active", "not-a-time");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      {},
      [storedActive, newerActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:01+00:00");
  });

  it("leaves updated_at unchanged when a duplicate matching active event is delivered again", async () => {
    const storedActive = logged("evt_active_dup", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      {},
      [storedActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(storedActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:01+00:00");
  });

  it("leaves updated_at unchanged when an older matching active event arrives", async () => {
    const storedActive = logged("evt_active_newer_stored", "active", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_older_match", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      {},
      [storedActive, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:01+00:00");
  });

  it("retries when an existing-row update has an overflow month in occurred_at", async () => {
    const pausedEvent = logged("evt_paused_newer", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_month_13", "active", "2026-13-01T00:00:00Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when an existing-row update has an overflow hour in occurred_at", async () => {
    const pausedEvent = logged("evt_paused_newer", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_hour_24", "active", "2026-12-23T24:00:00Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when an existing-row update has an overflow day in occurred_at", async () => {
    const pausedEvent = logged("evt_paused_newer", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_feb_31", "active", "2026-02-31T00:00:00Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when an existing-row update has an overflow minute in occurred_at", async () => {
    const pausedEvent = logged("evt_paused_newer", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_minute_60", "active", "2026-12-23T04:60:00Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when an existing-row update has an overflow second in occurred_at", async () => {
    const pausedEvent = logged("evt_paused_newer", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_second_60", "active", "2026-12-23T04:00:60Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when an existing-row update has an overflow offset hour in occurred_at", async () => {
    const pausedEvent = logged("evt_paused_newer", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_offset_hour", "active", "2026-12-23T01:00:00-24:00");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when an existing-row update has an overflow offset minute in occurred_at", async () => {
    const pausedEvent = logged("evt_paused_newer", "paused", "2026-12-23T03:00:00.000000Z", "processed");
    const olderActive = logged("evt_active_offset_minute", "active", "2026-12-23T02:30:00-00:60");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [pausedEvent, olderActive],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(olderActive));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("paused");
  });

  it("retries when a matching active has no matching logged producer", async () => {
    const matching = logged("evt_active_unsettled", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      {},
      [],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(matching));
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:01+00:00");
  });

  it("keeps ok when the only logged producer of a matching row is retried", async () => {
    const only = logged("evt_active_only", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      {},
      [only],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(only));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:01+00:00");
  });

  it("keeps ok when the only logged event omits status and occurred_at", async () => {
    const only = {
      paddle_event_id: "evt_camel_only",
      environment: "live",
      paddle_subscription_id: "sub_new",
      processing_status: "received",
      payload: {
        eventId: "evt_camel_only",
        data: { id: "sub_new", currentBillingPeriod: { endsAt: NEW_ACTIVE.current_period_end } },
      },
    };
    const db = fakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      {},
      [only],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, {
      occurredAt: null,
      eventId: "evt_camel_only",
      environment: "live",
    });
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:01+00:00");
  });

  it("keeps ok when a lifetime matching row has no matching logged producer", async () => {
    const other = logged("evt_life_other", "paused", "2026-12-23T02:00:00.000000Z", "processed");
    other.paddle_subscription_id = "lifetime_txn_1";
    const matching = logged("evt_life_match", "active", "2026-12-23T03:00:00.000000Z");
    matching.paddle_subscription_id = "lifetime_txn_1";
    const db = fakeDb(
      [
        {
          ...NEW_ACTIVE,
          paddle_subscription_id: "lifetime_txn_1",
          created_at: "2026-12-22T00:00:01+00:00",
          updated_at: "2026-12-22T00:00:01+00:00",
        },
      ],
      {},
      [other, matching],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      { ...NEW_ACTIVE, paddle_subscription_id: "lifetime_txn_1" },
      eventTime(matching),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:01+00:00");
  });

  it("stores a newer resume when the processed match has an invalid occurred_at and a received match is orderable", async () => {
    const processedBad = logged("evt_paused_bad", "paused", "not-a-time", "processed");
    const receivedPaused = logged("evt_paused_valid", "paused", "2026-12-23T01:00:00.000000Z", "received");
    const newerResume = logged("evt_resume_after_bad", "active", "2026-12-23T03:00:00.000000Z");
    const db = fakeDb(
      [{ ...PAUSED, created_at: "2026-12-23T00:00:01+00:00", updated_at: "2026-12-23T00:00:02+00:00" }],
      {},
      [processedBad, receivedPaused, newerResume],
    );
    const res = await upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerResume));
    expect(res).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
  });

  it("retries when a missed matching fence rereads with unsettled order", async () => {
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const newerActive = logged("evt_active_reread_unknown", "active", "2026-12-23T03:00:00.000000Z");
    const events = [storedActive, newerActive];
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      events,
    );
    const newerCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    events.splice(0, events.length);
    db.releaseParked("update");
    expect(await newerCall).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:09+00:00");
  });

  it("keeps ok when a missed matching fence rereads and the incoming event is the only logged producer", async () => {
    const storedActive = logged("evt_active_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    const newerActive = logged("evt_active_reread_only", "active", "2026-12-23T03:00:00.000000Z");
    const events = [storedActive, newerActive];
    const db = concurrentFakeDb(
      [{ ...NEW_ACTIVE, created_at: "2026-12-22T00:00:01+00:00", updated_at: "2026-12-22T00:00:01+00:00" }],
      events,
    );
    const newerCall = upsertPaddleSubscription(db.client, NEW_ACTIVE, eventTime(newerActive));
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    events.splice(0, events.length, newerActive);
    db.releaseParked("update");
    expect(await newerCall).toEqual({ ok: true });
    expect(db.rows[0].status).toBe("active");
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:09+00:00");
  });

  it("keeps ok when a missed lifetime matching fence rereads with unsettled order", async () => {
    const storedActive = logged("evt_life_stored", "active", "2026-12-23T01:00:00.000000Z", "processed");
    storedActive.paddle_subscription_id = "lifetime_txn_1";
    const newerActive = logged("evt_life_reread", "active", "2026-12-23T03:00:00.000000Z");
    newerActive.paddle_subscription_id = "lifetime_txn_1";
    const events = [storedActive, newerActive];
    const db = concurrentFakeDb(
      [
        {
          ...NEW_ACTIVE,
          paddle_subscription_id: "lifetime_txn_1",
          created_at: "2026-12-22T00:00:01+00:00",
          updated_at: "2026-12-22T00:00:01+00:00",
        },
      ],
      events,
    );
    const newerCall = upsertPaddleSubscription(
      db.client,
      { ...NEW_ACTIVE, paddle_subscription_id: "lifetime_txn_1" },
      eventTime(newerActive),
    );
    await db.waitUntilParked("update", 1);
    db.rows[0].updated_at = "2026-12-22T00:00:09+00:00";
    events.splice(0, events.length);
    db.releaseParked("update");
    expect(await newerCall).toEqual({ ok: true });
    expect(db.rows[0].updated_at).toBe("2026-12-22T00:00:09+00:00");
  });

  it("keeps the stored annual plan when a delayed monthly event applies a logged cancel", async () => {
    const cancel = logged("evt_cancel_keep_annual", "canceled", "2026-12-23T02:00:00.000000Z", "processed");
    cancel.payload.event_type = "subscription.canceled";
    (cancel.payload.data as Record<string, unknown>).current_billing_period = {
      starts_at: "2026-11-01T00:00:00Z",
      ends_at: "2026-12-01T00:00:00Z",
    };
    (cancel.payload.data as Record<string, unknown>).scheduled_change = {
      action: "cancel",
      effective_at: "2026-12-01T00:00:00Z",
    };
    const delayedMonthly = logged("evt_monthly_after_annual", "active", "2026-12-23T01:00:00.000000Z");
    const db = fakeDb(
      [{
        ...NEW_ACTIVE,
        user_id: "user-annual",
        paddle_customer_id: "ctm_annual",
        product_id: "verdant_pro_annual",
        price_id: "pro_annual",
        created_at: "2026-12-23T00:00:01+00:00",
        updated_at: "2026-12-23T00:00:02+00:00",
      }],
      {},
      [cancel, delayedMonthly],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      {
        ...NEW_ACTIVE,
        user_id: "user-monthly",
        paddle_customer_id: "ctm_monthly",
        product_id: "verdant_pro",
        price_id: "pro_monthly",
      },
      eventTime(delayedMonthly),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      user_id: "user-annual",
      paddle_subscription_id: "sub_new",
      paddle_customer_id: "ctm_annual",
      product_id: "verdant_pro_annual",
      price_id: "pro_annual",
      environment: "live",
      current_period_start: "2026-11-01T00:00:00Z",
      current_period_end: "2026-12-01T00:00:00Z",
      cancel_at_period_end: true,
      scheduled_change_action: "cancel",
      scheduled_change_at: "2026-12-01T00:00:00Z",
    });
  });

  it("keeps the stored annual plan when an incoming canceled event updates that row", async () => {
    const canceled = logged("evt_incoming_canceled_keep_plan", "canceled", "2026-12-23T02:00:00.000000Z");
    const db = fakeDb(
      [{
        ...NEW_ACTIVE,
        user_id: "user-annual",
        paddle_customer_id: "ctm_annual",
        product_id: "verdant_pro_annual",
        price_id: "pro_annual",
        created_at: "2026-12-23T00:00:01+00:00",
        updated_at: "2026-12-23T00:00:02+00:00",
      }],
      {},
      [canceled],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      {
        ...NEW_CANCELED,
        user_id: "user-monthly",
        paddle_customer_id: "ctm_monthly",
        product_id: "verdant_pro",
        price_id: "pro_monthly",
        current_period_start: "2026-11-01T00:00:00Z",
        current_period_end: "2026-12-01T00:00:00Z",
        scheduled_change_action: "cancel",
        scheduled_change_at: "2026-12-01T00:00:00Z",
      },
      eventTime(canceled),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      user_id: "user-annual",
      paddle_customer_id: "ctm_annual",
      product_id: "verdant_pro_annual",
      price_id: "pro_annual",
      environment: "live",
      current_period_end: "2026-12-01T00:00:00Z",
      scheduled_change_action: "cancel",
    });
  });

  it("leaves a live row unchanged when a sandbox canceled update finds that live row", async () => {
    const canceled = logged("evt_sandbox_canceled_update", "canceled", "2026-12-23T02:00:00.000000Z");
    canceled.environment = "sandbox";
    const db = fakeDb(
      [{
        ...NEW_ACTIVE,
        environment: "live",
        price_id: "pro_annual",
        product_id: "verdant_pro_annual",
        created_at: "2026-12-23T00:00:01+00:00",
        updated_at: "2026-12-23T00:00:02+00:00",
      }],
      {},
      [canceled],
    );
    const res = await upsertPaddleSubscription(
      db.client,
      { ...NEW_CANCELED, environment: "sandbox", price_id: "pro_monthly", product_id: "verdant_pro" },
      eventTime(canceled),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "active",
      environment: "live",
      price_id: "pro_annual",
      product_id: "verdant_pro_annual",
      current_period_end: NEW_ACTIVE.current_period_end,
    });
  });

  it("leaves a live row unchanged when a sandbox canceled update loses the ignored insert", async () => {
    const canceled = logged("evt_sandbox_canceled_ignored_insert", "canceled", "2026-12-23T02:00:00.000000Z");
    canceled.environment = "sandbox";
    const db = fakeDb([], {}, [canceled]);
    const originalFrom = db.client.from.bind(db.client);
    let subscriptionReads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        select(columns: "*") {
          const chain = inner.select(columns);
          return {
            eq(column: "paddle_subscription_id" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            maybeSingle() {
              subscriptionReads += 1;
              if (subscriptionReads === 1) {
                db.rows.push({
                  ...NEW_ACTIVE,
                  environment: "live",
                  price_id: "pro_annual",
                  product_id: "verdant_pro_annual",
                });
                return Promise.resolve({ data: null, error: null });
              }
              return chain.maybeSingle();
            },
          };
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(
      db.client,
      { ...NEW_CANCELED, environment: "sandbox", price_id: "pro_monthly" },
      eventTime(canceled),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "active",
      environment: "live",
      price_id: "pro_annual",
    });
  });

  it("keeps the stored annual plan when a missed canceled update is reevaluated", async () => {
    const canceled = logged("evt_canceled_reevaluate", "canceled", "2026-12-23T02:00:00.000000Z");
    const db = fakeDb(
      [{
        ...NEW_ACTIVE,
        user_id: "user-annual",
        paddle_customer_id: "ctm_annual",
        product_id: "verdant_pro_annual",
        price_id: "pro_annual",
        created_at: "2026-12-23T00:00:01+00:00",
        updated_at: "2026-12-23T00:00:02+00:00",
      }],
      {},
      [canceled],
    );
    const originalFrom = db.client.from.bind(db.client);
    let updates = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        update(patch: Row) {
          const chain = inner.update(patch);
          return {
            eq(column: "paddle_subscription_id" | "updated_at" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            neq(column: "status", value: "canceled") {
              chain.neq(column, value);
              return this;
            },
            select(columns: "paddle_subscription_id") {
              updates += 1;
              if (updates === 1) {
                return Promise.resolve({ data: [], error: null });
              }
              return chain.select(columns);
            },
          };
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(
      db.client,
      {
        ...NEW_CANCELED,
        user_id: "user-monthly",
        paddle_customer_id: "ctm_monthly",
        product_id: "verdant_pro",
        price_id: "pro_monthly",
        current_period_end: "2026-12-01T00:00:00Z",
      },
      eventTime(canceled),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      status: "canceled",
      user_id: "user-annual",
      paddle_customer_id: "ctm_annual",
      product_id: "verdant_pro_annual",
      price_id: "pro_annual",
      environment: "live",
    });
  });

  it("leaves a live row unchanged when the signed sandbox umbrella cancel finds that live row", async () => {
    const h = harness();
    h.subscriptions.set("sub_fixture", {
      paddle_subscription_id: "sub_fixture",
      user_id: "user-annual",
      paddle_customer_id: "ctm_annual",
      product_id: "verdant_pro_annual",
      price_id: "pro_annual",
      environment: "live",
      status: "active",
      current_period_end: "2027-01-01T00:00:00Z",
      cancel_at_period_end: false,
    });
    const cancel = {
      ...subscription("subscription.updated", { status: "canceled" }),
      event_id: "evt_sandbox_umbrella_canceled",
      occurred_at: "2026-12-23T02:00:00.000000Z",
    };
    expect(await h.deliver(cancel)).toEqual({ code: 200, status: "processed:upsert_subscription" });
    expect(h.subscriptions.get("sub_fixture")).toMatchObject({
      status: "active",
      environment: "live",
      price_id: "pro_annual",
      product_id: "verdant_pro_annual",
      current_period_end: "2027-01-01T00:00:00Z",
    });
  });

  it("keeps the stored annual plan when the signed live umbrella cancel updates that row", async () => {
    const h = harness();
    h.subscriptions.set("sub_fixture", {
      paddle_subscription_id: "sub_fixture",
      user_id: "user-annual",
      paddle_customer_id: "ctm_annual",
      product_id: "verdant_pro_annual",
      price_id: "pro_annual",
      environment: "live",
      status: "active",
      current_period_start: "2026-12-01T00:00:00Z",
      current_period_end: "2027-01-01T00:00:00Z",
      cancel_at_period_end: false,
    });
    const cancel = {
      ...subscription("subscription.updated", {
        status: "canceled",
        current_billing_period: {
          starts_at: "2026-11-01T00:00:00Z",
          ends_at: "2026-12-01T00:00:00Z",
        },
        scheduled_change: { action: "cancel", effective_at: "2026-12-01T00:00:00Z" },
      }),
      event_id: "evt_live_umbrella_canceled",
      occurred_at: "2026-12-23T02:00:00.000000Z",
    };
    expect(
      await h.deliver(cancel, {
        environment: "live",
        secret: "different-live-fixture-secret",
      }),
    ).toEqual({ code: 200, status: "processed:upsert_subscription" });
    expect(h.subscriptions.get("sub_fixture")).toMatchObject({
      status: "canceled",
      user_id: "user-annual",
      paddle_customer_id: "ctm_annual",
      product_id: "verdant_pro_annual",
      price_id: "pro_annual",
      environment: "live",
      current_period_start: "2026-11-01T00:00:00Z",
      current_period_end: "2026-12-01T00:00:00Z",
      scheduled_change_action: "cancel",
      scheduled_change_at: "2026-12-01T00:00:00Z",
    });
  });
});

const LIVE_ANNUAL: Row = {
  ...NEW_ACTIVE,
  user_id: "user-annual",
  paddle_customer_id: "ctm_annual",
  product_id: "verdant_pro_annual",
  price_id: "pro_annual",
  environment: "live",
  created_at: "2026-12-23T00:00:01+00:00",
  updated_at: "2026-12-23T00:00:02+00:00",
};

const SANDBOX_MONTHLY_ACTIVE: Row = {
  ...NEW_ACTIVE,
  user_id: "user-monthly",
  paddle_customer_id: "ctm_monthly",
  product_id: "verdant_pro",
  price_id: "pro_monthly",
  environment: "sandbox",
  updated_at: "2026-12-23T04:00:00.000Z",
};

function sandboxActive(eventId: string, occurredAt: string, processingStatus = "processed"): LoggedEvent {
  const event = logged(eventId, "active", occurredAt, processingStatus);
  event.environment = "sandbox";
  return event;
}

function expectLiveAnnualUnchanged(row: Row | undefined): void {
  expect(row).toMatchObject({
    environment: "live",
    price_id: "pro_annual",
    product_id: "verdant_pro_annual",
    status: "active",
    updated_at: LIVE_ANNUAL.updated_at,
  });
}

describe("upsertPaddleSubscription keeps a non-canceled row in its environment", () => {
  it("leaves a live active annual row unchanged after a sandbox active update", async () => {
    const older = sandboxActive("evt_sandbox_older_active", "2026-12-23T01:00:00.000000Z");
    const incoming = sandboxActive(
      "evt_sandbox_newer_active",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, [older, incoming]);
    const res = await upsertPaddleSubscription(db.client, SANDBOX_MONTHLY_ACTIVE, eventTime(incoming));
    expect(res).toEqual({ ok: true });
    expect(db.calls).not.toContain("update");
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("leaves a live row unchanged when the only logged sandbox event is the incoming update", async () => {
    const incoming = sandboxActive(
      "evt_sandbox_only_incoming_active",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, [incoming]);
    const res = await upsertPaddleSubscription(db.client, SANDBOX_MONTHLY_ACTIVE, eventTime(incoming));
    expect(res).toEqual({ ok: true });
    expect(db.calls).not.toContain("update");
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("leaves a live row unchanged when a sandbox active update loses the ignored insert", async () => {
    const older = sandboxActive("evt_sandbox_ignored_older", "2026-12-23T01:00:00.000000Z");
    const incoming = sandboxActive(
      "evt_sandbox_ignored_newer",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([], {}, [older, incoming]);
    const originalFrom = db.client.from.bind(db.client);
    let subscriptionReads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        select(columns: "*") {
          const chain = inner.select(columns);
          return {
            eq(column: "paddle_subscription_id" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            maybeSingle() {
              subscriptionReads += 1;
              if (subscriptionReads === 1) {
                db.rows.push({ ...LIVE_ANNUAL });
                return Promise.resolve({ data: null, error: null });
              }
              return chain.maybeSingle();
            },
          };
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(db.client, SANDBOX_MONTHLY_ACTIVE, eventTime(incoming));
    expect(res).toEqual({ ok: true });
    expect(db.calls).not.toContain("update");
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("leaves a live row unchanged when the only logged sandbox event loses the ignored insert", async () => {
    const incoming = sandboxActive(
      "evt_sandbox_only_ignored_insert",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([], {}, [incoming]);
    const originalFrom = db.client.from.bind(db.client);
    let subscriptionReads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        select(columns: "*") {
          const chain = inner.select(columns);
          return {
            eq(column: "paddle_subscription_id" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            maybeSingle() {
              subscriptionReads += 1;
              if (subscriptionReads === 1) {
                db.rows.push({ ...LIVE_ANNUAL });
                return Promise.resolve({ data: null, error: null });
              }
              return chain.maybeSingle();
            },
          };
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(db.client, SANDBOX_MONTHLY_ACTIVE, eventTime(incoming));
    expect(res).toEqual({ ok: true });
    expect(db.calls).not.toContain("update");
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("leaves a live row unchanged when a missed sandbox update is reevaluated", async () => {
    const older = sandboxActive("evt_sandbox_reeval_older", "2026-12-23T01:00:00.000000Z");
    const incoming = sandboxActive(
      "evt_sandbox_reeval_newer",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, [older, incoming]);
    const originalFrom = db.client.from.bind(db.client);
    let subscriptionReads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        select(columns: "*") {
          const chain = inner.select(columns);
          return {
            eq(column: "paddle_subscription_id" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            maybeSingle() {
              subscriptionReads += 1;
              if (subscriptionReads <= 2) {
                return Promise.resolve({
                  data: { ...LIVE_ANNUAL, environment: "sandbox" },
                  error: null,
                });
              }
              return chain.maybeSingle();
            },
          };
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(db.client, SANDBOX_MONTHLY_ACTIVE, eventTime(incoming));
    expect(res).toEqual({ ok: true });
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("leaves a live row unchanged when reevaluation finds that live row", async () => {
    const older = sandboxActive("evt_sandbox_reeval_live_older", "2026-12-23T01:00:00.000000Z");
    const incoming = sandboxActive(
      "evt_sandbox_reeval_live_newer",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, [older, incoming]);
    const originalFrom = db.client.from.bind(db.client);
    let subscriptionReads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        select(columns: "*") {
          const chain = inner.select(columns);
          return {
            eq(column: "paddle_subscription_id" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            maybeSingle() {
              subscriptionReads += 1;
              if (subscriptionReads === 1) {
                return Promise.resolve({
                  data: { ...LIVE_ANNUAL, environment: "sandbox" },
                  error: null,
                });
              }
              return chain.maybeSingle();
            },
          };
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(db.client, SANDBOX_MONTHLY_ACTIVE, eventTime(incoming));
    expect(res).toEqual({ ok: true });
    expect(db.calls.filter((call) => call === "update")).toHaveLength(1);
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("leaves a live row unchanged when reevaluation sees only the incoming sandbox event", async () => {
    const older = sandboxActive("evt_sandbox_reeval_only_older", "2026-12-23T01:00:00.000000Z");
    const incoming = sandboxActive(
      "evt_sandbox_reeval_only_incoming",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const events = [older, incoming];
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, events);
    const originalFrom = db.client.from.bind(db.client);
    let subscriptionReads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        select(columns: "*") {
          const chain = inner.select(columns);
          return {
            eq(column: "paddle_subscription_id" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            maybeSingle() {
              subscriptionReads += 1;
              if (subscriptionReads === 1) {
                return Promise.resolve({
                  data: { ...LIVE_ANNUAL, environment: "sandbox" },
                  error: null,
                });
              }
              events.splice(0, events.length, incoming);
              return chain.maybeSingle();
            },
          };
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(db.client, SANDBOX_MONTHLY_ACTIVE, eventTime(incoming));
    expect(res).toEqual({ ok: true });
    expect(db.calls.filter((call) => call === "update")).toHaveLength(1);
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("retries a same-environment non-canceled update when that environment's log has only the incoming event", async () => {
    const incoming = logged(
      "evt_live_only_incoming_monthly",
      "active",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, [incoming]);
    const res = await upsertPaddleSubscription(
      db.client,
      {
        ...LIVE_ANNUAL,
        user_id: "user-monthly",
        paddle_customer_id: "ctm_monthly",
        product_id: "verdant_pro",
        price_id: "pro_monthly",
        updated_at: "2026-12-23T04:00:00.000Z",
      },
      eventTime(incoming),
    );
    expect(res).toEqual({ ok: false, error: "subscription event order is unknown" });
    expect(db.calls).not.toContain("update");
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("keeps a canceled live row canceled when the only logged sandbox event is a non-canceled update", async () => {
    const incoming = sandboxActive(
      "evt_sandbox_only_after_cancel",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL, status: "canceled" }], {}, [incoming]);
    const res = await upsertPaddleSubscription(db.client, SANDBOX_MONTHLY_ACTIVE, eventTime(incoming));
    expect(res).toEqual({ ok: true });
    expect(db.calls).not.toContain("update");
    expect(db.rows[0]).toMatchObject({
      environment: "live",
      status: "canceled",
      price_id: "pro_annual",
    });
  });

  it("does not rewrite a reevaluated row when no environment can be established", async () => {
    const older = sandboxActive("evt_sandbox_reeval_missing_older", "2026-12-23T01:00:00.000000Z");
    const incomingEvent = sandboxActive(
      "evt_sandbox_reeval_missing_newer",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, [older, incomingEvent]);
    const incoming = { ...SANDBOX_MONTHLY_ACTIVE };
    const originalFrom = db.client.from.bind(db.client);
    let updates = 0;
    let subscriptionReads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        select(columns: "*") {
          const chain = inner.select(columns);
          return {
            eq(column: "paddle_subscription_id" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            maybeSingle() {
              subscriptionReads += 1;
              if (subscriptionReads === 1) {
                return Promise.resolve({
                  data: { ...LIVE_ANNUAL, environment: "sandbox" },
                  error: null,
                });
              }
              return chain.maybeSingle();
            },
          };
        },
        update(patch: Row) {
          const chain = inner.update(patch);
          return {
            eq(column: "paddle_subscription_id" | "updated_at" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            neq(column: "status", value: "canceled") {
              chain.neq(column, value);
              return this;
            },
            select(columns: "paddle_subscription_id") {
              updates += 1;
              if (updates === 1) {
                delete (incoming as { environment?: string }).environment;
                return Promise.resolve({ data: [], error: null });
              }
              return chain.select(columns);
            },
          };
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(db.client, incoming);
    expect(res).toEqual({ ok: false, error: "subscription environment is missing" });
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("leaves a live row unchanged when a matching sandbox event reaches the fence", async () => {
    const older = sandboxActive("evt_sandbox_fence_older", "2026-12-23T01:00:00.000000Z");
    const incoming = sandboxActive(
      "evt_sandbox_fence_newer",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, [older, incoming]);
    const res = await upsertPaddleSubscription(
      db.client,
      { ...LIVE_ANNUAL, updated_at: "2026-12-23T04:00:00.000Z" },
      eventTime(incoming),
    );
    expect(res).toEqual({ ok: true });
    expect(db.calls).not.toContain("update");
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("leaves a live row unchanged when a matching sandbox fence write misses and retries", async () => {
    const older = sandboxActive("evt_sandbox_fence_retry_older", "2026-12-23T01:00:00.000000Z");
    const incoming = sandboxActive(
      "evt_sandbox_fence_retry_newer",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, [older, incoming]);
    const originalFrom = db.client.from.bind(db.client);
    let subscriptionReads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        select(columns: "*") {
          const chain = inner.select(columns);
          return {
            eq(column: "paddle_subscription_id" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            maybeSingle() {
              subscriptionReads += 1;
              if (subscriptionReads === 1) {
                return Promise.resolve({
                  data: { ...LIVE_ANNUAL, environment: "sandbox" },
                  error: null,
                });
              }
              return chain.maybeSingle();
            },
          };
        },
      };
    }) as typeof db.client.from;
    const res = await upsertPaddleSubscription(
      db.client,
      { ...LIVE_ANNUAL, environment: "sandbox", updated_at: "2026-12-23T04:00:00.000Z" },
      eventTime(incoming),
    );
    expect(res).toEqual({ ok: true });
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("still writes a newer non-canceled update in the same environment", async () => {
    const older = logged("evt_live_older_active", "active", "2026-12-23T01:00:00.000000Z");
    const incoming = logged(
      "evt_live_newer_active",
      "active",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([{ ...LIVE_ANNUAL }], {}, [older, incoming]);
    const res = await upsertPaddleSubscription(
      db.client,
      {
        ...LIVE_ANNUAL,
        user_id: "user-monthly",
        paddle_customer_id: "ctm_monthly",
        product_id: "verdant_pro",
        price_id: "pro_monthly",
        updated_at: "2026-12-23T04:00:00.000Z",
      },
      eventTime(incoming),
    );
    expect(res).toEqual({ ok: true });
    expect(db.rows[0]).toMatchObject({
      environment: "live",
      price_id: "pro_monthly",
      product_id: "verdant_pro",
      status: "active",
    });
  });

  it("does not rewrite an existing row when no environment can be established", async () => {
    const db = fakeDb([{ ...LIVE_ANNUAL }]);
    const row = { ...LIVE_ANNUAL, price_id: "pro_monthly" } as Row;
    delete (row as { environment?: string }).environment;
    const res = await upsertPaddleSubscription(db.client, row);
    expect(res.ok).toBe(false);
    expect(db.calls).not.toContain("update");
    expectLiveAnnualUnchanged(db.rows[0]);
  });

  it("does not reapply an ignored insert when no environment can be established", async () => {
    const older = sandboxActive("evt_sandbox_ignored_missing_older", "2026-12-23T01:00:00.000000Z");
    const incomingEvent = sandboxActive(
      "evt_sandbox_ignored_missing_newer",
      "2026-12-23T02:00:00.000000Z",
      "received",
    );
    const db = fakeDb([], {}, [older, incomingEvent]);
    const originalFrom = db.client.from.bind(db.client);
    let subscriptionReads = 0;
    db.client.from = ((table: "subscriptions" | "lovable_paddle_events") => {
      if (table !== "subscriptions") return originalFrom(table);
      const inner = originalFrom(table);
      return {
        ...inner,
        select(columns: "*") {
          const chain = inner.select(columns);
          return {
            eq(column: "paddle_subscription_id" | "environment", value: string) {
              chain.eq(column, value);
              return this;
            },
            maybeSingle() {
              subscriptionReads += 1;
              if (subscriptionReads === 1) {
                db.rows.push({ ...LIVE_ANNUAL });
                return Promise.resolve({ data: null, error: null });
              }
              return chain.maybeSingle();
            },
          };
        },
      };
    }) as typeof db.client.from;
    const row = { ...SANDBOX_MONTHLY_ACTIVE };
    delete (row as { environment?: string }).environment;
    const res = await upsertPaddleSubscription(db.client, row);
    expect(res.ok).toBe(false);
    expect(db.calls).not.toContain("update");
    expectLiveAnnualUnchanged(db.rows[0]);
  });
});
