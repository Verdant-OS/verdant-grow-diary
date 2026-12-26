/**
 * Timeline unlogged gap, one plant that changed tents. Synthetic rows, UTC.
 *
 * Tent B is the plant's tent now; it lived in tent A until Oct 14. Tent A was
 * watered on Oct 12, so Oct 11 to 13 is not an unlogged stretch for it.
 */
import { describe, expect, it } from "vitest";
import { buildPlantTentMovementDetails } from "@/lib/plantTentMovementRules";
import {
  buildTimelineUnloggedGaps,
  timelineGapLanes,
  type TimelineGapLog,
} from "@/lib/timelineUnloggedGapRules";

const PLANT = "plant-1";
const TENT_A = "tent-a";
const TENT_B = "tent-b";
const MOVED_AT = "2026-10-14T18:00:00.000Z";
const OLDER_AT = "2026-10-10T14:00:00.000Z";
const BETWEEN = "2026-10-12T14:00:00.000Z";

const MOVE_DETAILS = buildPlantTentMovementDetails({
  previousTentId: TENT_A,
  nextTentId: TENT_B,
  previousTentName: "Tent A",
  nextTentName: "Tent B",
});

const own = (at: string, tentId: string | null, details?: unknown): TimelineGapLog => ({
  at,
  plantId: PLANT,
  tentId,
  details,
});
const tentLog = (tentId: string): TimelineGapLog => ({ at: BETWEEN, plantId: null, tentId });

/** The line's label for the plant's two entries, or null when there is none. */
function lineFor(entries: [TimelineGapLog, TimelineGapLog], ...others: TimelineGapLog[]) {
  const source = (logs: TimelineGapLog[]) => ({ logs, hasMore: false, oldestLoadedAt: null });
  const gaps = buildTimelineUnloggedGaps({
    enabled: true,
    rows: entries.map((log, index) => ({ id: `entry-${index}`, entry_at: log.at })),
    lanes: timelineGapLanes([source(entries), source(others)], {
      plantId: PLANT,
      tentId: TENT_B,
    }),
    timeZone: "UTC",
    now: new Date("2026-10-20T12:00:00.000Z"),
  });
  return gaps.get("entry-0")?.label ?? null;
}

describe("timelineGapLanes: a plant that changed tents", () => {
  it("counts the old tent's log when the plant's older entry has no tent", () => {
    const entries: [TimelineGapLog, TimelineGapLog] = [
      own(MOVED_AT, TENT_B, MOVE_DETAILS),
      own(OLDER_AT, null),
    ];
    expect(lineFor(entries, tentLog(TENT_A))).toBeNull();
    // With nothing logged in between, the stretch is still unlogged.
    expect(lineFor(entries)).toBe("3 days unlogged");
  });

  it("counts every whole-tent log when one of the plant's own logs has no tent", () => {
    for (const unknown of [null, "", " "]) {
      const entries: [TimelineGapLog, TimelineGapLog] = [
        own(MOVED_AT, TENT_B),
        own(OLDER_AT, unknown),
      ];
      expect(lineFor(entries, tentLog(TENT_A))).toBeNull();
      expect(lineFor(entries, tentLog("tent-c"))).toBeNull();
      expect(lineFor(entries, { at: BETWEEN, plantId: "plant-2", tentId: TENT_A })).toBe(
        "3 days unlogged",
      );
    }
  });

  it("reads the old tent from the move row alone, as an object or as JSON text", () => {
    for (const details of [MOVE_DETAILS, JSON.stringify(MOVE_DETAILS)]) {
      const entries: [TimelineGapLog, TimelineGapLog] = [
        own(MOVED_AT, TENT_B, details),
        own(OLDER_AT, TENT_B),
      ];
      expect(lineFor(entries, tentLog(TENT_A))).toBeNull();
      expect(lineFor(entries, tentLog("tent-c"))).toBe("3 days unlogged");
    }
  });

  it("does not throw on, or guess a tent from, details it cannot read", () => {
    const unreadable = [
      undefined,
      null,
      "",
      "{not json",
      "[]",
      7,
      [TENT_A],
      { previous_tent_id: 7 },
    ];
    for (const details of [...unreadable, { previous_tent_id: null }, { previous_tent_id: " " }]) {
      const entries: [TimelineGapLog, TimelineGapLog] = [
        own(MOVED_AT, TENT_B, details),
        own(OLDER_AT, TENT_B),
      ];
      expect(lineFor(entries, tentLog(TENT_A))).toBe("3 days unlogged");
    }
  });

  it("ignores another plant's move and another plant's missing tent", () => {
    const entries: [TimelineGapLog, TimelineGapLog] = [
      own(MOVED_AT, TENT_B),
      own(OLDER_AT, TENT_B),
    ];
    const otherPlant = [
      { at: OLDER_AT, plantId: "plant-2", tentId: TENT_B, details: MOVE_DETAILS },
      { at: OLDER_AT, plantId: "plant-2", tentId: null },
    ];
    expect(lineFor(entries, tentLog(TENT_A), ...otherPlant)).toBe("3 days unlogged");
  });
});
