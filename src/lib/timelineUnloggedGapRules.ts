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
import { TimelineDiaryDetailsReadback } from "@/lib/timelineDiaryDetailsReadback";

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

/** One log, and the plant or tent it was written for. */
export interface TimelineGapLog {
  readonly at: unknown;
  readonly plantId?: string | null;
  readonly tentId?: string | null;
  /** The row's saved details. A tent move keeps the tent the plant left here. */
  readonly details?: unknown;
}

/** A `TimelineLogLane` whose logs still carry where they belong. */
export interface TimelineGapLogSource {
  readonly logs: readonly TimelineGapLog[];
  readonly hasMore: boolean | null;
  readonly oldestLoadedAt: unknown;
}

/** The one plant the list is limited to. `tentId` is null when it is not known. */
export interface TimelineGapPlantScope {
  readonly plantId: string;
  readonly tentId: string | null;
}

export interface TimelineUnloggedGapRow {
  readonly id: string;
  readonly entry_at: unknown;
}

export interface TimelineUnloggedGapInput {
  /** False while a filter hides some of the logs asked about, or before the diary is read. */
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

function cleanId(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** The tent a move row says the plant left, or "" when the row names none. */
function previousTentId(details: unknown): string {
  return cleanId(TimelineDiaryDetailsReadback.record(details)?.previous_tent_id);
}

/**
 * Lanes for the whole grow (`plant` null), or for one plant.
 *
 * For one plant, its own logs count, and so does a log written for a whole
 * tent it lives in, was logged in or was moved out of, which its own list does
 * not draw. Another plant's log does not. When a log's place is not known, the
 * log counts. When the plant's tent, now or at any of its own logs, is not
 * known, every whole-tent log counts: a missing line is better than a wrong one.
 */
export function timelineGapLanes(
  sources: readonly (TimelineGapLogSource | null)[],
  plant: TimelineGapPlantScope | null,
): (TimelineLogLane | null)[] {
  const plantTents = new Set<string>();
  let everyPlantTentKnown = true;
  if (plant) {
    const addTent = (tentId: string) => {
      if (tentId) plantTents.add(tentId);
      else everyPlantTentKnown = false;
    };
    addTent(cleanId(plant.tentId));
    for (const source of sources) {
      for (const log of source?.logs ?? []) {
        if (cleanId(log.plantId) !== plant.plantId) continue;
        addTent(cleanId(log.tentId));
        const leftTentId = previousTentId(log.details);
        if (leftTentId) plantTents.add(leftTentId);
      }
    }
  }
  const counts = (log: TimelineGapLog): boolean => {
    if (!plant) return true;
    const plantId = cleanId(log.plantId);
    if (plantId) return plantId === plant.plantId;
    const tentId = cleanId(log.tentId);
    return !tentId || !everyPlantTentKnown || plantTents.has(tentId);
  };
  return sources.map(
    (source) =>
      source && {
        times: source.logs.filter(counts).map((log) => log.at),
        hasMore: source.hasMore,
        oldestLoadedAt: source.oldestLoadedAt,
      },
  );
}

/**
 * What "Add note" hands to the existing Quick Log opener: a plain note, for
 * the plant the list is limited to if there is one. No text and no date. The
 * grower writes the note, sets the form's own Reading time, and saves.
 */
export function timelineUnloggedGapNoteDetail(plantId: string | null) {
  return {
    eventType: "observation" as const,
    source: "timeline-unlogged-gap" as const,
    ...(plantId ? { plantId } : {}),
  };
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
