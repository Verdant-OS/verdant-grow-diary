import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { resolvePlantStageDay } from "@/lib/plantStageDayRules";

// Local-time constructors keep the calendar-day math independent of the
// machine's time zone, as resolveTimelineGrowDay counts local days.
const flip = new Date(2026, 11, 7, 18, 30).toISOString();

describe("resolvePlantStageDay", () => {
  it("counts local calendar days from the stage start, start day = Day 0", () => {
    expect(
      resolvePlantStageDay({ stage: "flower", stageStartedAt: flip, at: new Date(2026, 11, 9, 8) }),
    ).toEqual({ stage: "flower", day: 2, label: "Flower Day 2" });
    expect(
      resolvePlantStageDay({ stage: "flower", stageStartedAt: flip, at: new Date(2026, 11, 7, 23) })
        ?.label,
    ).toBe("Flower Day 0");
  });

  it("labels every canonical stage", () => {
    const at = new Date(2026, 11, 21, 12);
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
    ).toBe("Cure Day 2");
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
