/**
 * Read path for the Correct dialog's Plant picker: which rows it asks for, that
 * the entry's own saved row decides its grow, and that it fails closed.
 *
 * The Supabase client is an in-memory fake. This proves the queries the client
 * sends and the list it builds from the answer; it is not proof of RLS or of
 * production data.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
interface RecordedCall {
  table: string;
  columns: string;
  filters: Array<[string, unknown]>;
  limit: number | null;
}

const db = vi.hoisted(() => ({
  grow_events: [] as Record<string, unknown>[],
  diary_entries: [] as Record<string, unknown>[],
  plants: [] as Record<string, unknown>[],
  calls: [] as Array<{
    table: string;
    columns: string;
    filters: Array<[string, unknown]>;
    limit: number | null;
  }>,
  failTables: [] as string[],
  /** Simulates a plant read that came back wider than the filters asked for. */
  ignorePlantFilters: false,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const call: RecordedCall = { table, columns: "", filters: [], limit: null };
      db.calls.push(call);
      const run = async () => {
        if (db.failTables.includes(table)) return { data: null, error: { message: "read failed" } };
        const source: Row[] =
          table === "grow_events"
            ? db.grow_events
            : table === "diary_entries"
              ? db.diary_entries
              : db.plants;
        const wide = table === "plants" && db.ignorePlantFilters;
        const rows = source.filter(
          (row) => wide || call.filters.every(([column, value]) => row[column] === value),
        );
        return { data: rows, error: null };
      };
      const query = {
        select: (columns: string) => {
          call.columns = columns;
          return query;
        },
        eq: (column: string, value: unknown) => {
          call.filters.push([column, value]);
          return query;
        },
        order: () => query,
        limit: (count: number) => {
          call.limit = count;
          return run();
        },
      };
      return query;
    },
  },
}));

import {
  QUICKLOG_CORRECTION_PLANT_OPTIONS_LIMIT,
  fetchQuickLogCorrectionPlantOptions,
} from "@/lib/quickLogCorrectionPlantOptionService";

const TEST_GROW = "grow-qa-synth";
const REAL_GROW = "grow-real";

/** Entries. Each row carries the grow it was saved in. */
const EVENT_IN_TEST_GROW = "event-in-test-grow";
const EVENT_IN_REAL_GROW = "event-in-real-grow";
const EVENT_WITH_NO_GROW = "event-with-no-grow";
const DIARY_IN_TEST_GROW = "diary-in-test-grow";
const DIARY_IN_REAL_GROW = "diary-in-real-grow";

function seed() {
  db.grow_events = [
    // Saved in the test grow, on a plant that has since been rehomed to the real grow.
    { id: EVENT_IN_TEST_GROW, grow_id: TEST_GROW, tent_id: "tent-real", plant_id: "real-1" },
    { id: EVENT_IN_REAL_GROW, grow_id: REAL_GROW, tent_id: null, plant_id: null },
    { id: EVENT_WITH_NO_GROW, grow_id: null, tent_id: "tent-real", plant_id: "real-1" },
  ];
  db.diary_entries = [
    { id: DIARY_IN_TEST_GROW, grow_id: TEST_GROW, tent_id: null, plant_id: null },
    { id: DIARY_IN_REAL_GROW, grow_id: REAL_GROW, tent_id: "tent-real", plant_id: "real-2" },
  ];
  db.plants = [
    {
      id: "real-1",
      name: "Sour Diesel #1",
      grow_id: REAL_GROW,
      tent_id: "tent-real",
      is_archived: false,
    },
    {
      id: "real-2",
      name: "Blue Dream #2",
      grow_id: REAL_GROW,
      tent_id: "tent-real",
      is_archived: false,
    },
    {
      id: "synth-1",
      name: "QA-SYNTH Plant A",
      grow_id: TEST_GROW,
      tent_id: "tent-synth",
      is_archived: false,
    },
    {
      id: "synth-2",
      name: "QA-SYNTH Plant B",
      grow_id: TEST_GROW,
      tent_id: null,
      is_archived: false,
    },
    {
      id: "synth-old",
      name: "QA-SYNTH Archived",
      grow_id: TEST_GROW,
      tent_id: "tent-synth",
      is_archived: true,
    },
    {
      id: "legacy-in-synth-tent",
      name: "Legacy",
      grow_id: null,
      tent_id: "tent-synth",
      is_archived: false,
    },
    { id: "orphan", name: "Orphan", grow_id: null, tent_id: null, is_archived: false },
  ];
}

const ids = (options: Array<{ id: string }>) => options.map((option) => option.id);

describe("fetchQuickLogCorrectionPlantOptions", () => {
  beforeEach(() => {
    seed();
    db.calls = [];
    db.failTables = [];
    db.ignorePlantFilters = false;
  });

  it("reads the grow event's own row, then only that grow's active plants", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({ growEventId: EVENT_IN_REAL_GROW });
    expect(options).toEqual([
      { id: "real-2", name: "Blue Dream #2" },
      { id: "real-1", name: "Sour Diesel #1" },
    ]);
    expect(db.calls.map((call) => call.table)).toEqual(["grow_events", "plants"]);
    expect(db.calls[0].columns).toBe("id, grow_id");
    expect(db.calls[0].filters).toEqual([["id", EVENT_IN_REAL_GROW]]);
    expect(db.calls[0].limit).toBe(1);
    expect(db.calls[1].filters).toEqual([
      ["grow_id", REAL_GROW],
      ["is_archived", false],
    ]);
    expect(db.calls[1].limit).toBe(QUICKLOG_CORRECTION_PLANT_OPTIONS_LIMIT);
  });

  it("reads a diary entry's own row when the entry is a diary entry", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({ diaryEntryId: DIARY_IN_TEST_GROW });
    expect(ids(options)).toEqual(["synth-1", "synth-2"]);
    expect(db.calls.map((call) => call.table)).toEqual(["diary_entries", "plants"]);
    expect(db.calls[0].filters).toEqual([["id", DIARY_IN_TEST_GROW]]);
  });

  it("cross-grow isolation: a test-grow entry never gets real plants, and the reverse", async () => {
    expect(
      ids(await fetchQuickLogCorrectionPlantOptions({ diaryEntryId: DIARY_IN_TEST_GROW })),
    ).toEqual(["synth-1", "synth-2"]);
    expect(
      ids(await fetchQuickLogCorrectionPlantOptions({ diaryEntryId: DIARY_IN_REAL_GROW })),
    ).toEqual(["real-2", "real-1"]);
  });

  it("the entry's saved grow decides, not the tent or plant the entry points at now", async () => {
    // The row sits on a real-grow plant in a real-grow tent, but was saved in the test grow.
    const options = await fetchQuickLogCorrectionPlantOptions({ growEventId: EVENT_IN_TEST_GROW });
    expect(ids(options)).toEqual(["synth-1", "synth-2"]);
    expect(db.calls.map((call) => call.table)).toEqual(["grow_events", "plants"]);
  });

  it("a grow-level entry with no tent and no plant still gets its own grow's plants", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({ growEventId: EVENT_IN_REAL_GROW });
    expect(ids(options)).toEqual(["real-2", "real-1"]);
  });

  it("still offers only the entry's grow when the plant read comes back wider than asked", async () => {
    db.ignorePlantFilters = true;
    const options = await fetchQuickLogCorrectionPlantOptions({ diaryEntryId: DIARY_IN_TEST_GROW });
    expect(ids(options)).toEqual(["synth-1", "synth-2"]);
  });

  it("with both ids, the grow event's row decides and the diary entry is not read", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({
      growEventId: EVENT_IN_TEST_GROW,
      diaryEntryId: DIARY_IN_REAL_GROW,
    });
    expect(ids(options)).toEqual(["synth-1", "synth-2"]);
    expect(db.calls.map((call) => call.table)).toEqual(["grow_events", "plants"]);
  });

  it("with both ids and no grow event row, the diary entry's row decides", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({
      growEventId: "event-not-saved",
      diaryEntryId: DIARY_IN_REAL_GROW,
    });
    expect(ids(options)).toEqual(["real-2", "real-1"]);
    expect(db.calls.map((call) => call.table)).toEqual(["grow_events", "diary_entries", "plants"]);
  });

  it("an entry with no id gets no options and no read", async () => {
    expect(await fetchQuickLogCorrectionPlantOptions({})).toEqual([]);
    expect(await fetchQuickLogCorrectionPlantOptions(null)).toEqual([]);
    expect(await fetchQuickLogCorrectionPlantOptions(undefined)).toEqual([]);
    expect(
      await fetchQuickLogCorrectionPlantOptions({ growEventId: " ", diaryEntryId: "" }),
    ).toEqual([]);
    expect(db.calls).toHaveLength(0);
  });

  it("an entry whose row cannot be found gets no options and no plant read", async () => {
    expect(await fetchQuickLogCorrectionPlantOptions({ growEventId: "event-unknown" })).toEqual([]);
    expect(await fetchQuickLogCorrectionPlantOptions({ diaryEntryId: "diary-unknown" })).toEqual(
      [],
    );
    expect(db.calls.map((call) => call.table)).toEqual(["grow_events", "diary_entries"]);
  });

  it("an entry saved with no grow gets no options: its tent and plant are not used to guess", async () => {
    expect(await fetchQuickLogCorrectionPlantOptions({ growEventId: EVENT_WITH_NO_GROW })).toEqual(
      [],
    );
    expect(db.calls.map((call) => call.table)).toEqual(["grow_events"]);
  });

  it("a found row with no grow is final: the diary entry is not used as a second guess", async () => {
    expect(
      await fetchQuickLogCorrectionPlantOptions({
        growEventId: EVENT_WITH_NO_GROW,
        diaryEntryId: DIARY_IN_REAL_GROW,
      }),
    ).toEqual([]);
    expect(db.calls.map((call) => call.table)).toEqual(["grow_events"]);
  });

  it("fails closed when the entry read fails, without trying another route", async () => {
    db.failTables = ["grow_events"];
    expect(
      await fetchQuickLogCorrectionPlantOptions({
        growEventId: EVENT_IN_TEST_GROW,
        diaryEntryId: DIARY_IN_TEST_GROW,
      }),
    ).toEqual([]);
    expect(db.calls.map((call) => call.table)).toEqual(["grow_events"]);
  });

  it("fails closed when the plant list read fails", async () => {
    db.failTables = ["plants"];
    expect(await fetchQuickLogCorrectionPlantOptions({ growEventId: EVENT_IN_TEST_GROW })).toEqual(
      [],
    );
  });

  it("never sends an owner or user id from the client", async () => {
    await fetchQuickLogCorrectionPlantOptions({ growEventId: EVENT_IN_TEST_GROW });
    await fetchQuickLogCorrectionPlantOptions({ diaryEntryId: DIARY_IN_REAL_GROW });
    const columns = new Set(db.calls.flatMap((call) => call.filters.map(([column]) => column)));
    expect([...columns].sort()).toEqual(["grow_id", "id", "is_archived"]);
  });
});
