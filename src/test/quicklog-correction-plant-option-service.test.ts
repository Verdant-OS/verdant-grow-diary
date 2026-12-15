/**
 * Read path for the Correct dialog's Plant picker: which rows it asks for, how
 * it finds the entry's own grow, and that it fails closed.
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
  tents: [] as Record<string, unknown>[],
  plants: [] as Record<string, unknown>[],
  calls: [] as Array<{
    table: string;
    columns: string;
    filters: Array<[string, unknown]>;
    limit: number | null;
  }>,
  failTables: [] as string[],
  /** Simulates a read that came back wider than the filters asked for. */
  ignoreFilters: false,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const call: RecordedCall = { table, columns: "", filters: [], limit: null };
      db.calls.push(call);
      const run = async () => {
        if (db.failTables.includes(table)) return { data: null, error: { message: "read failed" } };
        const source: Row[] = table === "tents" ? db.tents : db.plants;
        const rows = source.filter(
          (row) =>
            db.ignoreFilters || call.filters.every(([column, value]) => row[column] === value),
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

function seed() {
  db.tents = [
    { id: "tent-synth", grow_id: TEST_GROW },
    { id: "tent-real", grow_id: REAL_GROW },
    { id: "tent-no-grow", grow_id: null },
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
    db.ignoreFilters = false;
  });

  it("reads only the entry's grow when the entry carries its grow id", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({ growId: TEST_GROW });
    expect(options).toEqual([
      { id: "synth-1", name: "QA-SYNTH Plant A" },
      { id: "synth-2", name: "QA-SYNTH Plant B" },
    ]);
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0].table).toBe("plants");
    expect(db.calls[0].filters).toEqual([
      ["grow_id", TEST_GROW],
      ["is_archived", false],
    ]);
    expect(db.calls[0].limit).toBe(QUICKLOG_CORRECTION_PLANT_OPTIONS_LIMIT);
  });

  it("trusts the entry's own grow id and does no lookups when grow, tent and plant are all given", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({
      growId: TEST_GROW,
      tentId: "tent-real",
      currentPlantId: "real-1",
    });
    expect(ids(options)).toEqual(["synth-1", "synth-2"]);
    expect(db.calls.map((call) => call.table)).toEqual(["plants"]);
  });

  it("cross-grow isolation: a test-grow entry never gets real plants, and the reverse", async () => {
    expect(ids(await fetchQuickLogCorrectionPlantOptions({ growId: TEST_GROW }))).toEqual([
      "synth-1",
      "synth-2",
    ]);
    expect(ids(await fetchQuickLogCorrectionPlantOptions({ growId: REAL_GROW }))).toEqual([
      "real-2",
      "real-1",
    ]);
  });

  it("still offers only the entry's grow when the read comes back wider than asked", async () => {
    db.ignoreFilters = true;
    const options = await fetchQuickLogCorrectionPlantOptions({ growId: TEST_GROW });
    expect(ids(options)).toEqual(["synth-1", "synth-2"]);
  });

  it("finds the grow from the entry's tent when the entry has no grow id", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({
      tentId: "tent-synth",
      currentPlantId: "synth-1",
    });
    expect(ids(options)).toEqual(["synth-1", "synth-2"]);
    expect(db.calls.map((call) => call.table)).toEqual(["tents", "plants"]);
    expect(db.calls[0].filters).toEqual([["id", "tent-synth"]]);
  });

  it("finds the grow from the plant the entry is on when there is no grow id or tent", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({ currentPlantId: "real-1" });
    expect(ids(options)).toEqual(["real-2", "real-1"]);
    expect(db.calls.map((call) => call.table)).toEqual(["plants", "plants"]);
    expect(db.calls[0].filters).toEqual([["id", "real-1"]]);
  });

  it("uses the tent's grow for an older plant that has a tent but no grow of its own", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({
      currentPlantId: "legacy-in-synth-tent",
    });
    expect(ids(options)).toEqual(["synth-1", "synth-2"]);
    expect(ids(options)).not.toContain("legacy-in-synth-tent");
  });

  it("falls through to the current plant when the entry's tent has no grow", async () => {
    const options = await fetchQuickLogCorrectionPlantOptions({
      tentId: "tent-no-grow",
      currentPlantId: "real-2",
    });
    expect(ids(options)).toEqual(["real-2", "real-1"]);
  });

  it("an entry with no grow, tent or plant gets no options and no read", async () => {
    expect(await fetchQuickLogCorrectionPlantOptions({})).toEqual([]);
    expect(await fetchQuickLogCorrectionPlantOptions(null)).toEqual([]);
    expect(await fetchQuickLogCorrectionPlantOptions(undefined)).toEqual([]);
    expect(
      await fetchQuickLogCorrectionPlantOptions({ growId: " ", tentId: "", currentPlantId: null }),
    ).toEqual([]);
    expect(db.calls).toHaveLength(0);
  });

  it("gets no options when the grow cannot be found", async () => {
    expect(await fetchQuickLogCorrectionPlantOptions({ tentId: "tent-unknown" })).toEqual([]);
    expect(await fetchQuickLogCorrectionPlantOptions({ currentPlantId: "plant-unknown" })).toEqual(
      [],
    );
    expect(await fetchQuickLogCorrectionPlantOptions({ currentPlantId: "orphan" })).toEqual([]);
    expect(await fetchQuickLogCorrectionPlantOptions({ tentId: "tent-no-grow" })).toEqual([]);
    expect(db.calls.every((call) => !call.filters.some(([column]) => column === "grow_id"))).toBe(
      true,
    );
  });

  it("fails closed when the plant list read fails", async () => {
    db.failTables = ["plants"];
    expect(await fetchQuickLogCorrectionPlantOptions({ growId: TEST_GROW })).toEqual([]);
  });

  it("fails closed when the tent lookup fails, without guessing from the plant", async () => {
    db.failTables = ["tents"];
    expect(
      await fetchQuickLogCorrectionPlantOptions({ tentId: "tent-synth", currentPlantId: "real-1" }),
    ).toEqual([]);
    expect(db.calls.map((call) => call.table)).toEqual(["tents"]);
  });

  it("never sends an owner or user id from the client", async () => {
    await fetchQuickLogCorrectionPlantOptions({ growId: TEST_GROW });
    await fetchQuickLogCorrectionPlantOptions({ tentId: "tent-synth" });
    await fetchQuickLogCorrectionPlantOptions({ currentPlantId: "legacy-in-synth-tent" });
    const columns = new Set(db.calls.flatMap((call) => call.filters.map(([column]) => column)));
    expect([...columns].sort()).toEqual(["grow_id", "id", "is_archived"]);
  });
});
