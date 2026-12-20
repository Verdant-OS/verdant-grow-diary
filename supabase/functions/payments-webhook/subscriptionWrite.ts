/**
 * Write path for the Paddle subscription mirror row (`public.subscriptions`).
 *
 * Kept out of index.ts so the write itself can be tested without Deno or a
 * database: callers pass any client with the small PostgREST surface below.
 */

export type SubscriptionWriteResult = { ok: true } | { ok: false; error: string };

type DbError = { message: string } | null;

export interface SubscriptionsTable<Row> {
  upsert(
    row: Row,
    options: { onConflict: string; ignoreDuplicates?: boolean },
  ): PromiseLike<{ error: DbError }>;
}

export interface SubscriptionsClient<Row> {
  from(table: "subscriptions"): SubscriptionsTable<Row>;
}

export async function upsertPaddleSubscription<Row extends { paddle_subscription_id: string }>(
  client: SubscriptionsClient<Row>,
  row: Row,
): Promise<SubscriptionWriteResult> {
  const { error } = await client
    .from("subscriptions")
    .upsert(row, { onConflict: "paddle_subscription_id" });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
