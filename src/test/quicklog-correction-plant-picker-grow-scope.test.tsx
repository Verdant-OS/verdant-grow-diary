/**
 * Mounted "Correct this Quick Log entry" dialog: the Plant picker offers plants
 * from the corrected entry's own grow only.
 *
 * Regression (2026-12-14 QA run, QA-SYNTH grow): the picker listed every active
 * plant on the account, so a test-grow entry could be moved onto a real plant.
 *
 * The Supabase client is an in-memory fake that honors `.eq()` filters, so an
 * unscoped read returns every plant, as the real table would for its owner.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
  tents: [] as Record<string, unknown>[],
  plants: [] as Record<string, unknown>[],
  reads: [] as string[],
  rpc: vi.fn(async () => ({
    data: {
      ok: true,
      revision_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      revision_no: 2,
      grow_event_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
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
          const source: Row[] = table === "tents" ? db.tents : db.plants;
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

function seed() {
  db.tents = [
    { id: "tent-synth", grow_id: TEST_GROW },
    { id: "tent-real", grow_id: REAL_GROW },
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

function newClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function openCorrectDialog(props: Record<string, unknown>, client: QueryClient = newClient()) {
  const view = render(
    <QueryClientProvider client={client}>
      <QuickLogEntryIntegrityControls
        handle={{ growEventId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }}
        currentNote="watered"
        {...props}
      />
    </QueryClientProvider>,
  );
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
      currentPlantId: "synth-1",
      plantId: "synth-1",
      tentId: "tent-synth",
      growId: TEST_GROW,
    });
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant B"));
    expect(offeredPlants()).toEqual([KEEP_CURRENT, "QA-SYNTH Plant A", "QA-SYNTH Plant B"]);
    expect(offeredPlants()).not.toContain("Sour Diesel #1");
    expect(offeredPlants()).not.toContain("Blue Dream #2");
    expect(offeredPlants()).not.toContain("QA-SYNTH Archived");
  });

  it("a real-grow entry is offered that grow's plants and no test plants", async () => {
    openCorrectDialog({
      currentPlantId: "real-1",
      plantId: "real-1",
      tentId: "tent-real",
      growId: REAL_GROW,
    });
    await waitFor(() => expect(offeredPlants()).toContain("Sour Diesel #1"));
    expect(offeredPlants()).toEqual([KEEP_CURRENT, "Blue Dream #2", "Sour Diesel #1"]);
  });

  it("history panels pass plant and tent but no grow: the tent still scopes the picker", async () => {
    openCorrectDialog({ currentPlantId: "synth-2", plantId: "synth-2", tentId: "tent-synth" });
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual([KEEP_CURRENT, "QA-SYNTH Plant A", "QA-SYNTH Plant B"]);
  });

  it("an entry that only knows its grow is offered that grow's plants", async () => {
    openCorrectDialog({ growId: TEST_GROW });
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual([KEEP_CURRENT, "QA-SYNTH Plant A", "QA-SYNTH Plant B"]);
  });

  it("an entry that only knows its tent is offered the plants of that tent's grow", async () => {
    openCorrectDialog({ tentId: "tent-real" });
    await waitFor(() => expect(offeredPlants()).toContain("Sour Diesel #1"));
    expect(offeredPlants()).toEqual([KEEP_CURRENT, "Blue Dream #2", "Sour Diesel #1"]);
  });

  it("the entry's own grow decides, even when the entry sits on another grow's plant", async () => {
    openCorrectDialog({ currentPlantId: "real-1", plantId: "real-1", growId: TEST_GROW });
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual([KEEP_CURRENT, "QA-SYNTH Plant A", "QA-SYNTH Plant B"]);
    expect(offeredPlants()).not.toContain("Sour Diesel #1");
  });

  it("an entry with no grow, tent or plant is offered no plants and reads nothing", async () => {
    openCorrectDialog({});
    expect(offeredPlants()).toEqual([KEEP_CURRENT]);
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(offeredPlants()).toEqual([KEEP_CURRENT]);
    expect(db.reads).toEqual([]);
  });

  it("one entry's list is not reused for an entry in another grow (shared cache)", async () => {
    const client = newClient();
    const first = openCorrectDialog(
      { currentPlantId: "real-1", plantId: "real-1", tentId: "tent-real", growId: REAL_GROW },
      client,
    );
    await waitFor(() => expect(offeredPlants()).toContain("Sour Diesel #1"));
    first.unmount();

    openCorrectDialog(
      { currentPlantId: "synth-1", plantId: "synth-1", tentId: "tent-synth", growId: TEST_GROW },
      client,
    );
    await waitFor(() => expect(offeredPlants()).toContain("QA-SYNTH Plant A"));
    expect(offeredPlants()).toEqual([KEEP_CURRENT, "QA-SYNTH Plant A", "QA-SYNTH Plant B"]);
  });

  it("still moves the entry to a plant picked from the same grow", async () => {
    openCorrectDialog({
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
