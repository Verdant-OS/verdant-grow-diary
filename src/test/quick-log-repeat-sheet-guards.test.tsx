import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { QUICK_LOG_NOTE_ALREADY_SAVED_COPY } from "@/lib/quickLogNoteSaveRules";
import { typedWaterRecoveryKey } from "@/lib/quickLogWaterRecoveryKeys";

const PLANT = "33333333-3333-4333-8333-333333333333";
const TENT = "55555555-5555-4555-8555-555555555555";
const GROW = "66666666-6666-4666-8666-666666666666";
const OWNER = "user-1";

const { wateringWriterMock, recentRows, diaryRows } = vi.hoisted(() => ({
  wateringWriterMock: vi.fn(),
  recentRows: { current: [] as unknown[] },
  diaryRows: { current: [] as unknown[] },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: OWNER } }),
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

function priorWatering() {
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
}

function renderSheet() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey={`plant:${PLANT}`} />
    </QueryClientProvider>,
  );
}

function installViewport(height: number, offsetTop: number) {
  const listeners = new Set<(event: Event) => void>();
  const viewport = {
    height,
    offsetTop,
    addEventListener: (type: string, listener: (event: Event) => void) => {
      if (type === "resize" || type === "scroll") listeners.add(listener);
    },
    removeEventListener: (type: string, listener: (event: Event) => void) => {
      if (type === "resize" || type === "scroll") listeners.delete(listener);
    },
  };
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
  return listeners;
}

describe("repeat last watering sheet guards", () => {
  beforeEach(() => {
    recentRows.current = [];
    diaryRows.current = [];
    sessionStorage.clear();
    wateringWriterMock.mockReset();
    wateringWriterMock.mockResolvedValue({ ok: true, eventId: "water-event-1", reused: false });
    Object.defineProperty(window.navigator, "locks", {
      configurable: true,
      value: { request: (_name: string, _opts: unknown, cb: () => unknown) => cb() },
    });
    installViewport(800, 0);
  });

  it("saves once when Repeat is tapped twice while the first save is in flight", async () => {
    let release: (value: unknown) => void = () => undefined;
    wateringWriterMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    priorWatering();
    const user = userEvent.setup();
    renderSheet();
    const repeat = screen.getByTestId("qlv2-repeat-last-watering");
    await user.click(repeat);
    await user.click(repeat);
    expect(wateringWriterMock).toHaveBeenCalledTimes(1);
    release({ ok: true, eventId: "water-event-1", reused: false });
  });

  it("hides Repeat after the watering saves", async () => {
    priorWatering();
    const user = userEvent.setup();
    renderSheet();
    await user.click(screen.getByTestId("qlv2-repeat-last-watering"));
    await waitFor(() => expect(screen.getByTestId("qlv2-post-save")).toBeInTheDocument());
    expect(screen.queryByTestId("qlv2-repeat-last-watering")).not.toBeInTheDocument();
  });

  it("removes the visualViewport listeners on unmount", () => {
    priorWatering();
    const listeners = installViewport(800, 0);
    const view = renderSheet();
    expect(listeners.size).toBeGreaterThan(0);
    view.unmount();
    expect(listeners.size).toBe(0);
  });

  it("disables Repeat while a watering retry is pending", () => {
    priorWatering();
    sessionStorage.setItem(
      typedWaterRecoveryKey(OWNER),
      JSON.stringify({
        version: 1,
        ownerId: OWNER,
        createdAt: "2026-12-12T12:00:00.000Z",
        payload: {
          idempotency_key: "retry-key-1",
          grow_id: GROW,
          tent_id: TENT,
          plant_id: PLANT,
          occurred_at: "2026-12-12T12:00:00.000Z",
          note: "pending",
          volume_ml: 1500,
        },
        resolved: {
          ok: true,
          targetType: "plant",
          targetId: PLANT,
          tentId: TENT,
          plantId: PLANT,
          growId: GROW,
        },
        attachments: { photo: false, video: false },
      }),
    );
    renderSheet();
    expect(screen.getByTestId("qlv2-repeat-last-watering")).toBeDisabled();
  });

  it("blocks a duplicate note when Repeat is tapped from Water, not from Note", async () => {
    const user = userEvent.setup();
    priorWatering();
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
    await user.click(screen.getByRole("button", { name: "Water" }));
    await user.type(screen.getByLabelText("Note (optional)"), "Already saved");
    await user.click(screen.getByTestId("qlv2-repeat-last-watering"));
    await waitFor(() =>
      expect(screen.getByTestId("qlv2-error")).toHaveTextContent(QUICK_LOG_NOTE_ALREADY_SAVED_COPY),
    );
    expect(wateringWriterMock).not.toHaveBeenCalled();
  });

  it("caps the open sheet by the visual viewport height while the keyboard is up", () => {
    installViewport(420, 0);
    priorWatering();
    renderSheet();
    const sheet = screen.getByRole("dialog");
    expect(sheet.style.maxHeight).toBe("420px");
    expect(sheet.style.bottom).toBe("380px");
  });
});
