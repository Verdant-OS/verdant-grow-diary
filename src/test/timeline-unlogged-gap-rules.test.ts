/**
 * Timeline unlogged-gap rules. All rows here are synthetic.
 *
 * A gap line says "you logged nothing on these days", so most of these cases
 * are about when it must stay silent.
 */
import { describe, expect, it } from "vitest";
import {
  buildTimelineUnloggedGaps,
  timelineGapLanes,
  timelineUnloggedGapLabel,
  timelineUnloggedGapNoteDetail,
  type TimelineGapLog,
  type TimelineLogLane,
  type TimelineUnloggedGapInput,
} from "@/lib/timelineUnloggedGapRules";

const ZONE = "America/Chicago";
const NOW = new Date("2026-10-20T18:00:00.000Z");

function complete(times: readonly unknown[] = []): TimelineLogLane {
  return { times, hasMore: false, oldestLoadedAt: null };
}

function rows(...times: unknown[]) {
  return times.map((entry_at, index) => ({ id: `row-${index}`, entry_at }));
}

/** Two entries 5 days apart: Oct 15 and Oct 10, 9 AM in Chicago. */
const NEWER = "2026-10-15T14:00:00.000Z";
const OLDER = "2026-10-10T14:00:00.000Z";

function gaps(overrides: Partial<TimelineUnloggedGapInput> = {}) {
  const shown = overrides.rows ?? rows(NEWER, OLDER);
  return buildTimelineUnloggedGaps({
    enabled: true,
    rows: shown,
    lanes: [complete(shown.map((row) => row.entry_at)), complete(), complete()],
    timeZone: ZONE,
    now: NOW,
    ...overrides,
  });
}

function labels(result: ReturnType<typeof gaps>) {
  return [...result].map(([id, gap]) => [id, gap.label]);
}

describe("buildTimelineUnloggedGaps: when the line shows", () => {
  it("counts the whole days between two entries, keyed by the newer one", () => {
    expect([...gaps()]).toEqual([["row-0", { days: 4, label: "4 days unlogged" }]]);
    expect(labels(gaps())).toEqual(labels(gaps()));
  });

  it("marks each long gap and leaves short ones alone", () => {
    const shown = rows(
      NEWER,
      OLDER,
      "2026-10-09T14:00:00.000Z",
      "2026-10-08T14:00:00.000Z",
      "2026-10-05T14:00:00.000Z",
    );
    expect(labels(gaps({ rows: shown }))).toEqual([
      ["row-0", "4 days unlogged"],
      ["row-3", "2 days unlogged"],
    ]);
  });

  it("says 1 day, not 1 days", () => {
    // Thursday 9 AM back to Tuesday 8 AM: 49 hours, Wednesday skipped.
    const shown = rows("2026-10-15T14:00:00.000Z", "2026-10-13T13:00:00.000Z");
    expect(labels(gaps({ rows: shown }))).toEqual([["row-0", "1 day unlogged"]]);
    expect(timelineUnloggedGapLabel(1)).toBe("1 day unlogged");
    expect(timelineUnloggedGapLabel(2)).toBe("2 days unlogged");
  });

  it("needs more than 48 hours", () => {
    const newer = "2026-10-15T14:00:00.000Z";
    expect(gaps({ rows: rows(newer, "2026-10-13T14:00:00.000Z") }).size).toBe(0);
    expect(gaps({ rows: rows(newer, "2026-10-13T13:59:59.000Z") }).size).toBe(1);
  });
});

describe("buildTimelineUnloggedGaps: the grower's own days", () => {
  // 11 PM Oct 10 and 1 AM Oct 14 in Chicago; Oct 11 and Oct 14 in UTC.
  const lateShown = rows("2026-10-14T06:00:00.000Z", "2026-10-11T04:00:00.000Z");

  it("counts local days, not UTC days", () => {
    expect(labels(gaps({ rows: lateShown }))).toEqual([["row-0", "3 days unlogged"]]);
    expect(labels(gaps({ rows: lateShown, timeZone: "UTC" }))).toEqual([
      ["row-0", "2 days unlogged"],
    ]);
  });

  it("does not gain or lose a day when the clocks change", () => {
    const now = new Date("2027-04-01T12:00:00.000Z");
    // Clocks go back Nov 1, 2026; 9 AM CDT Oct 30 to 9 AM CST Nov 3.
    expect(
      labels(gaps({ rows: rows("2026-11-03T15:00:00.000Z", "2026-10-30T14:00:00.000Z"), now })),
    ).toEqual([["row-0", "3 days unlogged"]]);
    // Clocks go forward Mar 14, 2027; 11 PM CST Mar 12 to 11:30 PM CDT Mar 16.
    expect(
      labels(gaps({ rows: rows("2027-03-17T04:30:00.000Z", "2027-03-13T05:00:00.000Z"), now })),
    ).toEqual([["row-0", "3 days unlogged"]]);
  });

  it("never says 0 days when the long day of a clock change passes 48 hours", () => {
    // 12:10 AM Oct 31 to 11:50 PM Nov 1 in Chicago: over 48 hours, no day skipped.
    const shown = rows("2026-11-02T05:50:00.000Z", "2026-10-31T05:10:00.000Z");
    expect(gaps({ rows: shown, now: new Date("2026-11-05T12:00:00.000Z") }).size).toBe(0);
  });

  it("counts across a year end", () => {
    const now = new Date("2027-02-01T12:00:00.000Z");
    expect(
      labels(gaps({ rows: rows("2027-01-02T15:00:00.000Z", "2026-12-30T15:00:00.000Z"), now })),
    ).toEqual([["row-0", "2 days unlogged"]]);
  });

  it("stays silent without a usable time zone or clock", () => {
    expect(gaps({ timeZone: "Not/AZone" }).size).toBe(0);
    expect(gaps({ timeZone: "" }).size).toBe(0);
    expect(gaps({ now: new Date(Number.NaN) }).size).toBe(0);
  });

  it("does not call days that have not come yet unlogged", () => {
    expect(gaps({ now: new Date("2026-10-12T18:00:00.000Z") }).size).toBe(0);
    // An entry saved today still counts, even if the server clock is ahead.
    expect(gaps({ now: new Date("2026-10-15T13:59:00.000Z") }).size).toBe(1);
  });
});

describe("buildTimelineUnloggedGaps: logs this list draws elsewhere", () => {
  const withOther = (...times: unknown[]) => {
    const shown = rows(NEWER, OLDER);
    return gaps({ rows: shown, lanes: [complete([NEWER, OLDER]), complete(times), complete()] });
  };

  it("stays silent when any day between has a watering, feeding or reading on it", () => {
    expect(withOther("2026-10-12T14:00:00.000Z").size).toBe(0);
    const typedReading = gaps({
      lanes: [complete([NEWER, OLDER]), complete(), complete(["2026-10-12T14:00:00.000Z"])],
    });
    expect(typedReading.size).toBe(0);
  });

  it("still counts when the other log is on one of the two entries' own days", () => {
    expect(labels(withOther("2026-10-10T23:00:00.000Z", "2026-10-15T12:00:00.000Z"))).toEqual([
      ["row-0", "4 days unlogged"],
    ]);
  });

  it("ignores logs outside the two entries", () => {
    expect(withOther("2026-10-09T14:00:00.000Z", "2026-10-16T14:00:00.000Z").size).toBe(1);
  });

  it("measures the 48 hours from the nearest log, not only from the entries drawn", () => {
    // Entries 50 hours apart, but watered 3 hours after the older one, or 3
    // hours before the newer one.
    const shown = rows("2026-10-15T14:00:00.000Z", "2026-10-13T12:00:00.000Z");
    expect(gaps({ rows: shown }).size).toBe(1);
    for (const watered of ["2026-10-13T15:00:00.000Z", "2026-10-15T11:00:00.000Z"]) {
      const lanes = [complete(), complete([watered]), complete()];
      expect(gaps({ rows: shown, lanes }).size).toBe(0);
    }
  });
});

describe("buildTimelineUnloggedGaps: never a guess", () => {
  it("stays silent when switched off", () => {
    expect(gaps({ enabled: false }).size).toBe(0);
  });

  it("stays silent when a source was not read or failed", () => {
    expect(gaps({ lanes: [complete([NEWER, OLDER]), complete(), null] }).size).toBe(0);
    expect(gaps({ lanes: [] }).size).toBe(0);
  });

  it("stays silent when a source has older rows it has not reached yet", () => {
    const partial = (oldestLoadedAt: unknown, hasMore: boolean | null = true) =>
      gaps({ lanes: [complete(), { times: [NEWER], hasMore, oldestLoadedAt }, complete()] }).size;
    expect(partial(NEWER)).toBe(0);
    expect(partial(null)).toBe(0);
    expect(partial("not a time")).toBe(0);
    expect(partial(NEWER, null)).toBe(0);
    // Reaching the older entry is enough; the rest can stay unread.
    expect(partial(OLDER)).toBe(1);
    expect(partial(OLDER, null)).toBe(1);
  });

  it("shows only the gaps the read has reached", () => {
    const shown = rows(NEWER, OLDER, "2026-10-05T14:00:00.000Z");
    const lane = { times: [NEWER, OLDER], hasMore: true, oldestLoadedAt: OLDER };
    expect(labels(gaps({ rows: shown, lanes: [complete(), lane, complete()] }))).toEqual([
      ["row-0", "4 days unlogged"],
    ]);
  });

  it("stays silent when a log has no readable time, since it could be on any day", () => {
    for (const bad of [null, undefined, "", "not a time", 1760536800000]) {
      expect(gaps({ lanes: [complete([bad]), complete(), complete()] }).size).toBe(0);
    }
  });

  it("skips a pair with a missing time or in the wrong order", () => {
    expect(gaps({ rows: rows(NEWER, null), lanes: [complete()] }).size).toBe(0);
    expect(gaps({ rows: rows(undefined, OLDER), lanes: [complete()] }).size).toBe(0);
    expect(gaps({ rows: rows(OLDER, NEWER) }).size).toBe(0);
  });

  it("has nothing to say about none or one entry", () => {
    expect(gaps({ rows: [] }).size).toBe(0);
    expect(gaps({ rows: rows(NEWER) }).size).toBe(0);
  });
});

describe("timelineGapLanes: whose logs count", () => {
  const PLANT = "plant-1";
  const TENT = "tent-1";
  const own = (at: unknown, tentId: string | null = TENT): TimelineGapLog => ({
    at,
    plantId: PLANT,
    tentId,
  });
  const source = (...logs: TimelineGapLog[]) => ({ logs, hasMore: false, oldestLoadedAt: null });
  const DAY_BETWEEN = "2026-10-12T14:00:00.000Z";

  /** The plant's list shows its entries on Oct 15 and Oct 10; `log` is on Oct 12. */
  const lineFor = (
    log: TimelineGapLog,
    plant: { plantId: string; tentId: string | null } | null = { plantId: PLANT, tentId: TENT },
    entries = [own(NEWER), own(OLDER)],
  ) => gaps({ lanes: timelineGapLanes([source(...entries), source(log)], plant) }).size;

  it("counts every log when the list is the whole grow", () => {
    expect(lineFor({ at: DAY_BETWEEN, plantId: "plant-2", tentId: "tent-2" }, null)).toBe(0);
  });

  it("counts the plant's own logs, and not another plant's", () => {
    expect(lineFor(own(DAY_BETWEEN))).toBe(0);
    expect(lineFor({ at: DAY_BETWEEN, plantId: "plant-2", tentId: TENT })).toBe(1);
  });

  it("counts a log for the plant's whole tent, and not another tent's", () => {
    for (const plantId of [null, undefined, "", " "]) {
      expect(lineFor({ at: DAY_BETWEEN, plantId, tentId: TENT })).toBe(0);
      expect(lineFor({ at: DAY_BETWEEN, plantId, tentId: "tent-2" })).toBe(1);
    }
  });

  it("counts a log for a tent the plant used to be in", () => {
    const moved = [own(NEWER), own(OLDER, "tent-old")];
    const log = { at: DAY_BETWEEN, plantId: null, tentId: "tent-old" };
    expect(lineFor(log, { plantId: PLANT, tentId: TENT }, moved)).toBe(0);
  });

  it("counts a log whose place, or the plant's tent, is not known", () => {
    expect(lineFor({ at: DAY_BETWEEN, plantId: null, tentId: null })).toBe(0);
    expect(lineFor({ at: DAY_BETWEEN })).toBe(0);
    const elsewhere = { at: DAY_BETWEEN, plantId: null, tentId: "tent-2" };
    expect(lineFor(elsewhere, { plantId: PLANT, tentId: null })).toBe(0);
  });

  it("still says nothing for one plant when a source is unread or cut off", () => {
    const plant = { plantId: PLANT, tentId: TENT };
    const entries = source(own(NEWER), own(OLDER));
    const line = (other: Parameters<typeof timelineGapLanes>[0][number]) =>
      gaps({ lanes: timelineGapLanes([entries, other], plant) }).size;
    expect(line(source())).toBe(1);
    expect(line(null)).toBe(0);
    expect(line({ logs: [], hasMore: true, oldestLoadedAt: NEWER })).toBe(0);
    expect(line({ logs: [], hasMore: null, oldestLoadedAt: null })).toBe(0);
    // How far the read reached is about the read, not about this plant's rows.
    expect(line({ logs: [], hasMore: true, oldestLoadedAt: OLDER })).toBe(1);
  });

  it("stays silent when a log that counts has no readable time", () => {
    expect(lineFor(own("not a time"))).toBe(0);
    expect(lineFor({ at: "not a time", plantId: "plant-2", tentId: TENT })).toBe(1);
  });
});

describe("timelineUnloggedGapNoteDetail", () => {
  it("asks for a plain note and brings no text and no date", () => {
    expect(timelineUnloggedGapNoteDetail(null)).toEqual({
      eventType: "observation",
      source: "timeline-unlogged-gap",
    });
    expect(timelineUnloggedGapNoteDetail("plant-1")).toEqual({
      eventType: "observation",
      source: "timeline-unlogged-gap",
      plantId: "plant-1",
    });
  });
});
