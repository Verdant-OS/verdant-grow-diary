/**
 * "Repeat last watering" must follow the watering that was just saved.
 *
 * The sheet stays open across a save, and both watering lists it reads are
 * cached for 30 seconds. Without a refresh, "Log another" offered (and could
 * save) the amount from before the save, and a first watering offered nothing.
 *
 * The real hooks and the real QueryClient run here. Only the network is
 * replaced: reads return a snapshot of `db.waterings` taken when the read
 * starts, as a server would. All rows are synthetic.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import {
  applyQuickLogV2Refresh,
  buildQuickLogV2RefreshQueryKeys,
  type QuickLogV2RefreshClient,
} from "@/lib/quickLogV2RefreshRules";
import {
  parseQuickLogObservationDraft,
  QUICK_LOG_OBSERVATION_DRAFT_FORM_ID,
} from "@/lib/quickLogObservationDraftRules";
import { readBrowserSessionFormDraft } from "@/lib/sessionFormDraftStore";
import {
  clearLocalStorageForTest,
  setLocalStorageItemForTest,
} from "./helpers/localStorageTestHelper";

const OWNER = "11111111-1111-4111-8111-111111111111";
const GROW = "66666666-6666-4666-8666-666666666666";
const TENT = "55555555-5555-4555-8555-555555555555";
const PLANT = "33333333-3333-4333-8333-333333333333";
const PLANT_KEY = ["quicklog_v2_water_volume_defaults", PLANT];
const TENT_KEY = ["quicklog_v2_whole_tent_waterings", TENT];

interface WateringRow {
  id: string;
  grow_id: string;
  plant_id: string | null;
  tent_id: string;
  event_type: "watering";
  occurred_at: string;
  note: null;
  source: "manual";
  is_deleted: false;
  watering_events: { volume_ml: number };
}

const { wateringWriterMock, db } = vi.hoisted(() => ({
  wateringWriterMock: vi.fn(),
  db: {
    waterings: [] as unknown[],
    /** Number of watering-list reads started. */
    reads: 0,
    /** Reads that start while this is set wait for it, keeping their snapshot. */
    gate: null as Promise<void> | null,
    failReads: false,
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: OWNER } }) }));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    isLoading: false,
    isError: false,
    data: [{ id: PLANT, name: "Plant 1", grow_id: GROW, tent_id: TENT, stage: "flowering" }],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({
    isLoading: false,
    isError: false,
    data: [{ id: TENT, name: "Tent 1", grow_id: GROW, archived_at: null }],
  }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: GROW, name: "Synthetic grow", archived_at: null, stage: "flower" }],
  }),
}));
vi.mock("@/lib/writeQuickLogWateringTypedEvent", () => ({
  writeQuickLogWateringTypedEvent: (...args: unknown[]) => wateringWriterMock(...args),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn(),
    from: (table: string) => {
      const where: Record<string, unknown> = {};
      const chain: Record<string, unknown> = {};
      for (const method of ["select", "in", "order", "limit", "gte", "neq"]) {
        chain[method] = () => chain;
      }
      for (const method of ["eq", "is"]) {
        chain[method] = (column: string, value: unknown) => {
          where[column] = value;
          return chain;
        };
      }
      const run = async () => {
        if (table !== "grow_events" || where.event_type !== "watering") {
          return { data: [], error: null };
        }
        db.reads += 1;
        const snapshot = (db.waterings as WateringRow[]).filter(
          (row) =>
            (!("plant_id" in where) || row.plant_id === where.plant_id) &&
            (!("tent_id" in where) || row.tent_id === where.tent_id),
        );
        const fails = db.failReads;
        if (db.gate) await db.gate;
        return fails
          ? { data: null, error: { message: "synthetic read failure" } }
          : { data: snapshot, error: null };
      };
      chain.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        run().then(resolve, reject);
      return chain;
    },
  },
}));

type Target = "plant" | "tent";

function watering(target: Target, ml: number, occurredAt: string): WateringRow {
  return {
    id: `watering-${db.waterings.length + 1}`,
    grow_id: GROW,
    plant_id: target === "plant" ? PLANT : null,
    tent_id: TENT,
    event_type: "watering",
    occurred_at: occurredAt,
    note: null,
    source: "manual",
    is_deleted: false,
    watering_events: { volume_ml: ml },
  };
}

function holdReads(): () => Promise<void> {
  let open: () => void = () => undefined;
  db.gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  return async () => {
    db.gate = null;
    await act(async () => {
      open();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  };
}

function renderSheet(target: Target) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet
        open
        onOpenChange={() => undefined}
        defaultTargetKey={target === "plant" ? `plant:${PLANT}` : `tent:${TENT}`}
        defaultAction="water"
      />
    </QueryClientProvider>,
  );
  return client;
}

const repeatButton = () => screen.queryByTestId("qlv2-repeat-last-watering");
const volumeField = () => screen.getByLabelText("Volume (ml)") as HTMLInputElement;
const savedVolumes = () =>
  wateringWriterMock.mock.calls.map(([payload]) => (payload as { volume_ml: number }).volume_ml);

async function expectOffer(ml: number) {
  await waitFor(() => expect(repeatButton()).toHaveTextContent(`Repeat last watering, ${ml} ml`));
}

async function saveVolume(ml: number) {
  fireEvent.change(volumeField(), { target: { value: String(ml) } });
  fireEvent.click(screen.getByTestId("qlv2-save"));
  await screen.findByTestId("qlv2-post-save");
}

function logAnother() {
  fireEvent.click(screen.getByTestId("quick-log-post-save-another"));
}

const originalLocks = Object.getOwnPropertyDescriptor(window.navigator, "locks");

beforeEach(() => {
  db.waterings = [];
  db.reads = 0;
  db.gate = null;
  db.failReads = false;
  window.sessionStorage.clear();
  clearLocalStorageForTest();
  setLocalStorageItemForTest("verdant:waterVolumeEntryUnit", "ml");
  Object.defineProperty(window.navigator, "locks", {
    configurable: true,
    value: { request: (_name: string, _options: unknown, cb: () => unknown) => cb() },
  });
  wateringWriterMock.mockReset();
  wateringWriterMock.mockImplementation(
    async (payload: { plant_id?: string | null; volume_ml: number }) => {
      const row = watering(
        payload.plant_id ? "plant" : "tent",
        payload.volume_ml,
        new Date().toISOString(),
      );
      db.waterings = [row, ...db.waterings];
      return { ok: true, eventId: row.id, reused: false };
    },
  );
});

afterEach(() => {
  cleanup();
  if (originalLocks) Object.defineProperty(window.navigator, "locks", originalLocks);
  else Reflect.deleteProperty(window.navigator, "locks");
});

describe.each<Target>(["plant", "tent"])("Repeat last watering after a %s save", (target) => {
  it("offers and saves the amount that was just logged, not the one before it", async () => {
    db.waterings = [watering(target, 1500, "2026-12-12T12:00:00.000Z")];
    renderSheet(target);
    await expectOffer(1500);

    await saveVolume(750);
    logAnother();
    await expectOffer(750);

    fireEvent.click(repeatButton()!);
    await waitFor(() => expect(savedVolumes()).toEqual([750, 750]));
  });

  it("offers the first watering once it is saved", async () => {
    renderSheet(target);
    await waitFor(() => expect(db.reads).toBeGreaterThan(0));
    expect(repeatButton()).not.toBeInTheDocument();

    await saveVolume(500);
    logAnother();
    await expectOffer(500);
  });

  it("offers nothing outdated when Log another is tapped before the refresh finishes", async () => {
    db.waterings = [watering(target, 1500, "2026-12-12T12:00:00.000Z")];
    renderSheet(target);
    await expectOffer(1500);

    const release = holdReads();
    await saveVolume(750);
    logAnother();
    await waitFor(() => expect(screen.queryByTestId("qlv2-post-save")).not.toBeInTheDocument());
    expect(repeatButton()).not.toBeInTheDocument();
    expect(volumeField().value).toBe("");

    await release();
    await expectOffer(750);
    expect(volumeField().value).toBe(target === "plant" ? "750" : "");
  });

  it("offers nothing outdated when the refresh fails", async () => {
    db.waterings = [watering(target, 1500, "2026-12-12T12:00:00.000Z")];
    renderSheet(target);
    await expectOffer(1500);

    const readsBeforeSave = db.reads;
    db.failReads = true;
    await saveVolume(750);
    logAnother();
    await waitFor(() => expect(db.reads).toBeGreaterThan(readsBeforeSave));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(repeatButton()).not.toBeInTheDocument();
    expect(volumeField().value).toBe("");
  });

  it("ignores a first read that started before the save and answers after it", async () => {
    db.waterings = [watering(target, 1500, "2026-12-12T12:00:00.000Z")];
    const releaseOldRead = holdReads();
    renderSheet(target);
    await waitFor(() => expect(db.reads).toBeGreaterThan(0));
    db.gate = null;

    await saveVolume(750);
    logAnother();
    await releaseOldRead();
    await expectOffer(750);
  });

  it("keeps offering the last saved amount, with no new read, when a save fails", async () => {
    db.waterings = [watering(target, 1500, "2026-12-12T12:00:00.000Z")];
    renderSheet(target);
    await expectOffer(1500);
    const readsBeforeSave = db.reads;

    wateringWriterMock.mockResolvedValueOnce({ ok: false, reason: "rpc:invalid_typed_payload" });
    fireEvent.change(volumeField(), { target: { value: "750" } });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    expect(await screen.findByTestId("qlv2-error")).toBeInTheDocument();
    expect(screen.queryByTestId("qlv2-post-save")).not.toBeInTheDocument();

    expect(repeatButton()).toHaveTextContent("Repeat last watering, 1500 ml");
    expect(db.reads).toBe(readsBeforeSave);
  });
});

describe("Repeat last watering refresh: side effects", () => {
  it("leaves no unsaved draft behind when a prefilled amount is saved unchanged", async () => {
    db.waterings = [watering("plant", 1500, "2026-12-12T12:00:00.000Z")];
    renderSheet("plant");
    await waitFor(() => expect(volumeField().value).toBe("1500"));

    fireEvent.click(screen.getByTestId("qlv2-save"));
    await screen.findByTestId("qlv2-post-save");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(
      readBrowserSessionFormDraft(
        OWNER,
        QUICK_LOG_OBSERVATION_DRAFT_FORM_ID,
        parseQuickLogObservationDraft,
      ),
    ).toBeNull();
  });
});

describe("Repeat last watering refresh: scope", () => {
  const plantScope = { targetType: "plant", targetId: PLANT, tentId: TENT } as const;
  const tentScope = { targetType: "tent", targetId: TENT, tentId: TENT } as const;
  const otherPlantKey = ["quicklog_v2_water_volume_defaults", "plant-other"];
  const otherTentKey = ["quicklog_v2_whole_tent_waterings", "tent-other"];

  function seededClient(): QueryClient {
    const client = new QueryClient();
    for (const key of [PLANT_KEY, TENT_KEY, otherPlantKey, otherTentKey]) {
      client.setQueryData(key, ["cached"]);
    }
    return client;
  }

  it("drops only the saved plant's list on a plant save", () => {
    const client = seededClient();
    applyQuickLogV2Refresh(client, plantScope);
    expect(client.getQueryData(PLANT_KEY)).toBeUndefined();
    for (const key of [TENT_KEY, otherPlantKey, otherTentKey]) {
      expect(client.getQueryData(key)).toEqual(["cached"]);
      expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    }
  });

  it("drops only the saved tent's whole-tent list on a tent save", () => {
    const client = seededClient();
    applyQuickLogV2Refresh(client, tentScope);
    expect(client.getQueryData(TENT_KEY)).toBeUndefined();
    for (const key of [PLANT_KEY, otherPlantKey, otherTentKey]) {
      expect(client.getQueryData(key)).toEqual(["cached"]);
      expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    }
  });

  it("names no watering list when the saved target is unknown", () => {
    const heads = buildQuickLogV2RefreshQueryKeys({
      targetType: "tent",
      targetId: "",
      tentId: null,
    }).map((key) => key[0]);
    expect(heads).not.toContain("quicklog_v2_water_volume_defaults");
    expect(heads).not.toContain("quicklog_v2_whole_tent_waterings");
  });

  it("invalidates the list when the client cannot drop it", () => {
    const invalidateQueries = vi.fn();
    const client: QuickLogV2RefreshClient = {
      invalidateQueries,
      getQueryCache: () => ({ findAll: () => [] }),
    };
    applyQuickLogV2Refresh(client, plantScope);
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: PLANT_KEY });
  });
});
