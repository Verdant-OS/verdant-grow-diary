/**
 * Pure rules for the Plant picker in the "Correct this Quick Log entry" dialog.
 *
 * Regression: the 2026-12-14 QA run found the picker on a QA-SYNTH test grow
 * listing the account's real plants. The picker must offer plants from the
 * corrected entry's own grow only, and nothing when that grow is unknown.
 */
import { describe, expect, it } from "vitest";
import {
  QUICKLOG_CORRECTION_PLANT_OPTIONS_QUERY_KEY,
  QUICKLOG_CORRECTION_UNNAMED_PLANT_LABEL,
  buildQuickLogCorrectionPlantOptionsQueryKey,
  hasQuickLogCorrectionEntryScope,
  normalizeQuickLogCorrectionEntryScope,
  resolveQuickLogCorrectionEntryGrowId,
  selectQuickLogCorrectionPlantOptions,
  type QuickLogCorrectionPlantCandidate,
} from "@/lib/quickLogCorrectionPlantOptionRules";

const TEST_GROW = "grow-qa-synth";
const REAL_GROW = "grow-real";

const ACCOUNT_PLANTS: QuickLogCorrectionPlantCandidate[] = [
  { id: "real-1", name: "Sour Diesel #1", grow_id: REAL_GROW, tent_id: "tent-real-flower" },
  { id: "real-2", name: "Blue Dream #2", grow_id: REAL_GROW, tent_id: "tent-real-veg" },
  { id: "synth-2", name: "QA-SYNTH Plant B", grow_id: TEST_GROW, tent_id: "tent-synth-2" },
  { id: "synth-1", name: "QA-SYNTH Plant A", grow_id: TEST_GROW, tent_id: "tent-synth-1" },
  { id: "legacy-1", name: "No grow plant", grow_id: null, tent_id: "tent-synth-1" },
  { id: "synth-old", name: "QA-SYNTH Archived", grow_id: TEST_GROW, is_archived: true },
];

describe("selectQuickLogCorrectionPlantOptions", () => {
  it("offers only active plants from the entry's own grow, sorted by name", () => {
    expect(selectQuickLogCorrectionPlantOptions(ACCOUNT_PLANTS, TEST_GROW)).toEqual([
      { id: "synth-1", name: "QA-SYNTH Plant A" },
      { id: "synth-2", name: "QA-SYNTH Plant B" },
    ]);
  });

  it("never offers another grow's plants (the reported bug)", () => {
    const ids = selectQuickLogCorrectionPlantOptions(ACCOUNT_PLANTS, TEST_GROW).map((p) => p.id);
    expect(ids).not.toContain("real-1");
    expect(ids).not.toContain("real-2");
    const realIds = selectQuickLogCorrectionPlantOptions(ACCOUNT_PLANTS, REAL_GROW).map(
      (p) => p.id,
    );
    expect(realIds).toEqual(["real-2", "real-1"]);
  });

  it("keeps plants in other tents of the same grow (plants move tents during a grow)", () => {
    const ids = selectQuickLogCorrectionPlantOptions(ACCOUNT_PLANTS, TEST_GROW).map((p) => p.id);
    expect(ids).toContain("synth-1");
    expect(ids).toContain("synth-2");
  });

  it("never offers a plant with no grow, even one sitting in the entry's tent", () => {
    const ids = selectQuickLogCorrectionPlantOptions(ACCOUNT_PLANTS, TEST_GROW).map((p) => p.id);
    expect(ids).not.toContain("legacy-1");
  });

  it("drops archived and merged plants", () => {
    const options = selectQuickLogCorrectionPlantOptions(
      [
        { id: "a", name: "Active", grow_id: TEST_GROW },
        { id: "b", name: "Archived flag", grow_id: TEST_GROW, is_archived: true },
        { id: "c", name: "Archived at", grow_id: TEST_GROW, archived_at: "2026-12-01T00:00:00Z" },
        { id: "d", name: "Merged", grow_id: TEST_GROW, merged_into_plant_id: "a" },
      ],
      TEST_GROW,
    );
    expect(options).toEqual([{ id: "a", name: "Active" }]);
  });

  it("offers nothing when the entry's grow is unknown", () => {
    expect(selectQuickLogCorrectionPlantOptions(ACCOUNT_PLANTS, null)).toEqual([]);
    expect(selectQuickLogCorrectionPlantOptions(ACCOUNT_PLANTS, undefined)).toEqual([]);
    expect(selectQuickLogCorrectionPlantOptions(ACCOUNT_PLANTS, "")).toEqual([]);
    expect(selectQuickLogCorrectionPlantOptions(ACCOUNT_PLANTS, "   ")).toEqual([]);
  });

  it("is null-safe on the plant list and on malformed rows", () => {
    expect(selectQuickLogCorrectionPlantOptions(null, TEST_GROW)).toEqual([]);
    expect(selectQuickLogCorrectionPlantOptions(undefined, TEST_GROW)).toEqual([]);
    expect(selectQuickLogCorrectionPlantOptions([], TEST_GROW)).toEqual([]);
    expect(
      selectQuickLogCorrectionPlantOptions(
        [
          null,
          undefined,
          { name: "No id", grow_id: TEST_GROW },
          { id: "", name: "Empty id", grow_id: TEST_GROW },
          { id: "   ", name: "Blank id", grow_id: TEST_GROW },
          { id: "ok", name: "Kept", grow_id: TEST_GROW },
        ],
        TEST_GROW,
      ),
    ).toEqual([{ id: "ok", name: "Kept" }]);
  });

  it("labels a plant with no usable name and trims names", () => {
    expect(
      selectQuickLogCorrectionPlantOptions(
        [
          { id: "n1", name: null, grow_id: TEST_GROW },
          { id: "n2", name: "   ", grow_id: TEST_GROW },
          { id: "n3", name: "  Zkittlez  ", grow_id: TEST_GROW },
        ],
        TEST_GROW,
      ),
    ).toEqual([
      { id: "n1", name: QUICKLOG_CORRECTION_UNNAMED_PLANT_LABEL },
      { id: "n2", name: QUICKLOG_CORRECTION_UNNAMED_PLANT_LABEL },
      { id: "n3", name: "Zkittlez" },
    ]);
  });

  it("drops a repeated id and keeps the first row", () => {
    expect(
      selectQuickLogCorrectionPlantOptions(
        [
          { id: "dup", name: "First", grow_id: TEST_GROW },
          { id: "dup", name: "Second", grow_id: TEST_GROW },
        ],
        TEST_GROW,
      ),
    ).toEqual([{ id: "dup", name: "First" }]);
  });

  it("gives the same order every time, with id as the tie-breaker for equal names", () => {
    const rows: QuickLogCorrectionPlantCandidate[] = [
      { id: "z", name: "Clone", grow_id: TEST_GROW },
      { id: "a", name: "clone", grow_id: TEST_GROW },
      { id: "m", name: "Alpha", grow_id: TEST_GROW },
    ];
    const expected = [
      { id: "m", name: "Alpha" },
      { id: "a", name: "clone" },
      { id: "z", name: "Clone" },
    ];
    expect(selectQuickLogCorrectionPlantOptions(rows, TEST_GROW)).toEqual(expected);
    expect(selectQuickLogCorrectionPlantOptions([...rows].reverse(), TEST_GROW)).toEqual(expected);
  });

  it("does not change the list it was given", () => {
    const rows = ACCOUNT_PLANTS.map((p) => ({ ...p }));
    selectQuickLogCorrectionPlantOptions(rows, TEST_GROW);
    expect(rows).toEqual(ACCOUNT_PLANTS);
  });
});

describe("resolveQuickLogCorrectionEntryGrowId", () => {
  it("uses the entry's own grow first", () => {
    expect(
      resolveQuickLogCorrectionEntryGrowId({
        entryGrowId: TEST_GROW,
        entryTentGrowId: REAL_GROW,
        currentPlantGrowId: REAL_GROW,
      }),
    ).toBe(TEST_GROW);
  });

  it("falls back to the tent's grow, then to the current plant's grow", () => {
    expect(
      resolveQuickLogCorrectionEntryGrowId({
        entryGrowId: null,
        entryTentGrowId: TEST_GROW,
        currentPlantGrowId: REAL_GROW,
      }),
    ).toBe(TEST_GROW);
    expect(
      resolveQuickLogCorrectionEntryGrowId({
        entryGrowId: "  ",
        entryTentGrowId: null,
        currentPlantGrowId: REAL_GROW,
      }),
    ).toBe(REAL_GROW);
  });

  it("returns null when no grow is known (an entry with no grow or tent)", () => {
    expect(resolveQuickLogCorrectionEntryGrowId({})).toBeNull();
    expect(resolveQuickLogCorrectionEntryGrowId(null)).toBeNull();
    expect(resolveQuickLogCorrectionEntryGrowId(undefined)).toBeNull();
    expect(
      resolveQuickLogCorrectionEntryGrowId({
        entryGrowId: null,
        entryTentGrowId: undefined,
        currentPlantGrowId: "",
      }),
    ).toBeNull();
  });
});

describe("entry scope and query key", () => {
  it("normalizes blank and missing ids to null", () => {
    expect(normalizeQuickLogCorrectionEntryScope(undefined)).toEqual({
      growId: null,
      tentId: null,
      currentPlantId: null,
    });
    expect(
      normalizeQuickLogCorrectionEntryScope({ growId: " g ", tentId: "", currentPlantId: null }),
    ).toEqual({ growId: "g", tentId: null, currentPlantId: null });
  });

  it("says an entry with no grow, tent or plant has no scope", () => {
    expect(hasQuickLogCorrectionEntryScope(undefined)).toBe(false);
    expect(hasQuickLogCorrectionEntryScope({})).toBe(false);
    expect(hasQuickLogCorrectionEntryScope({ growId: "", tentId: null })).toBe(false);
    expect(hasQuickLogCorrectionEntryScope({ tentId: "tent-1" })).toBe(true);
    expect(hasQuickLogCorrectionEntryScope({ currentPlantId: "plant-1" })).toBe(true);
    expect(hasQuickLogCorrectionEntryScope({ growId: TEST_GROW })).toBe(true);
  });

  it("keys the cached list by owner and by the entry's scope", () => {
    const testKey = buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { growId: TEST_GROW });
    const realKey = buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { growId: REAL_GROW });
    const otherOwnerKey = buildQuickLogCorrectionPlantOptionsQueryKey("owner-b", {
      growId: TEST_GROW,
    });
    expect(testKey).toEqual([
      QUICKLOG_CORRECTION_PLANT_OPTIONS_QUERY_KEY,
      "owner-a",
      TEST_GROW,
      null,
      null,
    ]);
    expect(testKey).not.toEqual(realKey);
    expect(testKey).not.toEqual(otherOwnerKey);
    expect(
      buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { tentId: "tent-1" }),
    ).not.toEqual(buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { tentId: "tent-2" }));
  });
});
