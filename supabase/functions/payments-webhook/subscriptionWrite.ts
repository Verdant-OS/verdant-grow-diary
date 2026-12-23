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
 *    the later insert. The call that inserted must not reapply.
 *    Order comes from Paddle occurred_at on lovable_paddle_events, compared
 *    at full fractional precision, with the greater event id last when the
 *    times are equal. A matching log row counts only when its occurred_at
 *    parses. A processed match is the producer when one exists; otherwise a
 *    received or failed match can be the producer. When a newer matching
 *    event is still received or failed, and the incoming event is not after
 *    that unresolved event, the write returns a retryable failure. That
 *    check runs for a processed producer and for a received or failed
 *    producer. An incoming event older than the producer is left unwritten.
 *    An incoming event newer than the producer may write. On the
 *    existing-row path, a supplied event time whose order cannot be
 *    established — no matching logged producer, or a missing or
 *    unparseable occurred_at — does not overwrite a stored non-canceled
 *    row. The write returns a retryable failure. The same unknown-order
 *    retry applies after an ignored insert, including while created_at
 *    still equals updated_at. A lifetime_* row with no matching producer
 *    keeps the previous write, because its event-log id is the
 *    transaction id. When eventTime is supplied and the stored row is
 *    already canceled, the write returns ok and leaves it canceled
 *    before any order check. When no logged producer matches the stored
 *    row, other non-skipped logged events for that subscription can still
 *    order the incoming event: a newer incoming event may write, an older
 *    incoming event leaves the stored row unchanged, and an unresolved
 *    newest other event keeps the ambiguous retry. An empty log, or a
 *    missing or unparseable occurred_at, still returns the unknown-order
 *    retry. A non-skipped logged subscription cancel is a barrier: a later
 *    non-canceled event stores canceled, including on the first insert.
 *    After that insert the log is read again, and a cancel that arrived
 *    during the insert cancels the new row.
 *    An incoming canceled row skips the freshness check and the updated_at
 *    filter, and still refuses to overwrite a stored canceled row. Period
 *    timestamps compare as instants, so a stored +00:00 value matches an
 *    incoming Z value. A stored non-canceled row that already matches the
 *    incoming row is not rewritten when the incoming event is older, a
 *    duplicate, or has no event time. When that matching event is newer,
 *    the write advances updated_at under the observed updated_at so an
 *    older update already parked on that timestamp misses. When that
 *    matching event's order cannot be established, a non-lifetime row
 *    returns a retryable failure unless the incoming event is the only
 *    logged producer of that row. A lifetime_* matching event whose
 *    order cannot be established stays unfenced. If that fence
 *    matches 0 rows, the write rereads the row and rechecks event order,
 *    or returns a retryable failure. The same fence runs on the matching
 *    returns after an ignored insert and after a missed conditional write.
 *    If the pre-read finds no row, the initial update is skipped. The
 *    insert omits updated_at so the column defaults match created_at.
 *    created_at and updated_at compare as the exact strings from the same
 *    read. When the client cannot return the inserted id, a single
 *    successful insert stays one write. The event-log read pages in
 *    paddle_event_id order when the client supports order and range. A
 *    non-canceled update requires the observed updated_at. An empty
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
    column: "paddle_subscription_id" | "updated_at" | "environment",
    value: string,
  ): SubscriptionsUpdateFilter;
  neq(column: "status", value: "canceled"): SubscriptionsUpdateFilter;
  select(columns: "paddle_subscription_id"): PromiseLike<{
    data: Array<{ paddle_subscription_id: string }> | null;
    error: DbError;
  }>;
}

export interface SubscriptionsSelectFilter<Row> {
  eq(
    column: "paddle_subscription_id" | "environment",
    value: string,
  ): SubscriptionsSelectFilter<Row>;
  maybeSingle(): PromiseLike<{ data: Row | null; error: DbError }>;
}

export type SubscriptionExistingCancelPatch = {
  status: "canceled";
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  scheduled_change_action: string;
  scheduled_change_at: string | null;
};

export interface SubscriptionsTable<Row> {
  update(row: Row | SubscriptionExistingCancelPatch): SubscriptionsUpdateFilter;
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
    if (!PaddleOccurredAt.inRange(year, month, day, hour, minute, second, zone)) return null;
    const epochSecond =
      Date.UTC(year, month - 1, day, hour, minute, second) / 1000 - offsetMinutes * 60;
    if (!Number.isFinite(epochSecond)) return null;
    return { epochSecond, fraction };
  }

  static inRange(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    second: number,
    zone: string,
  ): boolean {
    if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) return false;
    if (day < 1 || day > PaddleOccurredAt.daysInMonth(year, month)) return false;
    if (zone === "Z") return true;
    const offsetHour = Number(zone.slice(1, 3));
    const offsetMinute = Number(zone.slice(4, 6));
    return offsetHour <= 23 && offsetMinute <= 59;
  }

  static daysInMonth(year: number, month: number): number {
    if (month === 2) {
      const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      return leap ? 29 : 28;
    }
    return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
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
    const orderable = matching.filter((event) => {
      const eventAt = PaddleEventLog.occurredAt(event.payload);
      return !!eventAt && PaddleOccurredAt.parts(eventAt) !== null;
    });
    const processed = orderable.filter((event) => event.processing_status === "processed");
    const pool = processed.length > 0 ? processed : orderable.filter((event) => event.processing_status !== "processed");
    let chosen: EventLogRow | null = null;
    for (const event of pool) {
      const eventAt = PaddleEventLog.occurredAt(event.payload);
      if (!eventAt || PaddleOccurredAt.parts(eventAt) === null) continue;
      if (!chosen) {
        chosen = event;
        continue;
      }
      const chosenAt = PaddleEventLog.occurredAt(chosen.payload);
      if (!chosenAt) continue;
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

  static incomingIsOnlyLoggedProducer(events: EventLogRow[], incomingEventId: string): boolean {
    const logged = events.filter((event) => event.processing_status !== "skipped");
    return logged.length === 1 && logged[0].paddle_event_id === incomingEventId;
  }

  static orderAgainstOtherEvents(
    events: EventLogRow[],
    incoming: SubscriptionEventTime,
  ):
    | { kind: "unsettled" }
    | { kind: "ambiguous" }
    | { kind: "ordered"; older: boolean; newer: boolean } {
    const others = events.filter(
      (event) =>
        event.processing_status !== "skipped" && event.paddle_event_id !== incoming.eventId,
    );
    if (others.length === 0) return { kind: "unsettled" };
    if (!incoming.occurredAt || PaddleOccurredAt.parts(incoming.occurredAt) === null) {
      return { kind: "unsettled" };
    }
    let newest: EventLogRow | null = null;
    for (const event of others) {
      const eventAt = PaddleEventLog.occurredAt(event.payload);
      if (!eventAt || PaddleOccurredAt.parts(eventAt) === null) return { kind: "unsettled" };
      if (!newest) {
        newest = event;
        continue;
      }
      const newestAt = PaddleEventLog.occurredAt(newest.payload);
      if (!newestAt) return { kind: "unsettled" };
      const order = PaddleOccurredAt.compare(eventAt, newestAt);
      if (order === null) return { kind: "unsettled" };
      if (order > 0 || (order === 0 && event.paddle_event_id > newest.paddle_event_id)) {
        newest = event;
      }
    }
    if (!newest) return { kind: "unsettled" };
    const after = PaddleEventLog.incomingIsAfter(incoming, newest);
    if (after === true) return { kind: "ordered", older: false, newer: true };
    if (after === null) return { kind: "unsettled" };
    if (newest.processing_status !== "processed") return { kind: "ambiguous" };
    return { kind: "ordered", older: true, newer: false };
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

class SubscriptionCancelBarrier {
  static eventType(payload: unknown): string | null {
    if (!payload || typeof payload !== "object") return null;
    const record = payload as Record<string, unknown>;
    if (typeof record.event_type === "string") return record.event_type;
    if (typeof record.eventType === "string") return record.eventType;
    return null;
  }

  static isSubscriptionCancel(event: EventLogRow): boolean {
    if (event.processing_status === "skipped") return false;
    const eventType = SubscriptionCancelBarrier.eventType(event.payload);
    if (typeof eventType === "string" && eventType.startsWith("transaction.")) return false;
    if (eventType === "subscription.canceled") return true;
    const data = PaddleEventLog.data(event.payload);
    return !!data && data.status === "canceled";
  }

  static logged(events: EventLogRow[]): boolean {
    return SubscriptionCancelBarrier.chosen(events) !== null;
  }

  static chosen(events: EventLogRow[]): EventLogRow | null {
    const cancels = events.filter((event) => SubscriptionCancelBarrier.isSubscriptionCancel(event));
    let chosen: EventLogRow | null = null;
    for (const event of cancels) {
      if (!chosen) {
        chosen = event;
        continue;
      }
      const eventAt = PaddleEventLog.occurredAt(event.payload);
      const chosenAt = PaddleEventLog.occurredAt(chosen.payload);
      if (!eventAt || !chosenAt) {
        if (event.paddle_event_id > chosen.paddle_event_id) chosen = event;
        continue;
      }
      const order = PaddleOccurredAt.compare(eventAt, chosenAt);
      if (order === null) {
        if (event.paddle_event_id > chosen.paddle_event_id) chosen = event;
        continue;
      }
      if (order > 0 || (order === 0 && event.paddle_event_id > chosen.paddle_event_id)) {
        chosen = event;
      }
    }
    return chosen;
  }

  static cancelFields(payload: unknown): {
    current_period_start: string | null;
    current_period_end: string | null;
    cancel_at_period_end: true;
    scheduled_change_action: string;
    scheduled_change_at: string | null;
  } {
    const data = PaddleEventLog.data(payload);
    const periodValue = data?.current_billing_period ?? data?.currentBillingPeriod;
    const scheduledValue = data?.scheduled_change ?? data?.scheduledChange;
    const period =
      periodValue && typeof periodValue === "object"
        ? (periodValue as Record<string, unknown>)
        : null;
    const scheduled =
      scheduledValue && typeof scheduledValue === "object"
        ? (scheduledValue as Record<string, unknown>)
        : null;
    const start = period?.starts_at ?? period?.startsAt;
    const end = period?.ends_at ?? period?.endsAt;
    const action = scheduled?.action;
    const at = scheduled?.effective_at ?? scheduled?.effectiveAt;
    return {
      current_period_start: typeof start === "string" ? start : null,
      current_period_end: typeof end === "string" ? end : null,
      cancel_at_period_end: true,
      scheduled_change_action: typeof action === "string" ? action : "cancel",
      scheduled_change_at: typeof at === "string" ? at : null,
    };
  }

  static canceledRow<Row extends { paddle_subscription_id: string }>(
    row: Row,
    cancelPayload: unknown,
  ): Row {
    return {
      ...row,
      status: "canceled",
      ...SubscriptionCancelBarrier.cancelFields(cancelPayload),
    };
  }

  static existingCancelPatch(cancelPayload: unknown): SubscriptionExistingCancelPatch {
    return {
      status: "canceled",
      ...SubscriptionCancelBarrier.cancelFields(cancelPayload),
    };
  }

  static incomingCancelPatch(row: Record<string, unknown>): SubscriptionExistingCancelPatch {
    const action = row.scheduled_change_action;
    const start = row.current_period_start;
    const end = row.current_period_end;
    const at = row.scheduled_change_at;
    return {
      status: "canceled",
      current_period_start: typeof start === "string" ? start : null,
      current_period_end: typeof end === "string" ? end : null,
      cancel_at_period_end: true,
      scheduled_change_action: typeof action === "string" ? action : "cancel",
      scheduled_change_at: typeof at === "string" ? at : null,
    };
  }
}

class SubscriptionNonCanceledEnvironment {
  static missing(): SubscriptionWriteResult {
    return { ok: false, error: "subscription environment is missing" };
  }

  static leaveOther(
    stored: Record<string, unknown>,
    environment: string,
  ): SubscriptionWriteResult | null {
    if (SubscriptionExistingCancel.storedIsOtherEnvironment(stored, environment)) {
      return { ok: true };
    }
    return null;
  }
}

class SubscriptionExistingCancel {
  static environmentOf(
    row: { paddle_subscription_id: string },
    eventTime: SubscriptionEventTime | undefined,
  ): string | null {
    if (eventTime) return eventTime.environment;
    const environment = (row as Record<string, unknown>).environment;
    return typeof environment === "string" ? environment : null;
  }

  static storedIsOtherEnvironment(stored: Record<string, unknown>, environment: string | null): boolean {
    return environment !== null && stored.environment !== environment;
  }

  static async apply<Row extends { paddle_subscription_id: string }>(
    client: SubscriptionsClient<Row>,
    paddleSubscriptionId: string,
    environment: string,
    patch: SubscriptionExistingCancelPatch,
  ): Promise<{ ok: true; wrote: boolean } | { ok: false; error: string }> {
    const updated = await client
      .from("subscriptions")
      .update(patch)
      .eq("paddle_subscription_id", paddleSubscriptionId)
      .eq("environment", environment)
      .neq("status", "canceled")
      .select("paddle_subscription_id");
    if (updated.error) return { ok: false, error: updated.error.message };
    return { ok: true, wrote: (updated.data ?? []).length > 0 };
  }

  static async settle<Row extends { paddle_subscription_id: string }>(
    client: SubscriptionsClient<Row>,
    row: Row,
    stored: Record<string, unknown>,
    eventTime: SubscriptionEventTime | undefined,
    patch: SubscriptionExistingCancelPatch,
  ): Promise<SubscriptionWriteResult> {
    const environment = SubscriptionExistingCancel.environmentOf(row, eventTime);
    if (stored.status === "canceled") return { ok: true };
    if (!environment) {
      return { ok: false, error: "subscription cancel environment is missing" };
    }
    const first = await SubscriptionExistingCancel.apply(
      client,
      row.paddle_subscription_id,
      environment,
      patch,
    );
    if (!first.ok) return first;
    if (first.wrote) return { ok: true };
    return SubscriptionConditionalWrite.reevaluateExisting(client, row, eventTime);
  }

  static async reevaluate<Row extends { paddle_subscription_id: string }>(
    client: SubscriptionsClient<Row>,
    row: Row,
    eventTime: SubscriptionEventTime | undefined,
    patch: SubscriptionExistingCancelPatch,
  ): Promise<SubscriptionWriteResult> {
    const environment = SubscriptionExistingCancel.environmentOf(row, eventTime);
    const stored = await client
      .from("subscriptions")
      .select("*")
      .eq("paddle_subscription_id", row.paddle_subscription_id)
      .maybeSingle();
    if (stored.error) return { ok: false, error: stored.error.message };
    if (!stored.data) return { ok: false, error: "subscription row missing after cancel" };
    const storedRow = stored.data as Record<string, unknown>;
    if (storedRow.status === "canceled") return { ok: true };
    if (!environment) {
      return { ok: false, error: "subscription cancel environment is missing" };
    }
    const retried = await SubscriptionExistingCancel.apply(
      client,
      row.paddle_subscription_id,
      environment,
      patch,
    );
    if (!retried.ok) return retried;
    if (retried.wrote) return { ok: true };
    const again = await client
      .from("subscriptions")
      .select("*")
      .eq("paddle_subscription_id", row.paddle_subscription_id)
      .maybeSingle();
    if (again.error) return { ok: false, error: again.error.message };
    if (!again.data) return { ok: false, error: "subscription row missing after cancel" };
    const againRow = again.data as Record<string, unknown>;
    if (againRow.status === "canceled") return { ok: true };
    if (SubscriptionExistingCancel.storedIsOtherEnvironment(againRow, environment)) {
      return { ok: true };
    }
    return { ok: false, error: SubscriptionWriteRetry.CHANGED };
  }
}

export async function settleUnmatchedSubscriptionCancel<Row extends object>(
  client: SubscriptionsClient<Row>,
  paddleSubscriptionId: string,
  patch: Row,
  environment: string,
): Promise<SubscriptionWriteResult> {
  const stored = await client
    .from("subscriptions")
    .select("*")
    .eq("paddle_subscription_id", paddleSubscriptionId)
    .eq("environment", environment)
    .maybeSingle();
  if (stored.error) return { ok: false, error: stored.error.message };
  if (!stored.data) return { ok: true };
  if ((stored.data as Record<string, unknown>).status === "canceled") return { ok: true };
  const updated = await client
    .from("subscriptions")
    .update(patch)
    .eq("paddle_subscription_id", paddleSubscriptionId)
    .eq("environment", environment)
    .neq("status", "canceled")
    .select("paddle_subscription_id");
  if (updated.error) return { ok: false, error: updated.error.message };
  return { ok: true };
}

async function loggedSubscriptionCancel(
  client: SubscriptionsClient<{ paddle_subscription_id: string }>,
  paddleSubscriptionId: string,
  environment: string,
): Promise<
  | { ok: true; canceled: false }
  | { ok: true; canceled: true; payload: unknown }
  | { ok: false; error: string }
> {
  const logged = await readSubscriptionEvents(client, paddleSubscriptionId, environment);
  if (!logged.ok) return logged;
  const cancel = SubscriptionCancelBarrier.chosen(logged.events);
  if (!cancel) return { ok: true, canceled: false };
  return { ok: true, canceled: true, payload: cancel.payload };
}

async function cancelStoredSubscription<Row extends { paddle_subscription_id: string }>(
  client: SubscriptionsClient<Row>,
  row: Row,
  environment: string,
  cancelPayload: unknown,
): Promise<SubscriptionWriteResult> {
  const updated = await SubscriptionExistingCancel.apply(
    client,
    row.paddle_subscription_id,
    environment,
    SubscriptionCancelBarrier.existingCancelPatch(cancelPayload),
  );
  if (!updated.ok) return updated;
  return { ok: true };
}

async function cancelIfLogged<Row extends { paddle_subscription_id: string }>(
  client: SubscriptionsClient<Row>,
  row: Row,
  eventTime: SubscriptionEventTime | undefined,
): Promise<SubscriptionWriteResult | null> {
  if (!eventTime || (row as Record<string, unknown>).status === "canceled") return null;
  const barrier = await loggedSubscriptionCancel(
    client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
    row.paddle_subscription_id,
    eventTime.environment,
  );
  if (!barrier.ok) return barrier;
  if (!barrier.canceled) return null;
  return cancelStoredSubscription(client, row, eventTime.environment, barrier.payload);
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
  static readonly UNKNOWN = "subscription event order is unknown";
}

class SubscriptionEventOrder {
  static unsettled(order: { older: boolean; newer: boolean }): boolean {
    return !order.older && !order.newer;
  }

  static lifetimeRow(paddleSubscriptionId: string): boolean {
    return paddleSubscriptionId.startsWith("lifetime_");
  }

  static existingRowMustRetry(
    paddleSubscriptionId: string,
    order: { older: boolean; newer: boolean },
  ): boolean {
    return (
      SubscriptionEventOrder.unsettled(order) &&
      !SubscriptionEventOrder.lifetimeRow(paddleSubscriptionId)
    );
  }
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
  if (!producer) {
    if (SubscriptionEventOrder.lifetimeRow(String(stored.paddle_subscription_id ?? ""))) {
      return { ok: true, older: false, newer: false };
    }
    const fallback = PaddleEventLog.orderAgainstOtherEvents(logged.events, eventTime);
    if (fallback.kind === "ambiguous") {
      return { ok: false, error: SubscriptionWriteRetry.AMBIGUOUS };
    }
    if (fallback.kind === "ordered") {
      return { ok: true, older: fallback.older, newer: fallback.newer };
    }
    return { ok: true, older: false, newer: false };
  }
  if (producer.processing_status !== "processed") {
    const afterProducer = PaddleEventLog.incomingIsAfter(eventTime, producer);
    if (afterProducer === true) return { ok: true, older: false, newer: true };
    if (afterProducer === null) return { ok: true, older: false, newer: false };
    return { ok: false, error: SubscriptionWriteRetry.AMBIGUOUS };
  }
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
  const after = PaddleEventLog.incomingIsAfter(eventTime, producer);
  if (after === null) return { ok: true, older: false, newer: false };
  return { ok: true, older: !after, newer: after };
}

class SubscriptionMatchingFence {
  static async acknowledge<Row extends { paddle_subscription_id: string }>(
    client: SubscriptionsClient<Row>,
    row: Row,
    stored: Record<string, unknown>,
    eventTime: SubscriptionEventTime | undefined,
  ): Promise<SubscriptionWriteResult> {
    if (!eventTime || (row as Record<string, unknown>).status === "canceled") return { ok: true };
    const left = SubscriptionNonCanceledEnvironment.leaveOther(stored, eventTime.environment);
    if (left) return left;
    const order = await incomingIsOlderThanStored(
      client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
      stored,
      eventTime,
    );
    if (!order.ok) return order;
    if (order.older) return { ok: true };
    if (!order.newer) {
      if (SubscriptionEventOrder.lifetimeRow(row.paddle_subscription_id)) return { ok: true };
      const logged = await readSubscriptionEvents(
        client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
        row.paddle_subscription_id,
        eventTime.environment,
      );
      if (!logged.ok) return logged;
      if (PaddleEventLog.incomingIsOnlyLoggedProducer(logged.events, eventTime.eventId)) {
        return { ok: true };
      }
      return { ok: false, error: SubscriptionWriteRetry.UNKNOWN };
    }
    const observed = stored.updated_at;
    const before = typeof observed === "string" ? observed : null;
    const fenced = await SubscriptionConditionalWrite.apply(
      client,
      row,
      observed,
      eventTime.environment,
    );
    if (!fenced.ok) return fenced;
    if (fenced.wrote) {
      const after = await client
        .from("subscriptions")
        .select("*")
        .eq("paddle_subscription_id", row.paddle_subscription_id)
        .maybeSingle();
      if (after.error) return { ok: false, error: after.error.message };
      const afterRow = after.data as Record<string, unknown> | null;
      if (afterRow && before !== null && afterRow.updated_at === before) {
        return { ok: false, error: SubscriptionWriteRetry.CHANGED };
      }
      return { ok: true };
    }
    return SubscriptionMatchingFence.reevaluate(client, row, eventTime);
  }

  static async reevaluate<Row extends { paddle_subscription_id: string }>(
    client: SubscriptionsClient<Row>,
    row: Row,
    eventTime: SubscriptionEventTime,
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
    const left = SubscriptionNonCanceledEnvironment.leaveOther(storedRow, eventTime.environment);
    if (left) return left;
    const order = await incomingIsOlderThanStored(
      client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
      storedRow,
      eventTime,
    );
    if (!order.ok) return order;
    if (order.older) return { ok: true };
    if (
      SubscriptionEventOrder.unsettled(order) &&
      SubscriptionMirrorFields.storedMatchesIncoming(storedRow, row as Record<string, unknown>)
    ) {
      if (SubscriptionEventOrder.lifetimeRow(row.paddle_subscription_id)) return { ok: true };
      const logged = await readSubscriptionEvents(
        client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
        row.paddle_subscription_id,
        eventTime.environment,
      );
      if (!logged.ok) return logged;
      if (PaddleEventLog.incomingIsOnlyLoggedProducer(logged.events, eventTime.eventId)) {
        return { ok: true };
      }
      return { ok: false, error: SubscriptionWriteRetry.UNKNOWN };
    }
    if (
      order.newer &&
      SubscriptionMirrorFields.storedMatchesIncoming(storedRow, row as Record<string, unknown>)
    ) {
      const retried = await SubscriptionConditionalWrite.apply(
        client,
        row,
        storedRow.updated_at,
        eventTime.environment,
      );
      if (!retried.ok) return retried;
      if (retried.wrote) return { ok: true };
    }
    return { ok: false, error: SubscriptionWriteRetry.CHANGED };
  }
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
    if (eventTime && existingRow.status === "canceled") return { ok: true };
    const existingCancel = await cancelIfLogged(client, row, eventTime);
    if (existingCancel) return existingCancel;
    if ((row as Record<string, unknown>).status === "canceled") {
      return SubscriptionExistingCancel.settle(
        client,
        row,
        existingRow,
        eventTime,
        SubscriptionCancelBarrier.incomingCancelPatch(row as Record<string, unknown>),
      );
    }
    const existingEnvironment = SubscriptionExistingCancel.environmentOf(row, eventTime);
    if (!existingEnvironment) return SubscriptionNonCanceledEnvironment.missing();
    if (
      existingRow.status !== "canceled" &&
      SubscriptionMirrorFields.storedMatchesIncoming(existingRow, row as Record<string, unknown>)
    ) {
      return SubscriptionMatchingFence.acknowledge(client, row, existingRow, eventTime);
    }

    if (eventTime && (row as Record<string, unknown>).status !== "canceled") {
      const order = await incomingIsOlderThanStored(
        client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
        existingRow,
        eventTime,
      );
      if (!order.ok) return order;
      if (order.older) return { ok: true };
      if (SubscriptionEventOrder.existingRowMustRetry(row.paddle_subscription_id, order)) {
        return { ok: false, error: SubscriptionWriteRetry.UNKNOWN };
      }
    }

    const existingLeft = SubscriptionNonCanceledEnvironment.leaveOther(
      existingRow,
      existingEnvironment,
    );
    if (existingLeft) return existingLeft;
    const updated = await SubscriptionConditionalWrite.apply(
      client,
      row,
      existingRow.updated_at,
      existingEnvironment,
    );
    if (!updated.ok) return updated;
    if (updated.wrote) return { ok: true };
    return SubscriptionConditionalWrite.reevaluateExisting(client, row, eventTime);
  }

  // Omit updated_at so a fresh insert keeps the column default equal to
  // created_at. defaultToNull false makes PostgREST use that default.
  let insertSource = row;
  if (eventTime && (row as Record<string, unknown>).status !== "canceled") {
    const barrier = await loggedSubscriptionCancel(
      client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
      row.paddle_subscription_id,
      eventTime.environment,
    );
    if (!barrier.ok) return barrier;
    if (barrier.canceled) {
      insertSource = SubscriptionCancelBarrier.canceledRow(row, barrier.payload);
    }
  }
  const insertRow = SubscriptionMirrorFields.insertRow(insertSource as Record<string, unknown>) as Row;
  const upserted = client.from("subscriptions").upsert(insertRow, {
    onConflict: "paddle_subscription_id",
    ignoreDuplicates: true,
    defaultToNull: false,
  });

  if (typeof upserted.select === "function") {
    const inserted = await upserted.select("paddle_subscription_id");
    if (inserted.error) return { ok: false, error: inserted.error.message };
    if (SubscriptionUpsertAttempt.insertedId(inserted.data)) {
      const settled = await cancelIfLogged(client, insertSource, eventTime);
      return settled ?? { ok: true };
    }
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
  const storedCancel = await cancelIfLogged(client, row, eventTime);
  if (storedCancel) return storedCancel;
  if ((row as Record<string, unknown>).status === "canceled") {
    return SubscriptionExistingCancel.settle(
      client,
      row,
      storedRow,
      eventTime,
      SubscriptionCancelBarrier.incomingCancelPatch(row as Record<string, unknown>),
    );
  }
  const storedEnvironment = SubscriptionExistingCancel.environmentOf(row, eventTime);
  if (!storedEnvironment) return SubscriptionNonCanceledEnvironment.missing();
  if (SubscriptionMirrorFields.storedMatchesIncoming(storedRow, row as Record<string, unknown>)) {
    return SubscriptionMatchingFence.acknowledge(client, row, storedRow, eventTime);
  }
  let orderedNewer = false;
  if (eventTime) {
    const order = await incomingIsOlderThanStored(
      client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
      storedRow,
      eventTime,
    );
    if (!order.ok) return order;
    if (order.older) return { ok: true };
    if (SubscriptionEventOrder.existingRowMustRetry(row.paddle_subscription_id, order)) {
      return { ok: false, error: SubscriptionWriteRetry.UNKNOWN };
    }
    orderedNewer = order.newer;
  }
  const timestampsPresent =
    typeof storedRow.created_at === "string" && typeof storedRow.updated_at === "string";
  if (
    !orderedNewer &&
    timestampsPresent &&
    !SubscriptionMirrorFields.untouchedSinceInsert(storedRow)
  ) {
    return { ok: true };
  }

  const storedLeft = SubscriptionNonCanceledEnvironment.leaveOther(storedRow, storedEnvironment);
  if (storedLeft) return storedLeft;
  const reapplied = await SubscriptionConditionalWrite.apply(
    client,
    row,
    typeof storedRow.updated_at === "string" ? storedRow.updated_at : null,
    storedEnvironment,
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
    environment: string,
  ): Promise<{ ok: true; wrote: boolean } | { ok: false; error: string }> {
    let update = client
      .from("subscriptions")
      .update(row)
      .eq("paddle_subscription_id", row.paddle_subscription_id)
      .eq("environment", environment)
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
    if ((row as Record<string, unknown>).status === "canceled") {
      return SubscriptionExistingCancel.reevaluate(
        client,
        row,
        eventTime,
        SubscriptionCancelBarrier.incomingCancelPatch(row as Record<string, unknown>),
      );
    }
    const environment = SubscriptionExistingCancel.environmentOf(row, eventTime);
    if (!environment) return SubscriptionNonCanceledEnvironment.missing();
    if (SubscriptionMirrorFields.storedMatchesIncoming(storedRow, row as Record<string, unknown>)) {
      return SubscriptionMatchingFence.acknowledge(client, row, storedRow, eventTime);
    }
    if (eventTime) {
      const order = await incomingIsOlderThanStored(
        client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
        storedRow,
        eventTime,
      );
      if (!order.ok) return order;
      if (order.older) return { ok: true };
      if (SubscriptionEventOrder.existingRowMustRetry(row.paddle_subscription_id, order)) {
        return { ok: false, error: SubscriptionWriteRetry.UNKNOWN };
      }
    }
    const left = SubscriptionNonCanceledEnvironment.leaveOther(storedRow, environment);
    if (left) return left;
    const retried = await SubscriptionConditionalWrite.apply(
      client,
      row,
      storedRow.updated_at,
      environment,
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
    if (again.data) {
      const againLeft = SubscriptionNonCanceledEnvironment.leaveOther(
        again.data as Record<string, unknown>,
        environment,
      );
      if (againLeft) return againLeft;
    }
    if (
      again.data &&
      SubscriptionMirrorFields.storedMatchesIncoming(
        again.data as Record<string, unknown>,
        row as Record<string, unknown>,
      )
    ) {
      return SubscriptionMatchingFence.acknowledge(
        client,
        row,
        again.data as Record<string, unknown>,
        eventTime,
      );
    }
    if (again.data && eventTime && (row as Record<string, unknown>).status !== "canceled") {
      const settled = await incomingIsOlderThanStored(
        client as unknown as SubscriptionsClient<{ paddle_subscription_id: string }>,
        again.data as Record<string, unknown>,
        eventTime,
      );
      if (!settled.ok) return settled;
      if (settled.older) return { ok: true };
      if (SubscriptionEventOrder.existingRowMustRetry(row.paddle_subscription_id, settled)) {
        return { ok: false, error: SubscriptionWriteRetry.UNKNOWN };
      }
    }
    return { ok: false, error: SubscriptionWriteRetry.CHANGED };
  }
}
