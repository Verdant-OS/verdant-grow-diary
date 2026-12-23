/**
 * Paddle subscription mirror write, kept out of index.ts so vitest can load it.
 *
 * Paddle does not promise delivery order and retries any event that got a
 * 5xx, so a `subscription.updated` (status active) can land after
 * `subscription.canceled`. A canceled Paddle subscription is final: a new
 * purchase creates a new subscription id. So a canceled row is never
 * overwritten here. The Stripe sink uses the same rule
 * (stripe-webhook updateRowUnlessCanceled).
 *
 * 1. Update the row unless it is canceled.
 * 2. If nothing was updated, insert it only if no row has that id yet. A
 *    canceled row with that id stays as it is.
 * 3. Reapply the canceled-guarded update after the insert attempt. Two
 *    events for a previously unseen id can both miss the first update;
 *    ignoreDuplicates then drops the later insert. The second update writes
 *    that later event unless the stored row is already canceled.
 *
 * A skipped write is still `ok: true`: the event is handled, and retrying it
 * would change nothing.
 */
export type SubscriptionWriteResult = { ok: true } | { ok: false; error: string };

type DbError = { message: string } | null;

export interface SubscriptionsUpdateFilter {
  eq(column: "paddle_subscription_id", value: string): SubscriptionsUpdateFilter;
  neq(column: "status", value: "canceled"): SubscriptionsUpdateFilter;
  select(columns: "paddle_subscription_id"): PromiseLike<{
    data: Array<{ paddle_subscription_id: string }> | null;
    error: DbError;
  }>;
}

export interface SubscriptionsTable<Row> {
  update(row: Row): SubscriptionsUpdateFilter;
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
  const updated = await client
    .from("subscriptions")
    .update(row)
    .eq("paddle_subscription_id", row.paddle_subscription_id)
    .neq("status", "canceled")
    .select("paddle_subscription_id");
  if (updated.error) return { ok: false, error: updated.error.message };
  if ((updated.data ?? []).length > 0) return { ok: true };

  const inserted = await client
    .from("subscriptions")
    .upsert(row, { onConflict: "paddle_subscription_id", ignoreDuplicates: true });
  if (inserted.error) return { ok: false, error: inserted.error.message };

  const reapplied = await client
    .from("subscriptions")
    .update(row)
    .eq("paddle_subscription_id", row.paddle_subscription_id)
    .neq("status", "canceled")
    .select("paddle_subscription_id");
  if (reapplied.error) return { ok: false, error: reapplied.error.message };
  return { ok: true };
}
