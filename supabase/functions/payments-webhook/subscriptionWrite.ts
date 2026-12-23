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
 *    A processed event that matches the stored row is not treated as the
 *    writer when a newer matching event is still received or failed. That
 *    case returns a retryable failure. The event-log read pages in
 *    paddle_event_id order when the client supports order and range.
 *    A non-canceled update requires the observed updated_at. An empty
 *    conditional update rereads the row and reevaluates order. A stored
 *    canceled row still stays canceled.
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

export type SubscriptionEventTime = {
  occurredAt: string | null;
  eventId: string;
  environment: string;
};

type EventLogRow = {
  paddle_event_id: string;
  processing_status: string;
  payload: unknown;
};

class PaddleOccurredAt {
  static parts(value: string): { epochSecond: number; fraction: string } | null {
    const match =
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    const fraction = match[7] ?? "";
    const zone = match[8];
    let offsetMinutes = 0;
    if (zone !== "Z") {
      const sign = zone.startsWith("-") ? -1 : 1;
      offsetMinutes = sign * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(4, 6)));
    }
    const epochSecond =
      Date.UTC(year, month - 1, day, hour, minute, second) / 1000 - offsetMinutes * 60;
    if (!Number.isFinite(epochSecond)) return null;
    return { epochSecond, fraction };
  }

  static compare(left: string, right: string): number | null {
    const a = PaddleOccurredAt.parts(left);
    const b = PaddleOccurredAt.parts(right);
    if (!a || !b) return null;
    if (a.epochSecond !== b.epochSecond) return a.epochSecond < b.epochSecond ? -1 : 1;
    const width = Math.max(a.fraction.length, b.fraction.length);
    const aFraction = a.fraction.padEnd(width, "0");
    const bFraction = b.fraction.padEnd(width, "0");
    if (aFraction === bFraction) return 0;
    return aFraction < bFraction ? -1 : 1;
  }
}

class PaddleEventLog {
  static occurredAt(payload: unknown): string | null {
    if (!payload || typeof payload !== "object") return null;
    const record = payload as Record<string, unknown>;
    if (typeof record.occurred_at === "string") return record.occurred_at;
    if (typeof record.occurredAt === "string") return record.occurredAt;
    return null;
  }

  static data(payload: unknown): Record<string, unknown> | null {
    if (!payload || typeof payload !== "object") return null;
    const data = (payload as Record<string, unknown>).data;
    if (!data || typeof data !== "object") return null;
    return data as Record<string, unknown>;
  }

  static matchesStored(payload: unknown, stored: Record<string, unknown>): boolean {
    const data = PaddleEventLog.data(payload);
    if (!data || typeof data.status !== "string" || data.status !== stored.status) return false;
    const period = data.current_billing_period ?? data.currentBillingPeriod;
    if (period && typeof period === "object") {
      const ends = (period as Record<string, unknown>).ends_at ?? (period as Record<string, unknown>).endsAt;
      if (typeof ends === "string" && !SubscriptionMirrorFields.sameInstant(stored.current_period_end, ends)) {
        return false;
      }
    }
    return true;
  }

  static producer(
    events: EventLogRow[],
    stored: Record<string, unknown>,
    incomingEventId: string,
  ): EventLogRow | null {
    const matching = events.filter(
      (event) =>
        event.paddle_event_id !== incomingEventId &&
        event.processing_status !== "skipped" &&
        PaddleEventLog.matchesStored(event.payload, stored),
    );
    const processed = matching.filter((event) => event.processing_status === "processed");
    const pool = processed.length > 0 ? processed : matching.filter((event) => event.processing_status !== "processed");
    let chosen: EventLogRow | null = null;
    for (const event of pool) {
      if (!chosen) {
        chosen = event;
        continue;
      }
      const chosenAt = PaddleEventLog.occurredAt(chosen.payload);
      const eventAt = PaddleEventLog.occurredAt(event.payload);
      if (!chosenAt || !eventAt) continue;
      const order = PaddleOccurredAt.compare(eventAt, chosenAt);
      if (order === null) continue;
      if (order > 0 || (order === 0 && event.paddle_event_id > chosen.paddle_event_id)) chosen = event;
    }
    return chosen;
  }

  static newestUnresolvedAfter(
    events: EventLogRow[],
    stored: Record<string, unknown>,
    incomingEventId: string,
    producer: EventLogRow,
  ): EventLogRow | null {
    const producerAt = PaddleEventLog.occurredAt(producer.payload);
    if (!producerAt) return null;
    let chosen: EventLogRow | null = null;
    for (const event of events) {
      if (event.paddle_event_id === incomingEventId) continue;
      if (event.processing_status === "skipped" || event.processing_status === "processed") continue;
      if (!PaddleEventLog.matchesStored(event.payload, stored)) continue;
      const eventAt = PaddleEventLog.occurredAt(event.payload);
      if (!eventAt) continue;
      const order = PaddleOccurredAt.compare(eventAt, producerAt);
      if (order === null) continue;
      if (!(order > 0 || (order === 0 && event.paddle_event_id > producer.paddle_event_id))) continue;
      if (!chosen) {
        chosen = event;
        continue;
      }
      const chosenAt = PaddleEventLog.occurredAt(chosen.payload);
      if (!chosenAt) continue;
      const newer = PaddleOccurredAt.compare(eventAt, chosenAt);
      if (newer === null) continue;
      if (newer > 0 || (newer === 0 && event.paddle_event_id > chosen.paddle_event_id)) chosen = event;
    }
    return chosen;
  }

  static incomingIsAfter(
    incoming: SubscriptionEventTime,
    producer: EventLogRow,
  ): boolean | null {
    const producerAt = PaddleEventLog.occurredAt(producer.payload);
    if (!incoming.occurredAt || !producerAt) return null;
    const order = PaddleOccurredAt.compare(incoming.occurredAt, producerAt);
    if (order === null) return null;
    if (order !== 0) return order > 0;
    return incoming.eventId > producer.paddle_event_id;
  }
}

class SubscriptionUpsertAttempt {
  static insertedId(
    data: Array<{ paddle_subscription_id: string }> | null,
  ): boolean {
    return (data ?? []).length > 0;
  }
}

export interface EventLogFilter {
  eq(column: "paddle_subscription_id" | "environment", value: string): EventLogFilter;
  order?(column: "paddle_event_id", options: { ascending: boolean }): EventLogFilter;
  range?(from: number, to: number): EventLogFilter;
  then: PromiseLike<{ data: EventLogRow[] | null; error: DbError }>["then"];
}

class SubscriptionEventLogRead {
  static readonly PAGE_SIZE = 500;

  static pageQuery(filter: EventLogFilter, from: number): EventLogFilter {
    let query = filter;
    if (typeof query.order === "function") {
      query = query.order("paddle_event_id", { ascending: true });
    }
    if (typeof query.range === "function") {
      query = query.range(from, from + SubscriptionEventLogRead.PAGE_SIZE - 1);
    }
    return query;
  }
}

class SubscriptionWriteRetry {
  static readonly AMBIGUOUS = "subscription event order is ambiguous";
  static readonly CHANGED = "subscription row changed during write";
}

export interface SubscriptionsClient<Row> {
  from(table: "subscriptions"): SubscriptionsTable<Row>;
  from(table: "lovable_paddle_events"): {
    select(columns: "paddle_event_id, processing_status, payload"): EventLogFilter;
  };
}

async function readSubscriptionEvents(
  client: SubscriptionsClient<{ paddle_subscription_id: string }>,
  paddleSubscriptionId: string,
  environment: string,
): Promise<{ ok: true; events: EventLogRow[] } | { ok: false; error: string }> {
  const events: EventLogRow[] = [];
  let from = 0;
  for (;;) {
    const base = client
      .from("lovable_paddle_events")
      .select("paddle_event_id, processing_status, payload")
      .eq("paddle_subscription_id", paddleSubscriptionId)
      .eq("environment", environment);
    const paged = typeof base.range === "function";
    const listed = await SubscriptionEventLogRead.pageQuery(base, from);
    if (listed.error) return { ok: false, error: listed.error.message };
    const page = listed.data ?? [];
    events.push(...page);
    if (!paged || page.length < SubscriptionEventLogRead.PAGE_SIZE) break;
    from += SubscriptionEventLogRead.PAGE_SIZE;
  }
  return { ok: true, events };
}

async function incomingIsOlderThanStored(
  client: SubscriptionsClient<{ paddle_subscription_id: string }>,
  stored: Record<string, unknown>,
  eventTime: SubscriptionEventTime,
): Promise<{ ok: true; older: boolean; newer: boolean } | { ok: false; error: string }> {
  const logged = await readSubscriptionEvents(
    client,
    String(stored.paddle_subscription_id ?? ""),
    eventTime.environment,
  );
  if (!logged.ok) return logged;
  const producer = PaddleEventLog.producer(logged.events, stored, eventTime.eventId);
  if (!producer) return { ok: true, older: false, newer: false };
  if (producer.processing_status === "processed") {
    const unresolved = PaddleEventLog.newestUnresolvedAfter(
      logged.events,
      stored,
      eventTime.eventId,
      producer,
    );
    if (unresolved) {
      const afterUnresolved = PaddleEventLog.incomingIsAfter(eventTime, unresolved);
      if (afterUnresolved === true) return { ok: true, older: false, newer: true };
      return { ok: false, error: SubscriptionWriteRetry.AMBIGUOUS };
    }
  }
  const after = PaddleEventLog.incomingIsAfter(eventTime, producer);
  if (after === null) return { ok: true, older: false, newer: false };
  return { ok: true, older: !after, newer: after };
}

export async function upsertPaddleSubscription<Row extends { paddle_subscription_id: string }>(
  client: SubscriptionsClient<Row>,
  row: Row,
  eventTime?: SubscriptionEventTime,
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

    if (eventTime && (row as Record<string, unknown>).status !== "canceled") {
      const order = await incomingIsOlderThanStored(
        client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
        existingRow,
        eventTime,
      );
      if (!order.ok) return order;
      if (order.older) return { ok: true };
    }

    const incomingCanceled = (row as Record<string, unknown>).status === "canceled";
    const updated = await SubscriptionConditionalWrite.apply(
      client,
      row,
      incomingCanceled ? null : existingRow.updated_at,
    );
    if (!updated.ok) return updated;
    if (updated.wrote) return { ok: true };
    if (!incomingCanceled) {
      return SubscriptionConditionalWrite.reevaluateExisting(client, row, eventTime);
    }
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
  let orderedNewer = false;
  if (!incomingCanceled && eventTime) {
    const order = await incomingIsOlderThanStored(
      client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
      storedRow,
      eventTime,
    );
    if (!order.ok) return order;
    if (order.older) return { ok: true };
    orderedNewer = order.newer;
  }
  const timestampsPresent =
    typeof storedRow.created_at === "string" && typeof storedRow.updated_at === "string";
  if (
    !incomingCanceled &&
    !orderedNewer &&
    timestampsPresent &&
    !SubscriptionMirrorFields.untouchedSinceInsert(storedRow)
  ) {
    return { ok: true };
  }

  const reapplied = await SubscriptionConditionalWrite.apply(
    client,
    row,
    !incomingCanceled && typeof storedRow.updated_at === "string" ? storedRow.updated_at : null,
  );
  if (!reapplied.ok) return reapplied;
  if (reapplied.wrote) return { ok: true };
  return SubscriptionConditionalWrite.reevaluateExisting(client, row, eventTime);
}

class SubscriptionConditionalWrite {
  static async apply<Row extends { paddle_subscription_id: string }>(
    client: SubscriptionsClient<Row>,
    row: Row,
    observedUpdatedAt: unknown,
  ): Promise<{ ok: true; wrote: boolean } | { ok: false; error: string }> {
    let update = client
      .from("subscriptions")
      .update(row)
      .eq("paddle_subscription_id", row.paddle_subscription_id)
      .neq("status", "canceled");
    if (typeof observedUpdatedAt === "string") {
      update = update.eq("updated_at", observedUpdatedAt);
    }
    const updated = await update.select("paddle_subscription_id");
    if (updated.error) return { ok: false, error: updated.error.message };
    return { ok: true, wrote: (updated.data ?? []).length > 0 };
  }

  static async reevaluateExisting<Row extends { paddle_subscription_id: string }>(
    client: SubscriptionsClient<Row>,
    row: Row,
    eventTime: SubscriptionEventTime | undefined,
  ): Promise<SubscriptionWriteResult> {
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
    if (!incomingCanceled && eventTime) {
      const order = await incomingIsOlderThanStored(
        client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
        storedRow,
        eventTime,
      );
      if (!order.ok) return order;
      if (order.older) return { ok: true };
    }
    const retried = await SubscriptionConditionalWrite.apply(
      client,
      row,
      incomingCanceled ? null : storedRow.updated_at,
    );
    if (!retried.ok) return retried;
    if (retried.wrote) return { ok: true };
    const again = await client
      .from("subscriptions")
      .select("*")
      .eq("paddle_subscription_id", row.paddle_subscription_id)
      .maybeSingle();
    if (again.error) return { ok: false, error: again.error.message };
    if (again.data && (again.data as Record<string, unknown>).status === "canceled") return { ok: true };
    if (
      again.data &&
      SubscriptionMirrorFields.storedMatchesIncoming(
        again.data as Record<string, unknown>,
        row as Record<string, unknown>,
      )
    ) {
      return { ok: true };
    }
    return { ok: false, error: SubscriptionWriteRetry.CHANGED };
  }
}
