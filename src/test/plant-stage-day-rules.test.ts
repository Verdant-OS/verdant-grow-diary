import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { deriveFlowerWindowCalendar } from "@/lib/flowerWindowCalendarRules";
import { resolvePlantStageDay } from "@/lib/plantStageDayRules";
import { calculateStageRelativeDay } from "@/lib/relativeStageTimelineRules";

// Stage-day counts whole 24-hour periods (calculateStageRelativeDay), so a
// local constructor gives the same answer in any machine zone with no DST
// change between the dates below.
const flip = new Date(2026, 11, 7, 18, 30).toISOString();

describe("resolvePlantStageDay", () => {
  it("counts whole 24-hour periods from the stage start, start day = Day 0", () => {
    expect(
      resolvePlantStageDay({ stage: "flower", stageStartedAt: flip, at: new Date(2026, 11, 9, 8) }),
    ).toEqual({ stage: "flower", day: 1, label: "Flower Day 1" });
    expect(
      resolvePlantStageDay({
        stage: "flower",
        stageStartedAt: flip,
        at: new Date(2026, 11, 9, 18, 30),
      })?.label,
    ).toBe("Flower Day 2");
    expect(
      resolvePlantStageDay({ stage: "flower", stageStartedAt: flip, at: new Date(2026, 11, 7, 23) })
        ?.label,
    ).toBe("Flower Day 0");
  });

  it("labels every canonical stage", () => {
    const at = new Date(2026, 11, 21, 20);
    expect(resolvePlantStageDay({ stage: "veg", stageStartedAt: flip, at })?.label).toBe(
      "Veg Day 14",
    );
    expect(resolvePlantStageDay({ stage: " Seedling ", stageStartedAt: flip, at })?.label).toBe(
      "Seedling Day 14",
    );
    for (const stage of ["flush", "harvest", "cure", "drying"]) {
      expect(resolvePlantStageDay({ stage, stageStartedAt: flip, at })?.day).toBe(14);
    }
  });

  it.each([null, undefined, "", "not a date"])(
    "returns null when the stage start date is %j, never a guess",
    (stageStartedAt) => {
      expect(
        resolvePlantStageDay({ stage: "flower", stageStartedAt, at: new Date(2026, 11, 9) }),
      ).toBeNull();
    },
  );

  it("returns null when the stage start is after the moment asked about", () => {
    expect(
      resolvePlantStageDay({ stage: "flower", stageStartedAt: flip, at: new Date(2026, 11, 6) }),
    ).toBeNull();
  });

  it("labels the persisted cure stage", () => {
    expect(
      resolvePlantStageDay({ stage: "cure", stageStartedAt: flip, at: new Date(2026, 11, 9, 8) })
        ?.label,
    ).toBe("Cure Day 1");
  });

  it.each([null, "", "unknown", "mother", "cull", "constructor", "__proto__", "toString"])(
    "returns null for stage %j",
    (stage) => {
      expect(
        resolvePlantStageDay({ stage, stageStartedAt: flip, at: new Date(2026, 11, 9) }),
      ).toBeNull();
    },
  );

  it("returns null for an invalid moment", () => {
    expect(
      resolvePlantStageDay({ stage: "flower", stageStartedAt: flip, at: new Date(Number.NaN) }),
    ).toBeNull();
  });
});

// One stage-day for the app (Reviewer C, PR #3231, P2-1): "Flower Day N" and
// the existing "Flower day N of M" (deriveFlowerWindowCalendar, which counts
// with calculateStageRelativeDay) must name the same day for the same flip.
// Instants are UTC so the expectations do not depend on the machine's zone;
// the comments give the America/Chicago wall clock.
describe("resolvePlantStageDay agrees with Flower day N of M", () => {
  const cases: Array<{ name: string; flip: string; at: string; day: number }> = [
    {
      // Flip Dec 7 18:30 CST, viewed Dec 9 08:00 CST: 37.5 hours.
      name: "evening flip, viewed two mornings later",
      flip: "2026-12-08T00:30:00.000Z",
      at: "2026-12-09T14:00:00.000Z",
      day: 1,
    },
    {
      // Flip Dec 7 23:00 CST, viewed Dec 8 07:00 CST: 8 hours.
      name: "late flip, viewed the next morning",
      flip: "2026-12-08T05:00:00.000Z",
      at: "2026-12-08T13:00:00.000Z",
      day: 0,
    },
    {
      // DST starts Mar 8 2026. Flip Mar 7 22:00 CST, viewed Mar 9 21:30 CDT: 46.5 hours.
      name: "evening flip across the spring DST change",
      flip: "2026-03-08T04:00:00.000Z",
      at: "2026-03-10T02:30:00.000Z",
      day: 1,
    },
    {
      // Flip Mar 7 08:00 CST, viewed Mar 8 08:00 CDT: the clock reads a day
      // later, but only 23 hours have passed.
      name: "same clock time the morning after spring forward",
      flip: "2026-03-07T14:00:00.000Z",
      at: "2026-03-08T13:00:00.000Z",
      day: 0,
    },
    {
      // DST ends Nov 1 2026. Flip Oct 31 20:00 CDT, viewed Nov 1 19:30 CST: 24.5 hours.
      name: "evening flip across the fall DST change",
      flip: "2026-11-01T01:00:00.000Z",
      at: "2026-11-02T01:30:00.000Z",
      day: 1,
    },
  ];

  it.each(cases)("$name: both name day $day", ({ flip, at, day }) => {
    const stageDay = resolvePlantStageDay({
      stage: "flower",
      stageStartedAt: flip,
      at: new Date(at),
    });
    const window = deriveFlowerWindowCalendar({ flowerFlipAt: flip, durationDays: 63, now: at });

    expect(stageDay?.day).toBe(day);
    expect(stageDay?.label).toBe(`Flower Day ${day}`);
    expect(window.flowerDay).toBe(day);
    expect(window.flowerDayLabel).toBe(`Flower day ${day} of 63`);
    expect(calculateStageRelativeDay({ stageStartedAt: flip, eventAt: at })).toBe(day);
  });

  it("does not change with the machine's time zone", () => {
    const previous = process.env.TZ;
    try {
      for (const zone of ["America/Chicago", "UTC", "Asia/Tokyo"]) {
        process.env.TZ = zone;
        for (const { flip, at, day } of cases) {
          expect(
            resolvePlantStageDay({ stage: "flower", stageStartedAt: flip, at: new Date(at) })?.day,
          ).toBe(day);
        }
      }
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    }
  });
});

describe("plants.stage_started_at migration", () => {
  const sql = readFileSync(
    resolve(__dirname, "../../supabase/migrations/20261209140000_plants_stage_started_at.sql"),
    "utf8",
  );

  it("adds the column nullable with no default, so old rows stay NULL", () => {
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS stage_started_at timestamptz NULL;/);
    expect(sql).not.toMatch(/stage_started_at timestamptz[^;]*DEFAULT/i);
    expect(sql).not.toMatch(/UPDATE\s+public\.plants/i);
  });

  it("never copies plant age into the stage start", () => {
    expect(sql).not.toMatch(/stage_started_at\s*:?=\s*(NEW|OLD)\.started_at/i);
  });

  it("stamps only on a stage change that does not set its own date", () => {
    expect(sql).toContain("BEFORE UPDATE OF stage ON public.plants");
    expect(sql).toContain("NEW.stage IS DISTINCT FROM OLD.stage");
    expect(sql).toContain("NEW.stage_started_at IS NOT DISTINCT FROM OLD.stage_started_at");
    expect(sql).not.toMatch(/BEFORE INSERT/i);
  });

  it("changes no policy and grants nothing new", () => {
    expect(sql).not.toMatch(/CREATE POLICY|DROP POLICY|ALTER POLICY|GRANT /i);
    expect(sql).not.toMatch(/SECURITY DEFINER/i);
    expect(sql).toContain("SET search_path = ''");
  });
});
