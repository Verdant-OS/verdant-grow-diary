/**
 * Follow-up to the Dec 24 2026 Quick Log audit (#3279).
 * A Water + Photo insert that commits and then loses its reply must, on
 * retry, treat Postgres 23505 as a cue for a fresh owner-scoped readback.
 * The owner's row counts as the one photo. Another owner's row does not.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import {
  clearLocalStorageForTest,
  setLocalStorageItemForTest,
} from "./helpers/localStorageTestHelper";

vi.setConfig({ testTimeout: 15_000 });

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_OWNER_ID = "22222222-2222-4222-8222-222222222222";

const rpcMock = vi.fn();
const wateringWriterMock = vi.fn();
const storageUpload = vi.fn();
const storageRemove = vi.fn();
const diaryInsert = vi.fn();
const readback = vi.fn();

const ledger = {
  waterings: [] as Array<{ key: string; eventId: string }>,
  photos: [] as Array<{ id: string; userId: string; photoUrl: string }>,
};

const photoStore = {
  rows: new Map<string, { id: string; user_id: string }>(),
  readbackFails: false,
  insertAttempts: 0,
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    storage: {
      from: () => ({ upload: storageUpload, remove: storageRemove }),
    },
    from: (table: string) =>
      table === "grow_events"
        ? {
            select: () => ({
              eq: (_column: string, id: string) => ({
                abortSignal() {
                  return this;
                },
                maybeSingle: async () => {
                  const args = rpcMock.mock.calls.at(-1)?.[1];
                  return {
                    data: args
                      ? {
                          id,
                          event_type: args.p_event_type,
                          source: "manual",
                          is_deleted: false,
                          grow_id: args.p_grow_id,
                          tent_id: args.p_tent_id,
                          plant_id: args.p_plant_id,
                        }
                      : null,
                    error: null,
                  };
                },
              }),
            }),
          }
        : table === "watering_events"
          ? {
              select: () => ({
                eq: (_column: string, id: string) => ({
                  abortSignal() {
                    return this;
                  },
                  maybeSingle: async () => {
                    const args = rpcMock.mock.calls.at(-1)?.[1];
                    return {
                      data: args ? { event_id: id, volume_ml: args.p_water.volume_ml } : null,
                      error: null,
                    };
                  },
                }),
              }),
            }
          : {
              insert: (row: { id?: string; photo_url?: string; user_id?: string }) =>
                diaryInsert(row),
              select: () => {
                const filters: Record<string, string> = {};
                const chain = {
                  eq(column: string, value: string) {
                    filters[column] = value;
                    return chain;
                  },
                  is: () => chain,
                  gte: () => chain,
                  order: async () => ({ data: [], error: null }),
                  maybeSingle: async () => readback(filters),
                };
                return chain;
              },
            },
  },
}));

vi.mock("@/lib/writeQuickLogWateringTypedEvent", () => ({
  writeQuickLogWateringTypedEvent: (...args: unknown[]) => wateringWriterMock(...args),
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: OWNER_ID } }),
}));

vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    isLoading: false,
    isError: false,
    data: [
      {
        id: "33333333-3333-4333-8333-333333333333",
        name: "Plant 1",
        strain: "Oreoz",
        tent_id: "55555555-5555-4555-8555-555555555555",
        grow_id: "66666666-6666-4666-8666-666666666666",
        stage: "flowering",
        medium: "coco coir",
        pot_size: "5 gal",
      },
    ],
  }),
}));

vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({
    data: [
      {
        id: "55555555-5555-4555-8555-555555555555",
        name: "Tent 1",
        grow_id: "66666666-6666-4666-8666-666666666666",
        stage: "vegetative",
      },
    ],
  }),
}));

vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: "66666666-6666-4666-8666-666666666666", name: "Home Run", stage: "seedling" }],
  }),
}));

vi.mock("@/hooks/useRecentFeedingsForDefaults", () => ({
  useRecentFeedingsForDefaults: () => ({ data: [] }),
}));

vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", () => ({
  useRecentWateringsForVolumeDefaults: () => ({ data: [] }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));

function renderSheet() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet
        open
        onOpenChange={() => undefined}
        defaultTargetKey="plant:33333333-3333-4333-8333-333333333333"
        defaultAction="water"
      />
    </QueryClientProvider>,
  );
}

function fillWaterAndPhoto() {
  fireEvent.click(screen.getByRole("button", { name: "Water" }));
  fireEvent.change(screen.getByLabelText("Volume (ml)"), { target: { value: "500" } });
  const photo = new File([new Uint8Array([1])], "roots.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByTestId("qlv2-photo-library-input"), {
    target: { files: [photo] },
  });
}

const originalLocks = Object.getOwnPropertyDescriptor(window.navigator, "locks");

beforeEach(() => {
  ledger.waterings = [];
  ledger.photos = [];
  photoStore.rows = new Map();
  photoStore.readbackFails = false;
  photoStore.insertAttempts = 0;
  window.sessionStorage.clear();
  clearLocalStorageForTest();
  setLocalStorageItemForTest("verdant:waterVolumeEntryUnit", "ml");
  let tail: Promise<unknown> = Promise.resolve();
  Object.defineProperty(window.navigator, "locks", {
    configurable: true,
    value: {
      request: (_name: string, _options: unknown, callback: () => unknown) => {
        const turn = tail.then(callback);
        tail = turn.then(
          () => undefined,
          () => undefined,
        );
        return turn;
      },
    },
  });
  rpcMock.mockReset();
  wateringWriterMock.mockReset();
  storageUpload.mockReset();
  storageRemove.mockReset();
  diaryInsert.mockReset();
  readback.mockReset();
  wateringWriterMock.mockImplementation(async (payload: { idempotencyKey?: string }) => {
    const key = String(payload?.idempotencyKey ?? `water-${ledger.waterings.length + 1}`);
    const existing = ledger.waterings.find((row) => row.key === key);
    if (existing) return { ok: true, eventId: existing.eventId, reused: true };
    const eventId = `water-event-${ledger.waterings.length + 1}`;
    ledger.waterings.push({ key, eventId });
    return { ok: true, eventId, reused: false };
  });
  storageUpload.mockResolvedValue({ data: { path: "saved.jpg" }, error: null });
  storageRemove.mockResolvedValue({ data: null, error: null });
  readback.mockImplementation(async (filters: Record<string, string>) => {
    if (photoStore.readbackFails) {
      return { data: null, error: { message: "readback unavailable" } };
    }
    const row = photoStore.rows.get(filters.id ?? "");
    if (!row || row.user_id !== filters.user_id) {
      return { data: null, error: null };
    }
    return { data: { id: row.id }, error: null };
  });
  if (typeof URL.createObjectURL !== "function") {
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:watering-photo"),
    });
  } else {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:watering-photo");
  }
});

afterEach(() => {
  if (originalLocks) Object.defineProperty(window.navigator, "locks", originalLocks);
  else Reflect.deleteProperty(window.navigator, "locks");
});

describe("Quick Log audit follow-up — water + photo 23505 readback", () => {
  it("recovers one owner photo after a lost reply and a 23505 retry", async () => {
    diaryInsert.mockImplementation(async (row: { id?: string; photo_url?: string }) => {
      photoStore.insertAttempts += 1;
      const id = String(row.id ?? "");
      if (photoStore.insertAttempts === 1) {
        photoStore.rows.set(id, { id, user_id: OWNER_ID });
        ledger.photos.push({
          id,
          userId: OWNER_ID,
          photoUrl: String(row.photo_url ?? ""),
        });
        photoStore.readbackFails = true;
        throw new Error("insert reply lost");
      }
      photoStore.readbackFails = false;
      return { data: null, error: { code: "23505", message: "duplicate key" } };
    });

    renderSheet();
    fillWaterAndPhoto();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();
    expect(ledger.photos).toHaveLength(1);

    fireEvent.click(screen.getByTestId("qlv2-attachment-retry"));
    await waitFor(() => expect(photoStore.insertAttempts).toBe(2));
    await waitFor(() => expect(screen.queryByTestId("qlv2-attachment-retry")).toBeNull());
    expect(ledger.waterings).toHaveLength(1);
    expect(ledger.photos).toHaveLength(1);
    expect(ledger.photos[0]?.userId).toBe(OWNER_ID);
    expect(readback).toHaveBeenCalled();
    const ownerReads = readback.mock.calls.filter(
      (call) => call[0]?.user_id === OWNER_ID && call[0]?.id === ledger.photos[0]?.id,
    );
    expect(ownerReads.length).toBeGreaterThan(0);
    expect(wateringWriterMock).toHaveBeenCalledTimes(1);
  });

  it("does not accept another owner's row after a 23505 retry", async () => {
    diaryInsert.mockImplementation(async (row: { id?: string; photo_url?: string }) => {
      photoStore.insertAttempts += 1;
      const id = String(row.id ?? "");
      if (photoStore.insertAttempts === 1) {
        photoStore.rows.set(id, { id, user_id: OTHER_OWNER_ID });
        photoStore.readbackFails = true;
        throw new Error("insert reply lost");
      }
      photoStore.readbackFails = false;
      return { data: null, error: { code: "23505", message: "duplicate key" } };
    });

    renderSheet();
    fillWaterAndPhoto();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();

    fireEvent.click(screen.getByTestId("qlv2-attachment-retry"));
    await waitFor(() => expect(photoStore.insertAttempts).toBe(2));
    expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();
    expect(screen.getByTestId("qlv2-error")).toHaveTextContent(/attachment status uncertain/i);
    expect(ledger.photos).toHaveLength(0);
    expect(ledger.waterings).toHaveLength(1);
    const foreignReads = readback.mock.calls.filter((call) => call[0]?.user_id === OWNER_ID);
    expect(foreignReads.length).toBeGreaterThan(0);
    expect(
      foreignReads.every((call) => {
        const row = photoStore.rows.get(String(call[0]?.id ?? ""));
        return row?.user_id === OTHER_OWNER_ID;
      }),
    ).toBe(true);
  });
});
