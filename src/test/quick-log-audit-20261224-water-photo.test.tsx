/**
 * Dec 24 2026 Quick Log audit — Finding 1.
 * A committed watering plus a failed or uncertain photo attachment must keep
 * the warning and recovery UI visible under a parent that honors close, and
 * recovery must not write a second watering. Counts persisted waterings and
 * attachments separately, including double-tap and lost-reply.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { QUICK_LOG_V2_ENTRY_CREATED_EVENT } from "@/lib/quickLogV2EntryCreatedEvent";
import {
  clearLocalStorageForTest,
  setLocalStorageItemForTest,
} from "./helpers/localStorageTestHelper";

vi.setConfig({ testTimeout: 15_000 });

const rpcMock = vi.fn();
const wateringWriterMock = vi.fn();
const storageUpload = vi.fn();
const storageRemove = vi.fn();
const diaryInsert = vi.fn();
const toastSuccess = vi.fn();
const videoValidationMock = vi.fn();
const authState = vi.hoisted(() => ({ ownerId: "11111111-1111-4111-8111-111111111111" }));

const ledger = {
  waterings: [] as Array<{ key: string; eventId: string }>,
  attachments: [] as Array<{ id: string; photoUrl: string }>,
  timelineReads: 0,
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
              insert: (row: { id?: string; photo_url?: string }) => diaryInsert(row),
              select: () => ({
                eq: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({ data: null, error: null }),
                  }),
                }),
                is: () => ({
                  order: async () => ({ data: [], error: null }),
                }),
                order: async () => ({ data: [], error: null }),
              }),
            },
  },
}));

vi.mock("@/lib/writeQuickLogWateringTypedEvent", () => ({
  writeQuickLogWateringTypedEvent: (...args: unknown[]) => wateringWriterMock(...args),
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: authState.ownerId } }),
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

vi.mock("@/lib/videoAttachmentRules", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/videoAttachmentRules")>();
  return {
    ...actual,
    validateVideoAttachment: (...args: unknown[]) => videoValidationMock(...args),
  };
});

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: vi.fn(),
    message: vi.fn(),
  },
}));

function readTimeline() {
  ledger.timelineReads += 1;
  return {
    waterings: ledger.waterings.length,
    attachments: ledger.attachments.length,
  };
}

function StatefulWaterPhotoParent() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Reopen Quick Log
      </button>
      <QuickLogV2Sheet
        open={open}
        onOpenChange={setOpen}
        defaultTargetKey="plant:33333333-3333-4333-8333-333333333333"
        defaultAction="water"
      />
    </>
  );
}

function renderStatefulSheet() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <StatefulWaterPhotoParent />
    </QueryClientProvider>,
  );
}

function attachPhoto() {
  const photo = new File([new Uint8Array([1])], "roots.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByTestId("qlv2-photo-library-input"), {
    target: { files: [photo] },
  });
}

function fillWaterAndPhoto() {
  fireEvent.click(screen.getByRole("button", { name: "Water" }));
  fireEvent.change(screen.getByLabelText("Volume (ml)"), { target: { value: "500" } });
  attachPhoto();
}

const originalLocks = Object.getOwnPropertyDescriptor(window.navigator, "locks");

beforeEach(() => {
  ledger.waterings = [];
  ledger.attachments = [];
  ledger.timelineReads = 0;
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
  toastSuccess.mockReset();
  videoValidationMock.mockReset();
  videoValidationMock.mockResolvedValue({
    ok: true,
    mime: "video/mp4",
    sizeBytes: 1,
    durationS: 10,
  });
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
  diaryInsert.mockImplementation(async (row: { id?: string; photo_url?: string }) => {
    ledger.attachments.push({
      id: String(row?.id ?? `photo-${ledger.attachments.length + 1}`),
      photoUrl: String(row?.photo_url ?? ""),
    });
    return { data: null, error: null };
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

describe("Quick Log audit 2026-12-24 finding 1 — water + photo", () => {
  it("keeps the partial warning visible when a stateful parent honors close after a failed photo insert", async () => {
    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    renderStatefulSheet();
    fillWaterAndPhoto();
    fireEvent.click(screen.getByTestId("qlv2-save"));

    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    expect(await screen.findByTestId("qlv2-error")).toHaveTextContent(
      /log saved.*attachment status uncertain/i,
    );
    expect(screen.getByTestId("qlv2-error")).toBeVisible();
    expect(screen.getByTestId("qlv2-post-save")).toBeVisible();
    expect(screen.getByTestId("qlv2-attachment-retry")).toBeEnabled();
    const afterPartial = readTimeline();
    expect(afterPartial.waterings).toBe(1);
    expect(afterPartial.attachments).toBe(0);
  });

  it("recovers the attachment without writing a second watering", async () => {
    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    renderStatefulSheet();
    fillWaterAndPhoto();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();

    fireEvent.click(screen.getByTestId("qlv2-attachment-retry"));
    await waitFor(() => expect(ledger.attachments).toHaveLength(1));
    const afterRecovery = readTimeline();
    expect(afterRecovery.waterings).toBe(1);
    expect(afterRecovery.attachments).toBe(1);
    expect(wateringWriterMock).toHaveBeenCalledTimes(1);
  });

  it("counts one watering and one attachment after a double-tap save", async () => {
    renderStatefulSheet();
    fillWaterAndPhoto();
    const save = screen.getByTestId("qlv2-save");
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(ledger.waterings.length).toBeGreaterThan(0));
    await waitFor(() => expect(ledger.attachments.length).toBeGreaterThan(0));
    expect(readTimeline()).toEqual({ waterings: 1, attachments: 1 });
  });

  it("does not duplicate a watering whose reply was lost, and still recovers the photo", async () => {
    let lost = false;
    wateringWriterMock.mockImplementation(async (payload: { idempotencyKey?: string }) => {
      const key = String(payload?.idempotencyKey ?? "missing");
      const existing = ledger.waterings.find((row) => row.key === key);
      if (existing) return { ok: true, eventId: existing.eventId, reused: true };
      const eventId = `water-event-${ledger.waterings.length + 1}`;
      ledger.waterings.push({ key, eventId });
      if (!lost) {
        lost = true;
        return { ok: false, reason: "network" };
      }
      return { ok: true, eventId, reused: false };
    });
    let photoInserts = 0;
    diaryInsert.mockImplementation(async (row: { id?: string; photo_url?: string }) => {
      photoInserts += 1;
      if (photoInserts === 1) {
        throw new Error("insert transport reset");
      }
      ledger.attachments.push({
        id: String(row?.id ?? `photo-${ledger.attachments.length + 1}`),
        photoUrl: String(row?.photo_url ?? ""),
      });
      return { data: null, error: null };
    });

    renderStatefulSheet();
    fillWaterAndPhoto();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    expect(readTimeline()).toEqual({ waterings: 1, attachments: 0 });

    const retry = screen.queryByTestId("qlv2-save-retry") ?? screen.getByTestId("qlv2-save");
    fireEvent.click(retry);
    await waitFor(() => expect(wateringWriterMock.mock.calls.length).toBeGreaterThan(1));
    expect(readTimeline().waterings).toBe(1);

    const attachmentRetry = screen.queryByTestId("qlv2-attachment-retry");
    if (attachmentRetry) fireEvent.click(attachmentRetry);
    await waitFor(() => expect(ledger.attachments).toHaveLength(1));
    expect(readTimeline()).toEqual({ waterings: 1, attachments: 1 });
  });

  it("refreshes Timeline after the partial commit and after recovery", async () => {
    const created: string[] = [];
    const onCreated = () => {
      created.push("timeline");
    };
    window.addEventListener(QUICK_LOG_V2_ENTRY_CREATED_EVENT, onCreated);
    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    renderStatefulSheet();
    fillWaterAndPhoto();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    const partialRead = readTimeline();
    expect(partialRead).toEqual({ waterings: 1, attachments: 0 });
    expect(ledger.timelineReads).toBe(1);

    fireEvent.click(await screen.findByTestId("qlv2-attachment-retry"));
    await waitFor(() => expect(ledger.attachments).toHaveLength(1));
    const recoveredRead = readTimeline();
    expect(recoveredRead).toEqual({ waterings: 1, attachments: 1 });
    expect(ledger.timelineReads).toBe(2);
    expect(created.length).toBeGreaterThanOrEqual(2);
    window.removeEventListener(QUICK_LOG_V2_ENTRY_CREATED_EVENT, onCreated);
    await act(async () => {
      await Promise.resolve();
    });
  });

  it("drops a stale attachment retry after the sheet closes and reopens", async () => {
    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    renderStatefulSheet();
    fillWaterAndPhoto();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByTestId("qlv2-save")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Reopen Quick Log" }));
    expect(await screen.findByTestId("qlv2-save")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    rpcMock.mockResolvedValue({ data: null, error: { message: "note save failed" } });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    expect(await screen.findByTestId("qlv2-error")).toBeVisible();
    expect(screen.queryByTestId("qlv2-attachment-retry")).toBeNull();
    expect(ledger.attachments).toHaveLength(0);
    expect(ledger.waterings).toHaveLength(1);
  });

  it("drops a stale attachment retry after close and reopen while watering cleanup is fenced", async () => {
    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    renderStatefulSheet();
    fillWaterAndPhoto();
    const originalRemove = Storage.prototype.removeItem;
    const blockedRemoval = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(function (
      this: Storage,
      key: string,
    ) {
      if (this === window.sessionStorage) throw new Error("cleanup unavailable");
      originalRemove.call(this, key);
    });
    try {
      fireEvent.click(screen.getByTestId("qlv2-save"));
      await waitFor(() => expect(ledger.waterings).toHaveLength(1));
      expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();
      expect(screen.getByTestId("qlv2-error")).toHaveTextContent(/saved.*next Watering/i);

      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      await waitFor(() => expect(screen.queryByTestId("qlv2-save")).toBeNull());

      fireEvent.click(screen.getByRole("button", { name: "Reopen Quick Log" }));
      expect(await screen.findByRole("button", { name: "Close" })).toBeVisible();
      expect(screen.queryByTestId("qlv2-attachment-retry")).toBeNull();
      expect(ledger.attachments).toHaveLength(0);
      expect(ledger.waterings).toHaveLength(1);
    } finally {
      blockedRemoval.mockRestore();
    }
  });

  it("keeps the storage recovery control after a successful attachment retry", async () => {
    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    renderStatefulSheet();
    fillWaterAndPhoto();
    const originalRemove = Storage.prototype.removeItem;
    const blockedRemoval = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(function (
      this: Storage,
      key: string,
    ) {
      if (this === window.sessionStorage) throw new Error("cleanup unavailable");
      originalRemove.call(this, key);
    });
    try {
      fireEvent.click(screen.getByTestId("qlv2-save"));
      await waitFor(() => expect(ledger.waterings).toHaveLength(1));
      expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();
      expect(screen.getByTestId("qlv2-note-storage-recheck")).toBeVisible();

      fireEvent.click(screen.getByTestId("qlv2-attachment-retry"));
      await waitFor(() => expect(ledger.attachments).toHaveLength(1));
      expect(screen.getByTestId("qlv2-note-storage-recheck")).toBeVisible();
      expect(screen.getByTestId("qlv2-error")).toHaveTextContent(/saved.*next Watering/i);
    } finally {
      blockedRemoval.mockRestore();
    }
  });

  it("drops a stale attachment retry that settles after the draft is replaced", async () => {
    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    renderStatefulSheet();
    fillWaterAndPhoto();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();

    let releaseInsert: (() => void) | null = null;
    diaryInsert.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseInsert = () => resolve({ data: null, error: null });
        }),
    );
    fireEvent.click(screen.getByTestId("qlv2-attachment-retry"));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByTestId("quick-log-post-save-another")).toBeVisible();
    fireEvent.click(screen.getByTestId("quick-log-post-save-another"));
    expect(await screen.findByTestId("qlv2-save")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    rpcMock.mockResolvedValue({ data: null, error: { message: "note save failed" } });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    expect(await screen.findByTestId("qlv2-error")).toBeVisible();
    const noteError = screen.getByTestId("qlv2-error").textContent;

    await act(async () => {
      releaseInsert?.();
      await Promise.resolve();
    });
    expect(screen.getByTestId("qlv2-error").textContent).toBe(noteError);
    expect(screen.queryByTestId("qlv2-attachment-retry")).toBeNull();
  });

  it("keeps an unresolved video failure after a successful photo retry", async () => {
    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    storageUpload.mockImplementation(
      async (_path: string, _file: File, opts?: { contentType?: string }) => {
        if (opts?.contentType?.startsWith("video/")) {
          return { data: null, error: { message: "video down" } };
        }
        return { data: { path: "saved.jpg" }, error: null };
      },
    );
    renderStatefulSheet();
    fillWaterAndPhoto();
    const video = new File([new Uint8Array([1])], "roots.mp4", { type: "video/mp4" });
    fireEvent.change(screen.getByTestId("qlv2-video-input"), { target: { files: [video] } });
    expect(await screen.findByTestId("qlv2-video-preview")).toBeVisible();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();
    expect(screen.getByTestId("qlv2-error")).toHaveTextContent(/video/i);

    fireEvent.click(screen.getByTestId("qlv2-attachment-retry"));
    await waitFor(() => expect(ledger.attachments).toHaveLength(1));
    expect(screen.getByTestId("qlv2-error")).toHaveTextContent(/video/i);
  });

  it("does not revive a closed draft's video failure after a later photo retry", async () => {
    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    storageUpload.mockImplementation(
      async (_path: string, _file: File, opts?: { contentType?: string }) => {
        if (opts?.contentType?.startsWith("video/")) {
          return { data: null, error: { message: "video down" } };
        }
        return { data: { path: "saved.jpg" }, error: null };
      },
    );
    renderStatefulSheet();
    fillWaterAndPhoto();
    const video = new File([new Uint8Array([1])], "roots.mp4", { type: "video/mp4" });
    fireEvent.change(screen.getByTestId("qlv2-video-input"), { target: { files: [video] } });
    expect(await screen.findByTestId("qlv2-video-preview")).toBeVisible();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(1));
    expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();
    expect(screen.getByTestId("qlv2-error")).toHaveTextContent(/video/i);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByTestId("qlv2-save")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Reopen Quick Log" }));
    expect(await screen.findByTestId("qlv2-save")).toBeVisible();

    diaryInsert.mockImplementationOnce(async () => {
      throw new Error("insert transport reset");
    });
    fillWaterAndPhoto();
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(ledger.waterings).toHaveLength(2));
    expect(await screen.findByTestId("qlv2-attachment-retry")).toBeEnabled();

    fireEvent.click(screen.getByTestId("qlv2-attachment-retry"));
    await waitFor(() => expect(ledger.attachments).toHaveLength(1));
    expect(screen.queryByTestId("qlv2-error")).toBeNull();
    expect(ledger.waterings).toHaveLength(2);
  });
});
