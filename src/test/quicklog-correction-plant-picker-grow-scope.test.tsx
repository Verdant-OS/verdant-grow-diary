/**
 * Mounted "Correct this Quick Log entry" dialog: the Plant picker offers plants
 * from the corrected entry's own grow only.
 *
 * Regression (2026-12-14 QA run, QA-SYNTH grow): the picker listed every active
 * plant on the account, so a test-grow entry could be moved onto a real plant.
 *
 * Review findings on PR #3258: the grow the screen passes is not the entry's
 * grow (the Timeline passes the ACTIVE grow for an entry whose loaded shape has
 * no grow; history panels pass none). The picker reads the entry's own row.
 *
 * The Supabase client is an in-memory fake that honors `.eq()` filters, so an
 * unscoped read returns every plant, as the real table would for its owner.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
  grow_events: [] as Record<string, unknown>[],
  diary_entries: [] as Record<string, unknown>[],
  plants: [] as Record<string, unknown>[],
  reads: [] as string[],
  rpc: vi.fn(async () => ({
    data: {
      ok: true,
      revision_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      revision_no: 2,
      grow_event_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      diary_entry_ids: [],
    },
    error: null,
  })),
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "owner-a" } }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: db.rpc,
    from: (table: string) => {
      const filters: Array<[string, unknown]> = [];
      db.reads.push(table);
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => {
          filters.push([column, value]);
          return query;
        },
        order: () => query,
        limit: async () => {
          const source: Row[] =
            table === "grow_events"
              ? db.grow_events
              : table === "diary_entries"
                ? db.diary_entries
                : db.plants;
          return {
            data: source.filter((row) => filters.every(([column, value]) => row[column] === value)),
            error: null,
          };
        },
      };
      return query;
    },
  },
}));

import QuickLogEntryIntegrityControls from "@/components/QuickLogEntryIntegrityControls";

const TEST_GROW = "grow-qa-synth";
const REAL_GROW = "grow-real";
const KEEP_CURRENT = "Keep current plant";

/** Entries. Each row carries the grow it was saved in. */
const EVENT_IN_TEST_GROW = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const EVENT_IN_REAL_GROW = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const DIARY_IN_TEST_GROW = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const DIARY_IN_REAL_GROW = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const EVENT_NOT_SAVED = "ffffffff-ffff-4fff-8fff-ffffffffffff";

function seed() {
  db.grow_events = [
    { id: EVENT_IN_TEST_GROW, grow_id: TEST_GROW, tent_id: "tent-synth", plant_id: "synth-1" },
    // A grow-level entry: no tent, no plant.
    { id: EVENT_IN_REAL_GROW, grow_id: REAL_GROW, tent_id: null, plant_id: null },
  ];
  db.diary_entries = [
    { id: DIARY_IN_TEST_GROW, grow_id: TEST_GROW, tent_id: null, plant_id: null },
    { id: DIARY_IN_REAL_GROW, grow_id: REAL_GROW, tent_id: "tent-real", plant_id: "real-1" },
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
      tent_id: "tent-synth",
      is_archived: false,
    },
    {
      id: "synth-old",
      name: "QA-SYNTH Archived",
      grow_id: TEST_GROW,
      tent_id: "tent-synth",
      is_archived: true,
    },
  ];
}

const SYNTH_ONLY = [KEEP_CURRENT, "QA-SYNTH Plant A", "QA-SYNTH Plant B"];
const REAL_ONLY = [KEEP_CURRENT, "Blue Dream #2", "Sour Diesel #1"];

function newClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function mountControls(props: Record<string, unknown>, client: QueryClient = newClient()) {
  return render(
    <QueryClientProvider client={client}>
      <QuickLogEntryIntegrityControls
        handle={{ growEventId: EVENT_IN_TEST_GROW }}
        currentNote="watered"
        {...props}
      />
    </QueryClientProvider>,
  );
}

function openCorrectDialog(props: Record<string, unknown>, client: QueryClient = newClient()) {
  const view = mountControls(props, client);
  fireEvent.click(screen.getByTestId("quicklog-entry-correct-button"));
  return view;
}

function offeredPlants(): string[] {
  const select = screen.getByTestId("quicklog-correct-plant-select") as HTMLSelectElement;
  return Array.from(select.querySelectorAll("option")).map((option) => option.textContent ?? "");
}

describe("Correct dialog Plant picker scope", () => {
  beforeEach(() => {
    cleanup();
    seed();
    db.reads = [];
    db.rpc.mockClear();
  });

  it("a test-grow entry is offered that grow's plants and no real plants (the reported bug)", async () => {
    openCorrectDialog({
      handle: { growEventId: EVENT_IN_TEST_GROW },
      currentPlantId: "synth-1",
      plantId: "synth-1",
      tentId: "tent-synth",
      growId: TEST_GROW,
    });
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant B"));
    expect(offeredPlants()).toEqual(SYNTH_ONLY);
    expect(offeredPlants()).not.toContain("Sour Diesel #1");
    expect(offeredPlants()).not.toContain("Blue Dream #2");
    expect(offeredPlants()).not.toContain("QA-SYNTH Archived");
  });

  it("a real-grow entry is offered that grow's plants and no test plants", async () => {
    openCorrectDialog({
      handle: { diaryEntryId: DIARY_IN_REAL_GROW },
      currentPlantId: "real-1",
      plantId: "real-1",
      tentId: "tent-real",
      growId: REAL_GROW,
    });
    await waitFor(() => expect(offeredPlants()).toContain("Sour Diesel #1"));
    expect(offeredPlants()).toEqual(REAL_ONLY);
  });

  it("Timeline detail passes the ACTIVE grow for an entry saved in another grow: the entry's own grow still decides", async () => {
    // Review finding (P1): an entry saved in the test grow, opened by permalink
    // while the real grow is active. The screen passes the real grow.
    openCorrectDialog({ handle: { diaryEntryId: DIARY_IN_TEST_GROW }, growId: REAL_GROW });
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual(SYNTH_ONLY);
    expect(offeredPlants()).not.toContain("Sour Diesel #1");
    expect(offeredPlants()).not.toContain("Blue Dream #2");
  });

  it("the reverse: a real-grow entry opened while the test grow is active is offered real plants only", async () => {
    openCorrectDialog({ handle: { growEventId: EVENT_IN_REAL_GROW }, growId: TEST_GROW });
    await waitFor(() => expect(offeredPlants()).toContain("Sour Diesel #1"));
    expect(offeredPlants()).toEqual(REAL_ONLY);
  });

  it("history panels pass plant and tent but no grow: the entry's own grow scopes the picker", async () => {
    openCorrectDialog({
      handle: { growEventId: EVENT_IN_TEST_GROW },
      currentPlantId: "synth-2",
      plantId: "synth-2",
      tentId: "tent-synth",
    });
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual(SYNTH_ONLY);
  });

  it("a grow-level entry with no plant, tent or grow passed in still gets its own grow's plants", async () => {
    openCorrectDialog({ handle: { growEventId: EVENT_IN_REAL_GROW } });
    await waitFor(() => expect(offeredPlants()).toContain("Sour Diesel #1"));
    expect(offeredPlants()).toEqual(REAL_ONLY);
  });

  it("an entry whose plant now sits in another grow is still offered its own grow's plants", async () => {
    // The screen passes the plant and tent the entry points at today (real grow).
    openCorrectDialog({
      handle: { growEventId: EVENT_IN_TEST_GROW },
      currentPlantId: "real-1",
      plantId: "real-1",
      tentId: "tent-real",
    });
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual(SYNTH_ONLY);
    expect(offeredPlants()).not.toContain("Sour Diesel #1");
  });

  it("an entry whose own row cannot be read is offered no plants, whatever the screen passes", async () => {
    openCorrectDialog({
      handle: { growEventId: EVENT_NOT_SAVED },
      currentPlantId: "real-1",
      plantId: "real-1",
      tentId: "tent-real",
      growId: REAL_GROW,
    });
    await waitFor(() => expect(db.reads).toContain("grow_events"));
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(offeredPlants()).toEqual([KEEP_CURRENT]);
    expect(db.reads).not.toContain("plants");
  });

  it("reads nothing until the Correct dialog is opened", async () => {
    mountControls({ handle: { growEventId: EVENT_IN_TEST_GROW }, growId: TEST_GROW });
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(db.reads).toEqual([]);
  });

  it("one entry's list is not reused for an entry in another grow (shared cache)", async () => {
    const client = newClient();
    const first = openCorrectDialog(
      { handle: { diaryEntryId: DIARY_IN_REAL_GROW }, growId: REAL_GROW },
      client,
    );
    await waitFor(() => expect(offeredPlants()).toContain("Sour Diesel #1"));
    first.unmount();

    // Same screen grow passed in, another entry: the cached real-grow list must not show.
    openCorrectDialog({ handle: { diaryEntryId: DIARY_IN_TEST_GROW }, growId: REAL_GROW }, client);
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual(SYNTH_ONLY);
  });

  it("reopening Correct reads again: a plant that left the grow since the last opening is not offered", async () => {
    // Review finding on PR #3258: no plant-move path refreshes this list.
    const client = newClient();
    const first = openCorrectDialog({ handle: { growEventId: EVENT_IN_TEST_GROW } }, client);
    await waitFor(() => expect(offeredPlants()).toEqual(SYNTH_ONLY));
    first.unmount();

    // Plant B is rehomed to the real grow between the two openings.
    db.plants = db.plants.map((plant) =>
      plant.id === "synth-2" ? { ...plant, grow_id: REAL_GROW, tent_id: "tent-real" } : plant,
    );
    db.reads = [];

    openCorrectDialog({ handle: { growEventId: EVENT_IN_TEST_GROW } }, client);
    // The earlier list is withheld while the new read is under way.
    expect(offeredPlants()).toEqual([KEEP_CURRENT]);
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual([KEEP_CURRENT, "QA-SYNTH Plant A"]);
    expect(db.reads).toEqual(["grow_events", "plants"]);
  });

  it("closing and reopening the same dialog reads again and never shows the earlier list meanwhile", async () => {
    openCorrectDialog({ handle: { growEventId: EVENT_IN_TEST_GROW } });
    await waitFor(() => expect(offeredPlants()).toEqual(SYNTH_ONLY));
    fireEvent.keyDown(screen.getByTestId("quicklog-correct-plant-select"), {
      key: "Escape",
      code: "Escape",
    });
    await waitFor(() => expect(screen.queryByTestId("quicklog-correct-plant-select")).toBeNull());

    db.plants = db.plants.map((plant) =>
      plant.id === "synth-2" ? { ...plant, grow_id: REAL_GROW, tent_id: "tent-real" } : plant,
    );
    db.reads = [];

    fireEvent.click(screen.getByTestId("quicklog-entry-correct-button"));
    expect(offeredPlants()).not.toContain("QA-SYNTH Plant B");
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual([KEEP_CURRENT, "QA-SYNTH Plant A"]);
    expect(db.reads).toEqual(["grow_events", "plants"]);
  });

  it("the list is read once per opening: coming back to the window does not change it under the grower", async () => {
    openCorrectDialog({ handle: { growEventId: EVENT_IN_TEST_GROW } });
    await waitFor(() => expect(offeredPlants()).toEqual(SYNTH_ONLY));
    db.reads = [];
    try {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(db.reads).toEqual([]);
      expect(offeredPlants()).toEqual(SYNTH_ONLY);
    } finally {
      focusManager.setFocused(undefined);
    }
  });

  it("still moves the entry to a plant picked from the same grow", async () => {
    openCorrectDialog({
      handle: { growEventId: EVENT_IN_TEST_GROW },
      currentPlantId: "synth-1",
      plantId: "synth-1",
      tentId: "tent-synth",
      growId: TEST_GROW,
    });
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant B"));
    fireEvent.click(screen.getByTestId("quicklog-correct-reason-wrong_plant"));
    fireEvent.change(screen.getByTestId("quicklog-correct-plant-select"), {
      target: { value: "synth-2" },
    });
    fireEvent.click(screen.getByTestId("quicklog-correct-save"));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledTimes(1));
    const call = db.rpc.mock.calls.at(-1) as unknown as
      [string, { p_changes?: Record<string, unknown> }] | undefined;
    expect(call?.[1]?.p_changes).toEqual(
      expect.objectContaining({ target_type: "plant", target_id: "synth-2" }),
    );
  });
});
