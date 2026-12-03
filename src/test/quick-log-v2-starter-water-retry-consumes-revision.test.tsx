/**
 * Reviewer C P2-4 / P2-3 on #3137 (b03c8649): the public starter's watering
 * revision is consumed by the watering submission that was locked while that
 * revision was under review, and only by it.
 *
 * - A first attempt that fails and a retry that succeeds is still that
 *   starter's own submission: the reviewed revision is cleared, once.
 * - A locked submission restored from before this open, or from another tab
 *   when this sheet's own claim finds it, or a newer starter revision, is
 *   left intact.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import {
  readPublicQuickLogStarterDraft,
  writePublicQuickLogStarterDraft,
} from "@/lib/publicQuickLogStarterDraftStore";
import type { PublicQuickLogStarterDraft } from "@/lib/publicQuickLogStarterRules";
import { WATERING_RECOVERY_PENDING } from "@/lib/quickLogPendingWateringStore";
import {
  clearLocalStorageForTest,
  setLocalStorageItemForTest,
} from "./helpers/localStorageTestHelper";

const writer = vi.fn();
vi.mock("@/lib/writeQuickLogWateringTypedEvent", () => ({
  writeQuickLogWateringTypedEvent: (...args: unknown[]) => writer(...args),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn(),
    from: () => ({ insert: vi.fn() }),
    storage: { from: () => ({ upload: vi.fn(), remove: vi.fn() }) },
  },
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        name: "Plant 1",
        tent_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        grow_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        stage: "flowering",
      },
    ],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({
    data: [
      {
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        name: "Tent 1",
        grow_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      },
    ],
  }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Grow 1", stage: "flowering" }],
  }),
}));
vi.mock("@/hooks/useRecentFeedingsForDefaults", () => ({
  useRecentFeedingsForDefaults: () => ({ data: [] }),
}));
vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", () => ({
  useRecentWateringsForVolumeDefaults: () => ({ data: [] }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));

const PLANT_KEY = "plant:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function starter(updatedAt: string): PublicQuickLogStarterDraft {
  return {
    v: 1,
    id: "starter-1",
    createdAt: "2026-11-29T00:00:00.000Z",
    updatedAt,
    plantNickname: "Plant 1",
    stage: "",
    logType: "watering",
    note: "",
    wateringVolumeMl: 350,
    attribution: {},
  };
}
const R1 = starter("2026-11-29T00:00:00.000Z");
const R2 = starter("2026-11-29T01:00:00.000Z");

const originalLocks = Object.getOwnPropertyDescriptor(window.navigator, "locks");
beforeEach(() => {
  clearLocalStorageForTest();
  setLocalStorageItemForTest("verdant:waterVolumeEntryUnit", "ml");
  window.sessionStorage.clear();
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
  writer.mockReset();
});
afterEach(() => {
  if (originalLocks) Object.defineProperty(window.navigator, "locks", originalLocks);
  else Reflect.deleteProperty(window.navigator, "locks");
});

function sheet(open: boolean, revision: PublicQuickLogStarterDraft | null) {
  return (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
    >
      <QuickLogV2Sheet
        open={open}
        onOpenChange={vi.fn()}
        defaultTargetKey={PLANT_KEY}
        defaultAction="water"
        seedWaterVolumeMl={revision?.wateringVolumeMl ?? null}
        starterDraftId={revision?.id ?? null}
        starterDraftUpdatedAt={revision?.updatedAt ?? null}
      />
    </QueryClientProvider>
  );
}

async function failFirstAttempt() {
  writer.mockResolvedValueOnce({ ok: false, reason: "rpc:error" });
  fireEvent.click(screen.getByTestId("qlv2-save"));
  await waitFor(() => expect(writer).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByTestId("qlv2-save")).not.toBeDisabled());
}

async function succeedNextAttempt(calls: number) {
  writer.mockResolvedValueOnce({ ok: true, eventId: "water-event-1", reused: true });
  fireEvent.click(screen.getByTestId("qlv2-save"));
  await waitFor(() => expect(writer).toHaveBeenCalledTimes(calls));
  await waitFor(() => expect(screen.queryByText("Saving watering…")).not.toBeInTheDocument());
}

describe("starter watering revision after a Quick Log V2 water save", () => {
  it("clears the reviewed revision when the first attempt succeeds", async () => {
    writePublicQuickLogStarterDraft(R1);
    render(sheet(true, R1));
    await succeedNextAttempt(1);
    await waitFor(() => expect(readPublicQuickLogStarterDraft()).toBeNull());
  });

  it("clears the reviewed revision when a failed first attempt is retried successfully", async () => {
    writePublicQuickLogStarterDraft(R1);
    render(sheet(true, R1));
    await failFirstAttempt();
    expect(readPublicQuickLogStarterDraft()).toEqual(R1);
    await succeedNextAttempt(2);
    // Same idempotency key, same payload: this is the starter's own watering.
    expect(writer.mock.calls[1][0]).toEqual(writer.mock.calls[0][0]);
    await waitFor(() => expect(readPublicQuickLogStarterDraft()).toBeNull());
  });

  it("leaves a newer revision intact when the retry belongs to an older one", async () => {
    writePublicQuickLogStarterDraft(R1);
    const view = render(sheet(true, R1));
    await failFirstAttempt();
    // The grower edits the starter, then reopens Quick Log from the new
    // revision while the R1 watering is still locked for retry.
    writePublicQuickLogStarterDraft(R2);
    view.rerender(sheet(false, R1));
    view.rerender(sheet(true, R2));
    await succeedNextAttempt(2);
    expect(readPublicQuickLogStarterDraft()).toEqual(R2);
  });

  it("leaves the starter intact when the retried watering was locked before this sheet mounted", async () => {
    writePublicQuickLogStarterDraft(R1);
    const first = render(sheet(true, R1));
    await failFirstAttempt();
    first.unmount();
    // A fresh mount restores the unresolved watering from storage. It was not
    // locked during this open, so it cannot vouch for the reviewed revision.
    render(sheet(true, R1));
    await succeedNextAttempt(2);
    expect(writer.mock.calls[1][0]).toEqual(writer.mock.calls[0][0]);
    expect(readPublicQuickLogStarterDraft()).toEqual(R1);
  });

  it("forgets the starter revision when its save claim restores another tab's watering", async () => {
    writePublicQuickLogStarterDraft(R1);
    // This sheet opens from R1 while no watering is pending.
    render(sheet(true, R1));
    // Another tab then leaves an unresolved watering of its own in storage.
    // Both sheets portal into the body, in mount order: index 1 is the other tab.
    const otherTab = render(sheet(true, R1));
    writer.mockResolvedValueOnce({ ok: false, reason: "rpc:error" });
    fireEvent.click(screen.getAllByTestId("qlv2-save")[1]);
    await waitFor(() => expect(writer).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getAllByTestId("qlv2-save")[1]).not.toBeDisabled());
    otherTab.unmount();
    expect(screen.getAllByTestId("qlv2-save")).toHaveLength(1);

    // Save here mints a submission against R1, but its claim finds the other
    // tab's watering and restores that instead. Nothing is written yet.
    fireEvent.click(screen.getByTestId("qlv2-save"));
    expect(await screen.findByText(WATERING_RECOVERY_PENDING)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("qlv2-save")).not.toBeDisabled());
    expect(writer).toHaveBeenCalledTimes(1);

    // The retry that succeeds is the other tab's watering, so R1 stays.
    await succeedNextAttempt(2);
    expect(writer.mock.calls[1][0]).toEqual(writer.mock.calls[0][0]);
    expect(readPublicQuickLogStarterDraft()).toEqual(R1);
  });
});
