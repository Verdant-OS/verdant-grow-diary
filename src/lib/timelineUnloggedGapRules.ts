/**
 * Timeline unlogged-gap rules.
 *
 * When two neighbouring diary entries are far apart, Timeline shows a quiet
 * "4 days unlogged" line between them. "Unlogged" is a claim about what the
 * grower wrote down, so it is made only when every place a log can live has
 * been read far enough back to know:
 *
 *  - an unread, failed or cut-off source means no line, never a guess;
 *  - a day with any log of the grower's on it, even one this list draws
 *    elsewhere, is not an unlogged day;
 *  - days are the grower's own calendar days, so a clock change or a
 *    late-night entry does not add or lose one.
 *
 * Pure: no React, no Supabase, no clock (the caller passes `now`).
 */

/** Neighbouring entries this close together never get a line. */
export const TIMELINE_UNLOGGED_GAP_MIN_HOURS = 48;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MIN_GAP_MS = TIMELINE_UNLOGGED_GAP_MIN_HOURS * HOUR_MS;

/** One place the grower's logs are stored, as far as it has been read. */
export interface TimelineLogLane {
  /** When each loaded log happened. */
  readonly times: readonly unknown[];
  /** Older rows remain unread. `null` means the read could not say. */
  readonly hasMore: boolean | null;
  /** Oldest time this newest-first read reached. Used unless `hasMore` is false. */
  readonly oldestLoadedAt: unknown;
}

export interface TimelineUnloggedGapRow {
  readonly id: string;
  readonly entry_at: unknown;
}

export interface TimelineUnloggedGapInput {
  /** False while a filter or scope hides rows, or before the diary is read. */
  readonly enabled: boolean;
  /** The rows on screen, newest first. */
  readonly rows: readonly TimelineUnloggedGapRow[];
  /** Every log source. A `null` lane has not been read, or its read failed. */
  readonly lanes: readonly (TimelineLogLane | null)[];
  readonly timeZone: string;
  readonly now: Date;
}

export interface TimelineUnloggedGap {
  /** Whole local days between the two entries with no log on them. */
  readonly days: number;
  readonly label: string;
}

const NO_GAPS: ReadonlyMap<string, TimelineUnloggedGap> = new Map();

function parseTime(value: unknown): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Numbers local calendar days so that neighbouring days differ by exactly 1. */
function localDayNumberer(timeZone: string): ((timeMs: number) => number | null) | null {
  if (timeZone.trim() === "") return null;
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
    });
  } catch {
    return null;
  }
  return (timeMs) => {
    const parts = formatter.formatToParts(timeMs);
    const read = (type: "year" | "month" | "day") =>
      Number(parts.find((part) => part.type === type)?.value);
    const dayMs = Date.UTC(read("year"), read("month") - 1, read("day"));
    return Number.isFinite(dayMs) ? Math.round(dayMs / DAY_MS) : null;
  };
}

function laneReaches(lane: TimelineLogLane, olderMs: number): boolean {
  if (lane.hasMore === false) return true;
  const reached = parseTime(lane.oldestLoadedAt);
  return reached !== null && reached <= olderMs;
}

export function timelineUnloggedGapLabel(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"} unlogged`;
}

/** Gaps to draw, keyed by the id of the newer entry; the line goes below it. */
export function buildTimelineUnloggedGaps(
  input: TimelineUnloggedGapInput,
): ReadonlyMap<string, TimelineUnloggedGap> {
  if (!input.enabled || input.rows.length < 2 || input.lanes.length === 0) return NO_GAPS;
  const dayOf = localDayNumberer(input.timeZone);
  const nowMs = input.now.getTime();
  if (!dayOf || !Number.isFinite(nowMs)) return NO_GAPS;
  const today = dayOf(nowMs);
  if (today === null) return NO_GAPS;

  const lanes: TimelineLogLane[] = [];
  const logTimes: number[] = [];
  for (const lane of input.lanes) {
    if (!lane) return NO_GAPS;
    lanes.push(lane);
    for (const value of lane.times) {
      const time = parseTime(value);
      // A log with no readable time could belong to any day.
      if (time === null) return NO_GAPS;
      logTimes.push(time);
    }
  }

  const gaps = new Map<string, TimelineUnloggedGap>();
  for (let index = 0; index + 1 < input.rows.length; index += 1) {
    const newerMs = parseTime(input.rows[index].entry_at);
    const olderMs = parseTime(input.rows[index + 1].entry_at);
    if (newerMs === null || olderMs === null || newerMs - olderMs <= MIN_GAP_MS) continue;
    if (!lanes.every((lane) => laneReaches(lane, olderMs))) continue;

    const newerDay = dayOf(newerMs);
    const olderDay = dayOf(olderMs);
    // A day that has not come yet is not an unlogged day.
    if (newerDay === null || olderDay === null || newerDay > today) continue;
    const days = newerDay - olderDay - 1;
    if (days < 1) continue;

    // Logs between the two entries that this list does not draw as entries.
    let emptyFromMs = olderMs;
    let emptyUntilMs = newerMs;
    let loggedBetween = false;
    for (const time of logTimes) {
      if (time <= olderMs || time >= newerMs) continue;
      const day = dayOf(time);
      if (day === olderDay) emptyFromMs = Math.max(emptyFromMs, time);
      else if (day === newerDay) emptyUntilMs = Math.min(emptyUntilMs, time);
      else {
        loggedBetween = true;
        break;
      }
    }
    if (loggedBetween || emptyUntilMs - emptyFromMs <= MIN_GAP_MS) continue;

    gaps.set(input.rows[index].id, { days, label: timelineUnloggedGapLabel(days) });
  }
  return gaps;
}
