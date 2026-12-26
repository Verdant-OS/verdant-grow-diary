import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { QUICK_LOG_NOTE_ALREADY_SAVED_COPY } from "@/lib/quickLogNoteSaveRules";

const PLANT = "33333333-3333-4333-8333-333333333333";
const TENT = "55555555-5555-4555-8555-555555555555";
const GROW = "66666666-6666-4666-8666-666666666666";

const { wateringWriterMock, recentRows, diaryRows } = vi.hoisted(() => ({
  wateringWriterMock: vi.fn(),
  recentRows: { current: [] as unknown[] },
  diaryRows: { current: [] as unknown[] },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));

vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    isLoading: false,
    isError: false,
    data: [
      {
        id: PLANT,
        name: "Plant 1",
        grow_id: GROW,
        tent_id: TENT,
        stage: "flowering",
        medium: "coco",
        pot_size: "5 gal",
      },
    ],
  }),
}));

vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({
    data: [{ id: TENT, name: "Tent 1", grow_id: GROW, archived_at: null }],
  }),
}));

vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: GROW, name: "Home Run", archived_at: null, stage: "seedling" }],
  }),
}));

vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", () => ({
  useRecentWateringsForVolumeDefaults: () => ({ data: recentRows.current }),
}));

vi.mock("@/lib/writeQuickLogWateringTypedEvent", () => ({
  writeQuickLogWateringTypedEvent: (...args: unknown[]) => wateringWriterMock(...args),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn(),
    from: (table: string) => {
      const payload = table === "diary_entries" ? diaryRows.current : [];
      const chain: Record<string, unknown> = {};
      const self = () => chain;
      for (const method of ["select", "eq", "is", "in", "order", "limit", "gte", "neq"]) {
        chain[method] = self;
      }
      chain.then = (resolve: (value: unknown) => unknown) =>
        Promise.resolve({ data: payload, error: null }).then(resolve);
      return chain;
    },
    storage: {
      from: () => ({
        upload: vi.fn(async () => ({ data: { path: "saved.jpg" }, error: null })),
        remove: vi.fn(async () => ({ data: null, error: null })),
      }),
    },
  },
}));

function renderSheet() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey={`plant:${PLANT}`} />
    </QueryClientProvider>,
  );
}

describe("phone Quick Log save", () => {
  beforeEach(() => {
    recentRows.current = [];
    diaryRows.current = [];
    wateringWriterMock.mockReset();
    wateringWriterMock.mockResolvedValue({ ok: true, eventId: "water-event-1", reused: false });
    vi.mocked(toast.success).mockReset();
    Object.defineProperty(window.navigator, "locks", {
      configurable: true,
      value: { request: (_n: string, _o: unknown, cb: () => unknown) => cb() },
    });
  });

  it.each([375, 393])(
    "keeps Save outside the photo, video, and sensor scroll at %ipx",
    (width) => {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
      renderSheet();
      const scroll = screen.getByTestId("qlv2-sheet-scroll");
      const footer = screen.getByTestId("qlv2-save-footer");
      const save = screen.getByTestId("qlv2-save");
      expect(scroll.className).toContain("overflow-y-auto");
      expect(scroll).toContainElement(screen.getByTestId("qlv2-photo-attachment"));
      expect(scroll).toContainElement(screen.getByTestId("qlv2-video-attachment"));
      expect(scroll.textContent).toMatch(/Manual sensor snapshot/i);
      expect(scroll).not.toContainElement(save);
      expect(footer).toContainElement(save);
      expect(footer.className).toContain("env(safe-area-inset-bottom)");
      expect(footer).toHaveAttribute("data-save-clears-fab", "true");
    },
  );

  it("saves the prior watering in one tap and hides the action when there is none", async () => {
    const user = userEvent.setup();
    recentRows.current = [
      {
        id: "evt-1",
        plantId: PLANT,
        tentId: TENT,
        eventType: "watering",
        entryAt: "2026-12-12T12:00:00.000Z",
        details: { watering_amount_ml: 1500, volumeEntryUnit: "L" },
      },
    ];
    renderSheet();
    const repeat = screen.getByTestId("qlv2-repeat-last-watering");
    await user.click(repeat);
    await user.click(repeat);
    await waitFor(() => expect(wateringWriterMock).toHaveBeenCalledTimes(1));
    expect(wateringWriterMock.mock.calls[0][0]).toEqual(
      expect.objectContaining({ volume_ml: 1500, plant_id: PLANT, tent_id: TENT }),
    );
    const toastText = String(vi.mocked(toast.success).mock.calls[0][0]);
    expect(toastText).toContain("Plant 1");
    expect(toastText).toContain("Tent 1");
  });

  it("does not offer repeat when the target has no prior watering", () => {
    renderSheet();
    expect(screen.queryByTestId("qlv2-repeat-last-watering")).not.toBeInTheDocument();
  });

  it("keeps the duplicate-note block on a repeat tap", async () => {
    const user = userEvent.setup();
    recentRows.current = [
      {
        id: "evt-1",
        plantId: PLANT,
        tentId: TENT,
        eventType: "watering",
        entryAt: "2026-12-12T12:00:00.000Z",
        details: { watering_amount_ml: 1500 },
        extras: {},
      },
    ];
    diaryRows.current = [
      {
        id: "note-1",
        plant_id: PLANT,
        plantId: PLANT,
        note: "Already saved",
        event_type: "note",
        eventType: "note",
        created_at: new Date().toISOString(),
        entry_at: new Date().toISOString(),
        retracted_at: null,
        details: { event_type: "note" },
      },
    ];
    renderSheet();
    await user.type(screen.getByLabelText("Note (optional)"), "Already saved");
    await user.click(screen.getByTestId("qlv2-repeat-last-watering"));
    await waitFor(() =>
      expect(screen.getByTestId("qlv2-error")).toHaveTextContent(QUICK_LOG_NOTE_ALREADY_SAVED_COPY),
    );
    expect(wateringWriterMock).not.toHaveBeenCalled();
  });
});
