import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveTimelineDiaryEntryStage } from "@/lib/growDiaryTimelineRules";
import {
  EMPTY_QUICKLOG_WATERING_FORM,
  QUICK_LOG_WATERING_STAGE_DETAILS_KEY,
  buildWateringFormPayload,
} from "@/lib/quickLogWateringFormViewModel";

// Zero-defect board D8 (2026-12-12): a Quick Log watering showed
// "Stage not recorded" beside same-day notes, because the watering RPC writes
// no stage column. The sheet now stamps the target's stage in details.stage,
// and the Timeline reads it back only for server-marked v2 waterings.

const SHEET_SOURCE = readFileSync(
  resolve(process.cwd(), "src/components/QuickLogV2Sheet.tsx"),
  "utf8",
);

function build(stage: string | null | undefined, baseDetails?: Record<string, unknown> | null) {
  return buildWateringFormPayload({
    growId: "grow-1",
    plantId: "plant-1",
    idempotencyKey: "water-save-123",
    form: { ...EMPTY_QUICKLOG_WATERING_FORM, volumeMl: "750" },
    stage,
    baseDetails,
  });
}

type SavedRow = { stage: unknown; details: Record<string, unknown> } & Record<string, unknown>;

function savedWateringRow(
  details: Record<string, unknown>,
  overrides: Record<string, unknown> = {},
): SavedRow {
  // Shape of the diary_entries companion row quicklog_save_event writes:
  // the caller's details merged with server-set keys, and no stage column.
  return {
    id: "water-1",
    grow_id: "grow-1",
    plant_id: "plant-1",
    tent_id: null,
    stage: null,
    entry_at: "2026-12-12T15:00:00.000Z",
    entry_type: "watering",
    note: null,
    details: { ...details, event_type: "watering", quick_log_version: 2 },
    ...overrides,
  };
}

describe("D8: Quick Log watering keeps the target's stage", () => {
  it("uses the documented details key", () => {
    expect(QUICK_LOG_WATERING_STAGE_DETAILS_KEY).toBe("stage");
  });

  it.each([
    ["flower", "flower"],
    ["Flowering", "flower"],
    ["  veg  ", "veg"],
    ["seedling", "seedling"],
  ])("stamps %j as the canonical stage %j", (raw, expected) => {
    const result = build(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payload.details?.stage).toBe(expected);
  });

  it.each([null, undefined, "", "   ", "bloom-ish", 42 as unknown as string])(
    "omits the stage for %j instead of guessing",
    (raw) => {
      const result = build(raw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.payload.details).toBeNull();
    },
  );

  it("keeps the other details and does not drop them when stamping", () => {
    const result = build("flower", { maturity_evidence_v1: { trichomes: "cloudy" } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payload.details).toEqual({
      maturity_evidence_v1: { trichomes: "cloudy" },
      stage: "flower",
    });
  });

  it("leaves volume, ids and the idempotency key unchanged", () => {
    const withStage = build("flower");
    const withoutStage = build(null);
    expect(withStage.ok && withoutStage.ok).toBe(true);
    if (!withStage.ok || !withoutStage.ok) return;
    const { details: _a, ...restWith } = withStage.payload;
    const { details: _b, ...restWithout } = withoutStage.payload;
    expect(restWith).toEqual(restWithout);
  });

  it("the sheet passes the save-time target stage to the watering builder", () => {
    const call = SHEET_SOURCE.slice(SHEET_SOURCE.indexOf("buildWateringFormPayload({"));
    const args = call.slice(0, call.indexOf("});"));
    expect(args).toMatch(/\bstage:\s*targetStage\b/);
  });
});

describe("D8: Timeline reads the stage back from a v2 watering", () => {
  it("resolves the stamped stage on a raw saved row", () => {
    expect(resolveTimelineDiaryEntryStage(savedWateringRow({ stage: "flower" }))).toBe("flower");
  });

  it("resolves it from a normalized entry whose unknown keys sit under extras", () => {
    const entry = {
      stage: null,
      details: {
        declaredEventType: "watering",
        extras: { stage: "Flowering", quick_log_version: 2 },
      },
    };
    expect(resolveTimelineDiaryEntryStage(entry)).toBe("flower");
  });

  it("keeps a recorded stage column authoritative over details", () => {
    expect(
      resolveTimelineDiaryEntryStage(savedWateringRow({ stage: "veg" }, { stage: "flower" })),
    ).toBe("flower");
  });

  it("returns null for an old v2 watering saved before the stamp", () => {
    expect(resolveTimelineDiaryEntryStage(savedWateringRow({}))).toBeNull();
  });

  it("returns null for an unknown stamped value", () => {
    expect(resolveTimelineDiaryEntryStage(savedWateringRow({ stage: "bloom-ish" }))).toBeNull();
  });

  it("ignores details.stage on a watering without the server's v2 marker", () => {
    const row = savedWateringRow({ stage: "flower" });
    row.details = { stage: "flower", event_type: "watering" };
    expect(resolveTimelineDiaryEntryStage(row)).toBeNull();
  });

  it("ignores details.stage on a v2 entry that is not a watering", () => {
    const row = savedWateringRow({});
    row.details = {
      stage: "flower",
      event_type: "feeding",
      quick_log_version: 2,
    };
    expect(resolveTimelineDiaryEntryStage(row)).toBeNull();
  });

  it("does not treat a string version as the server marker", () => {
    const row = savedWateringRow({});
    row.details = {
      stage: "flower",
      event_type: "watering",
      quick_log_version: "2",
    };
    expect(resolveTimelineDiaryEntryStage(row)).toBeNull();
  });
});
