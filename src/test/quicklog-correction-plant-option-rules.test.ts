/**
 * Pure rules for the Plant picker in the "Correct this Quick Log entry" dialog.
 *
 * Regression: the 2026-12-14 QA run found the picker on a QA-SYNTH test grow
 * listing the account's real plants. The picker must offer plants from the
 * corrected entry's own grow only, and nothing when that grow is unknown.
 * The entry's own grow is the one saved on the entry's own row.
 */
import { describe, expect, it } from "vitest";
import {
  QUICKLOG_CORRECTION_PLANT_OPTIONS_QUERY_KEY,
  QUICKLOG_CORRECTION_UNNAMED_PLANT_LABEL,
  buildQuickLogCorrectionPlantOptionsQueryKey,
  hasQuickLogCorrectionEntryRef,
  listQuickLogCorrectionEntryLookups,
  normalizeQuickLogCorrectionEntryRef,
  resolveQuickLogCorrectionEntryGrowId,
  resolveQuickLogCorrectionPlantPick,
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
  it("is the grow saved on the entry's own row", () => {
    expect(resolveQuickLogCorrectionEntryGrowId({ grow_id: TEST_GROW })).toBe(TEST_GROW);
    expect(resolveQuickLogCorrectionEntryGrowId({ grow_id: ` ${REAL_GROW} ` })).toBe(REAL_GROW);
  });

  it("is null when there is no row or the row has no grow (an entry with no grow)", () => {
    expect(resolveQuickLogCorrectionEntryGrowId(null)).toBeNull();
    expect(resolveQuickLogCorrectionEntryGrowId(undefined)).toBeNull();
    expect(resolveQuickLogCorrectionEntryGrowId({})).toBeNull();
    expect(resolveQuickLogCorrectionEntryGrowId({ grow_id: null })).toBeNull();
    expect(resolveQuickLogCorrectionEntryGrowId({ grow_id: "" })).toBeNull();
    expect(resolveQuickLogCorrectionEntryGrowId({ grow_id: "   " })).toBeNull();
  });

  it("takes nothing but the row: there is no way to pass a screen's grow, tent or plant", () => {
    // Review finding on PR #3258: the Timeline passes the ACTIVE grow for an
    // entry whose loaded shape has no grow. The rule has one input, the row.
    expect(resolveQuickLogCorrectionEntryGrowId.length).toBe(1);
    const rowWithScreenFields = {
      grow_id: null,
      growId: REAL_GROW,
      tent_id: "tent-real-flower",
      plant_id: "real-1",
    };
    expect(resolveQuickLogCorrectionEntryGrowId(rowWithScreenFields)).toBeNull();
  });
});

describe("entry reference, lookups and query key", () => {
  it("normalizes blank and missing ids to null", () => {
    expect(normalizeQuickLogCorrectionEntryRef(undefined)).toEqual({
      growEventId: null,
      diaryEntryId: null,
    });
    expect(normalizeQuickLogCorrectionEntryRef({ growEventId: " ge ", diaryEntryId: "" })).toEqual({
      growEventId: "ge",
      diaryEntryId: null,
    });
  });

  it("says a missing entry id means there is no entry to read", () => {
    expect(hasQuickLogCorrectionEntryRef(undefined)).toBe(false);
    expect(hasQuickLogCorrectionEntryRef(null)).toBe(false);
    expect(hasQuickLogCorrectionEntryRef({})).toBe(false);
    expect(hasQuickLogCorrectionEntryRef({ growEventId: " ", diaryEntryId: null })).toBe(false);
    expect(hasQuickLogCorrectionEntryRef({ growEventId: "ge-1" })).toBe(true);
    expect(hasQuickLogCorrectionEntryRef({ diaryEntryId: "de-1" })).toBe(true);
  });

  it("reads the grow event first, then the diary entry, and nothing without an id", () => {
    expect(listQuickLogCorrectionEntryLookups({ growEventId: "ge-1" })).toEqual([
      { table: "grow_events", id: "ge-1" },
    ]);
    expect(listQuickLogCorrectionEntryLookups({ diaryEntryId: "de-1" })).toEqual([
      { table: "diary_entries", id: "de-1" },
    ]);
    expect(
      listQuickLogCorrectionEntryLookups({ diaryEntryId: "de-1", growEventId: "ge-1" }),
    ).toEqual([
      { table: "grow_events", id: "ge-1" },
      { table: "diary_entries", id: "de-1" },
    ]);
    expect(listQuickLogCorrectionEntryLookups({})).toEqual([]);
    expect(listQuickLogCorrectionEntryLookups(null)).toEqual([]);
    expect(listQuickLogCorrectionEntryLookups({ growEventId: "", diaryEntryId: "  " })).toEqual([]);
  });

  it("keys the cached list by owner and by the entry's own ids", () => {
    const first = buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { growEventId: "ge-1" });
    const second = buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { growEventId: "ge-2" });
    const otherOwner = buildQuickLogCorrectionPlantOptionsQueryKey("owner-b", {
      growEventId: "ge-1",
    });
    expect(first).toEqual([
      QUICKLOG_CORRECTION_PLANT_OPTIONS_QUERY_KEY,
      "owner-a",
      "ge-1",
      null,
      null,
    ]);
    expect(first).not.toEqual(second);
    expect(first).not.toEqual(otherOwner);
    expect(
      buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { diaryEntryId: "de-1" }),
    ).not.toEqual(buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { diaryEntryId: "de-2" }));
    // A grow event and a diary entry that share an id text are still two entries.
    expect(
      buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { growEventId: "x" }),
    ).not.toEqual(buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", { diaryEntryId: "x" }));
  });

  it("keys each opening of the dialog apart, so one opening's read never fills another", () => {
    const ref = { growEventId: "ge-1" };
    const first = buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", ref, 1);
    const second = buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", ref, 2);
    expect(first).toEqual([
      QUICKLOG_CORRECTION_PLANT_OPTIONS_QUERY_KEY,
      "owner-a",
      "ge-1",
      null,
      1,
    ]);
    expect(first).not.toEqual(second);
    // No opening, or a number that is not one, is the closed state.
    expect(buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", ref, null).at(-1)).toBeNull();
    expect(
      buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", ref, Number.NaN).at(-1),
    ).toBeNull();
    expect(buildQuickLogCorrectionPlantOptionsQueryKey("owner-a", ref).at(-1)).toBeNull();
  });
});

describe("resolveQuickLogCorrectionPlantPick", () => {
  const offered = [{ id: "plant-a" }, { id: "plant-b" }];

  it("keeps the current plant when nothing is picked", () => {
    for (const pickedPlantId of ["", "   ", null, undefined]) {
      expect(
        resolveQuickLogCorrectionPlantPick({ pickedPlantId, currentPlantId: "plant-a", offered }),
      ).toEqual({ kind: "keep_current" });
    }
  });

  it("keeps the current plant when the pick is the entry's current plant, offered or not", () => {
    expect(
      resolveQuickLogCorrectionPlantPick({
        pickedPlantId: "plant-a",
        currentPlantId: "plant-a",
        offered,
      }),
    ).toEqual({ kind: "keep_current" });
    expect(
      resolveQuickLogCorrectionPlantPick({
        pickedPlantId: "plant-z",
        currentPlantId: "plant-z",
        offered: undefined,
      }),
    ).toEqual({ kind: "keep_current" });
  });

  it("moves to a picked plant only when the current list offers it", () => {
    expect(
      resolveQuickLogCorrectionPlantPick({
        pickedPlantId: "plant-b",
        currentPlantId: "plant-a",
        offered,
      }),
    ).toEqual({ kind: "move", plantId: "plant-b" });
    expect(
      resolveQuickLogCorrectionPlantPick({
        pickedPlantId: "plant-b",
        currentPlantId: null,
        offered,
      }),
    ).toEqual({ kind: "move", plantId: "plant-b" });
  });

  it("refuses a picked plant the current list does not offer", () => {
    const cases: Array<readonly { id?: string | null }[] | null | undefined> = [
      [{ id: "plant-a" }],
      [],
      undefined,
      null,
      [{ id: null }, {}],
    ];
    for (const list of cases) {
      expect(
        resolveQuickLogCorrectionPlantPick({
          pickedPlantId: "plant-b",
          currentPlantId: "plant-a",
          offered: list,
        }),
      ).toEqual({ kind: "not_offered" });
    }
  });

  it("never judges the pick on a retry of an unconfirmed change: the first request is replayed", () => {
    const lists: Array<readonly { id?: string | null }[] | null | undefined> = [
      offered,
      [{ id: "plant-a" }],
      [],
      undefined,
      null,
    ];
    for (const list of lists) {
      for (const pickedPlantId of ["plant-b", "plant-a", "", null, undefined]) {
        expect(
          resolveQuickLogCorrectionPlantPick({
            pickedPlantId,
            currentPlantId: "plant-a",
            offered: list,
            retryingUnconfirmed: true,
          }),
        ).toEqual({ kind: "replay_unconfirmed" });
      }
    }
  });

  it("judges the pick as usual when the unconfirmed flag is false, null or absent", () => {
    for (const retryingUnconfirmed of [false, null, undefined]) {
      expect(
        resolveQuickLogCorrectionPlantPick({
          pickedPlantId: "plant-b",
          currentPlantId: "plant-a",
          offered: [],
          retryingUnconfirmed,
        }),
      ).toEqual({ kind: "not_offered" });
      expect(
        resolveQuickLogCorrectionPlantPick({
          pickedPlantId: "plant-b",
          currentPlantId: "plant-a",
          offered,
          retryingUnconfirmed,
        }),
      ).toEqual({ kind: "move", plantId: "plant-b" });
    }
  });
});
