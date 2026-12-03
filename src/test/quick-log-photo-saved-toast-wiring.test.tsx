/**
 * #3159 review (Seat C): QuickLog's own handling of a Photo panel success.
 *
 * The section is stubbed down to its success callback, the same seam
 * quick-log-remembered-target-write-paths uses, so each case can hand QuickLog
 * the exact payload it needs. The real Photo panel flow is covered by
 * quick-log-dialog-photo-saved-toast; the pure rule by
 * quick-log-photo-saved-toast-rules.
 *
 * - A recovered photo write that passes QuickLog's recovery gate (it carries
 *   this dialog's reviewed starter handoff) must still not toast "Photo saved".
 *   The remembered target proves the handler ran past that gate.
 * - Only the Photo activity toasts "Photo saved"; other activities do not.
 * - A photo save leaves the dialog open. The Note control proves the
 *   onOpenChange spy sees a close when one happens.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { QUICK_LOG_PHOTO_SAVED_TOAST_TITLE } from "@/lib/quickLogPhotoSavedToastRules";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn().mockResolvedValue({ data: { ok: true }, error: null }),
    from: () => ({
      insert: vi.fn(),
      update: () => ({ eq: () => Promise.resolve({ error: null }) }),
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: () => {
              const chain: Record<string, unknown> = {
                abortSignal: () => chain,
                then: (r: (v: unknown) => unknown, j?: (e: unknown) => unknown) =>
                  Promise.resolve({ data: [], error: null }).then(r, j),
              };
              return chain;
            },
          }),
        }),
      }),
    }),
    storage: { from: () => ({ upload: vi.fn(), remove: vi.fn() }) },
  },
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: "g1", name: "Grow One", stage: "veg" }],
    activeGrow: { id: "g1", name: "Grow One", stage: "veg" },
    activeGrowId: "g1",
    setActiveGrowId: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({ data: [{ id: "t1", name: "Tent One", grow_id: "g1" }] }),
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [{ id: "p1", name: "Plant One", grow_id: "g1", tent_id: "t1", stage: "veg" }],
  }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() } }));
vi.mock("@/components/QuickLogSensorSnapshotStrip", () => ({ default: () => null }));

type StubPayload = Record<string, unknown>;
const stub = vi.hoisted(() => ({
  payload: {} as Record<string, unknown>,
  handoffKey: null as string | null,
}));

// Stub the section down to its success callback, and record the reviewed
// starter handoff key QuickLog hands it so a recovered payload can carry it.
vi.mock("@/components/QuickLogAllActivitiesSection", () => ({
  default: ({
    onSaveSuccess,
    reviewedStarterHandoffKey,
  }: {
    onSaveSuccess?: (r: unknown) => void;
    reviewedStarterHandoffKey?: string | null;
  }) => {
    stub.handoffKey = reviewedStarterHandoffKey ?? null;
    return (
      <button
        type="button"
        data-testid="stub-all-activities-save"
        onClick={() => onSaveSuccess?.(stub.payload)}
      >
        stub save
      </button>
    );
  },
}));

import QuickLog from "@/components/QuickLog";
import {
  clearLocalStorageForTest,
  getLocalStorageItemForTest,
} from "./helpers/localStorageTestHelper";

const LAST_TARGET_KEY = "verdant.quickLog.lastTarget.v2.u1";
const target = { growId: "g1", tentId: "t1", plantId: "p1" };
const starterPrefill = {
  plantId: "p1",
  growId: "g1",
  source: "public-starter",
  publicStarterDraftId: "draft-1",
  publicStarterDraftUpdatedAt: "2026-12-03T06:00:00.000Z",
};

function renderQuickLog(onOpenChange: (open: boolean) => void = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickLog open onOpenChange={onOpenChange} prefill={starterPrefill} />
    </QueryClientProvider>,
  );
}

function saveWith(payload: StubPayload) {
  stub.payload = payload;
  fireEvent.click(screen.getByTestId("stub-all-activities-save"));
}

function photoSavedToastCalls() {
  return vi
    .mocked(toast.success)
    .mock.calls.filter(([title]) => title === QUICK_LOG_PHOTO_SAVED_TOAST_TITLE);
}

function closeCalls(spy: ReturnType<typeof vi.fn>) {
  return spy.mock.calls.filter(([open]) => open === false);
}

beforeEach(() => {
  clearLocalStorageForTest();
  window.sessionStorage.clear();
  vi.clearAllMocks();
  stub.payload = {};
  stub.handoffKey = null;
});
afterEach(cleanup);

describe("QuickLog: Photo saved toast wiring", () => {
  it("toasts Photo saved once for a confirmed photo save", async () => {
    renderQuickLog();
    saveWith({ activityId: "photo", target, growEventId: "e-1" });
    await waitFor(() => expect(photoSavedToastCalls()).toHaveLength(1));
  });

  it("does not toast Photo saved for a recovered photo write past the recovery gate", async () => {
    renderQuickLog();
    expect(stub.handoffKey).not.toBeNull();
    saveWith({
      activityId: "photo",
      target,
      growEventId: "e-2",
      recovered: true,
      reviewedStarterHandoffKey: stub.handoffKey,
    });
    // The handler ran past the recovery gate: it remembered the target.
    await waitFor(() =>
      expect(JSON.parse(getLocalStorageItemForTest(LAST_TARGET_KEY) ?? "{}")).toEqual(
        expect.objectContaining({ plantId: "p1", growId: "g1", tentId: "t1" }),
      ),
    );
    expect(photoSavedToastCalls()).toHaveLength(0);
  });

  it("does not toast Photo saved for other activities", async () => {
    renderQuickLog();
    for (const activityId of ["feeding", "water", "environment", "observation"]) {
      saveWith({ activityId, target, growEventId: `e-${activityId}` });
    }
    await waitFor(() => expect(getLocalStorageItemForTest(LAST_TARGET_KEY)).not.toBeNull());
    expect(photoSavedToastCalls()).toHaveLength(0);
  });

  it("keeps the dialog open after a photo save", async () => {
    const onOpenChange = vi.fn();
    renderQuickLog(onOpenChange);
    saveWith({ activityId: "photo", target, growEventId: "e-3" });
    await waitFor(() => expect(photoSavedToastCalls()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(closeCalls(onOpenChange)).toHaveLength(0);
  });

  it("control: the same spy sees the close a Note panel save makes", async () => {
    const onOpenChange = vi.fn();
    renderQuickLog(onOpenChange);
    saveWith({ activityId: "note", target, growEventId: "e-4", noteText: "Leaves praying" });
    await waitFor(() => expect(closeCalls(onOpenChange)).toHaveLength(1));
    expect(photoSavedToastCalls()).toHaveLength(0);
  });
});
