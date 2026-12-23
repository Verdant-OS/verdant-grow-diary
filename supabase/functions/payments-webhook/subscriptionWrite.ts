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
 * 3. After the insert attempt, reapply the canceled-guarded update only
 *    when this call did not insert the row. Two events for a previously
 *    unseen id can both miss the first update; ignoreDuplicates then drops
 *    the later insert. The second update writes that later event unless
 *    the stored row is already canceled. The call that inserted must not
 *    reapply: a later event may already have written a newer status, and
 *    a delayed reapply would restore the inserter's older status. The
 *    insert omits updated_at so the column defaults match created_at. A
 *    conflict loser reads that pair and reapplies only while they are still
 *    equal, and only if updated_at is unchanged, so a pause that lands
 *    before the loser resumes is left in place. An incoming canceled row
 *    skips that freshness check and the updated_at filter, and still
 *    refuses to overwrite a stored canceled row, so a delayed cancel is
 *    not dropped after a later active update. Period timestamps compare
 *    as instants, so a stored +00:00 value matches an incoming Z value
 *    and a duplicate event does not advance updated_at. Before that first
 *    update, a stored non-canceled row that already matches the incoming
 *    row is left untouched, so the update trigger cannot move updated_at
 *    and make a later paused conflict loser treat the row as changed.
 *    If that read finds no row, the initial update is skipped: a row
 *    inserted after the miss must not be rewritten by this call's update.
 *    created_at and updated_at come back from the same read, so they
 *    compare as exact strings and a same-millisecond pause is not treated
 *    as untouched. When the client cannot
 *    return the inserted id, read the stored row and reapply only if it
 *    differs and is not canceled, so a single successful insert stays one
 *    write.
 *
 * A skipped write is still `ok: true`: the event is handled, and retrying it
 * would change nothing.
 */
export type SubscriptionWriteResult = { ok: true } | { ok: false; error: string };

type DbError = { message: string } | null;

export interface SubscriptionsUpdateFilter {
  eq(
    column: "paddle_subscription_id" | "updated_at",
    value: string,
  ): SubscriptionsUpdateFilter;
  neq(column: "status", value: "canceled"): SubscriptionsUpdateFilter;
  select(columns: "paddle_subscription_id"): PromiseLike<{
    data: Array<{ paddle_subscription_id: string }> | null;
    error: DbError;
  }>;
}

export interface SubscriptionsSelectFilter<Row> {
  eq(column: "paddle_subscription_id", value: string): SubscriptionsSelectFilter<Row>;
  maybeSingle(): PromiseLike<{ data: Row | null; error: DbError }>;
}

export interface SubscriptionsTable<Row> {
  update(row: Row): SubscriptionsUpdateFilter;
  upsert(
    row: Row,
    options: { onConflict: string; ignoreDuplicates?: boolean; defaultToNull?: boolean },
  ): PromiseLike<{ error: DbError }> & {
    select?(columns: "paddle_subscription_id"): PromiseLike<{
      data: Array<{ paddle_subscription_id: string }> | null;
      error: DbError;
    }>;
  };
  select(columns: "*"): SubscriptionsSelectFilter<Row>;
}

class SubscriptionMirrorFields {
  static sameInstant(stored: unknown, incoming: unknown): boolean {
    if (stored === incoming) return true;
    if (typeof stored !== "string" || typeof incoming !== "string") return false;
    const storedMs = Date.parse(stored);
    const incomingMs = Date.parse(incoming);
    return Number.isFinite(storedMs) && Number.isFinite(incomingMs) && storedMs === incomingMs;
  }

  static sameField(key: string, stored: unknown, incoming: unknown): boolean {
    if (stored === incoming) return true;
    if (
      key !== "current_period_start" &&
      key !== "current_period_end" &&
      key !== "scheduled_change_at"
    ) {
      return false;
    }
    return SubscriptionMirrorFields.sameInstant(stored, incoming);
  }

  static storedMatchesIncoming(
    stored: Record<string, unknown>,
    incoming: Record<string, unknown>,
  ): boolean {
    for (const key of Object.keys(incoming)) {
      if (key === "updated_at") continue;
      if (!SubscriptionMirrorFields.sameField(key, stored[key], incoming[key])) return false;
    }
    return true;
  }

  static insertRow<Row extends Record<string, unknown>>(row: Row): Row {
    const inserted = { ...row };
    delete inserted.updated_at;
    return inserted;
  }

  static untouchedSinceInsert(stored: Record<string, unknown>): boolean {
    return (
      typeof stored.created_at === "string" &&
      typeof stored.updated_at === "string" &&
      stored.created_at === stored.updated_at
    );
  }
}

class SubscriptionUpsertAttempt {
  static insertedId(
    data: Array<{ paddle_subscription_id: string }> | null,
  ): boolean {
    return (data ?? []).length > 0;
  }
}

export interface SubscriptionsClient<Row> {
  from(table: "subscriptions"): SubscriptionsTable<Row>;
}

export async function upsertPaddleSubscription<Row extends { paddle_subscription_id: string }>(
  client: SubscriptionsClient<Row>,
  row: Row,
): Promise<SubscriptionWriteResult> {
  const existing = await client
    .from("subscriptions")
    .select("*")
    .eq("paddle_subscription_id", row.paddle_subscription_id)
    .maybeSingle();
  if (existing.error) return { ok: false, error: existing.error.message };
  if (existing.data) {
    const existingRow = existing.data as Record<string, unknown>;
    if (
      existingRow.status !== "canceled" &&
      SubscriptionMirrorFields.storedMatchesIncoming(existingRow, row as Record<string, unknown>)
    ) {
      return { ok: true };
    }

    const updated = await client
      .from("subscriptions")
      .update(row)
      .eq("paddle_subscription_id", row.paddle_subscription_id)
      .neq("status", "canceled")
      .select("paddle_subscription_id");
    if (updated.error) return { ok: false, error: updated.error.message };
    if ((updated.data ?? []).length > 0) return { ok: true };
  }

  // Omit updated_at so a fresh insert keeps the column default equal to
  // created_at. defaultToNull false makes PostgREST use that default.
  const insertRow = SubscriptionMirrorFields.insertRow(row as Record<string, unknown>) as Row;
  const upserted = client.from("subscriptions").upsert(insertRow, {
    onConflict: "paddle_subscription_id",
    ignoreDuplicates: true,
    defaultToNull: false,
  });

  if (typeof upserted.select === "function") {
    const inserted = await upserted.select("paddle_subscription_id");
    if (inserted.error) return { ok: false, error: inserted.error.message };
    if (SubscriptionUpsertAttempt.insertedId(inserted.data)) return { ok: true };
  } else {
    const inserted = await upserted;
    if (inserted.error) return { ok: false, error: inserted.error.message };
  }

  const stored = await client
    .from("subscriptions")
    .select("*")
    .eq("paddle_subscription_id", row.paddle_subscription_id)
    .maybeSingle();
  if (stored.error) return { ok: false, error: stored.error.message };
  if (!stored.data) return { ok: false, error: "subscription row missing after insert" };
  const storedRow = stored.data as Record<string, unknown>;
  if (storedRow.status === "canceled") return { ok: true };
  if (SubscriptionMirrorFields.storedMatchesIncoming(storedRow, row as Record<string, unknown>)) {
    return { ok: true };
  }
  const incomingCanceled = (row as Record<string, unknown>).status === "canceled";
  const timestampsPresent =
    typeof storedRow.created_at === "string" && typeof storedRow.updated_at === "string";
  if (
    !incomingCanceled &&
    timestampsPresent &&
    !SubscriptionMirrorFields.untouchedSinceInsert(storedRow)
  ) {
    return { ok: true };
  }

  let reapply = client
    .from("subscriptions")
    .update(row)
    .eq("paddle_subscription_id", row.paddle_subscription_id)
    .neq("status", "canceled");
  if (!incomingCanceled && typeof storedRow.updated_at === "string") {
    reapply = reapply.eq("updated_at", storedRow.updated_at);
  }
  const reapplied = await reapply.select("paddle_subscription_id");
  if (reapplied.error) return { ok: false, error: reapplied.error.message };
  return { ok: true };
}
