/**
 * Dec 24 2026 Quick Log audit — Finding 3, carrying #3105 once.
 * Repeated plain-note protection must hold when history is delayed or failed
 * after reload, including backdated rows beyond the first diary page. A
 * plain-note session cache must not suppress structured saves. Drafts, the
 * 10-minute rule, and exact retries stay intact.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import PlantQuickLog from "@/components/PlantQuickLog";
import QuickLog from "@/components/QuickLog";
import QuickLogAllActivitiesSection from "@/components/QuickLogAllActivitiesSection";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { MemoryRouter } from "@/lib/react-router-compat";
import { QUICK_LOG_NOTE_ALREADY_SAVED_COPY } from "@/lib/quickLogNoteSaveRules";
import { toast } from "sonner";

const saveMock = vi.fn();
const diary = vi.hoisted(() => ({
  mode: "ready" as "ready" | "delayed" | "failed",
  page: [] as Array<Record<string, unknown>>,
  lookup: [] as Array<Record<string, unknown>>,
  lookupFailed: false,
  release: null as null | (() => void),
  holdLookup: false,
  releaseLookup: null as null | (() => void),
  lookupWaiters: [] as Array<() => void>,
}));
const persisted = { notes: [] as Array<{ plantId: string; note: string; structured: boolean }> };

vi.mock("@/hooks/useQuickLogV2Save", () => ({
  useQuickLogV2Save: () => ({ save: saveMock, saving: false, error: null }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));
vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));
vi.mock("@/hooks/usePlantManualSensorHistory", () => ({
  usePlantManualSensorLogs: () => ({ data: [] }),
}));
vi.mock("@/hooks/useTemperatureUnitPreference", () => ({
  useTemperatureUnitPreference: () => ({ preference: "celsius" }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: "grow-1", name: "Grow 1", stage: "veg" }],
    activeGrow: { id: "grow-1", name: "Grow 1", stage: "veg" },
    activeGrowId: "grow-1",
    archivedGrows: [],
    setActiveGrowId: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    isLoading: false,
    isError: false,
    data: [
      { id: "plant-1", name: "Plant 1", tent_id: "tent-1", grow_id: "grow-1" },
      { id: "plant-2", name: "Plant 2", tent_id: "tent-1", grow_id: "grow-1" },
    ],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({ data: [{ id: "tent-1", name: "Tent 1", grow_id: "grow-1" }] }),
}));
vi.mock("@/hooks/useRecentFeedingsForDefaults", () => ({
  useRecentFeedingsForDefaults: () => ({ data: [] }),
}));
vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", () => ({
  useRecentWateringsForVolumeDefaults: () => ({ data: [] }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn(),
    storage: {
      from: () => ({
        upload: vi.fn().mockResolvedValue({ data: { path: "p" }, error: null }),
        remove: vi.fn().mockResolvedValue({}),
      }),
    },
    from: () => {
      const state = { plantId: null as string | null, createdAtBound: false };
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      chain.is = () => chain;
      chain.eq = (column: string, value: unknown) => {
        if (column === "plant_id" && typeof value === "string") state.plantId = value;
        return chain;
      };
      chain.gte = (column: string) => {
        if (column === "created_at") state.createdAtBound = true;
        return chain;
      };
      chain.order = (column: string) => {
        const run = async () => {
          const lookupQuery = state.createdAtBound || column === "created_at";
          if (!lookupQuery && diary.mode === "failed") {
            return { data: null, error: { message: "history failed" } };
          }
          if (!lookupQuery && diary.mode === "delayed") {
            await new Promise<void>((resolve) => {
              diary.release = resolve;
            });
          }
          if (lookupQuery) {
            if (diary.lookupFailed) {
              return { data: null, error: { message: "lookup failed" } };
            }
            if (diary.holdLookup) {
              await new Promise<void>((resolve) => {
                diary.lookupWaiters.push(resolve);
                diary.releaseLookup = () => {
                  const waiters = diary.lookupWaiters.splice(0);
                  for (const waiter of waiters) waiter();
                };
              });
            }
            const rows = diary.lookup.filter(
              (row) => !state.plantId || row.plant_id === state.plantId,
            );
            return { data: rows, error: null };
          }
          return { data: [...diary.page], error: null };
        };
        const pending = run();
        return Object.assign(pending, {
          limit: () => {
            if (!state.createdAtBound) {
              return Promise.resolve({ data: [...diary.page], error: null });
            }
            return pending;
          },
        });
      };
      chain.update = () => ({ filter: vi.fn().mockResolvedValue({ error: null }) });
      chain.insert = vi.fn().mockResolvedValue({ error: null });
      return chain;
    },
  },
}));

function savedNote(note: string, plantId = "plant-1", createdAt = new Date().toISOString()) {
  return {
    plant_id: plantId,
    note,
    entry_at: createdAt,
    created_at: createdAt,
    details: { event_type: "note", quick_log_activity: "note" },
  };
}

function renderPlant(plantId = "plant-1") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <PlantQuickLog
        open
        onOpenChange={() => undefined}
        plantId={plantId}
        plantName="Plant 1"
        growId="grow-1"
        tentId="tent-1"
      />
    </QueryClientProvider>,
  );
}

function typePlantNote(note: string) {
  fireEvent.change(screen.getByTestId("plant-quick-log-note"), { target: { value: note } });
}

beforeEach(() => {
  diary.mode = "ready";
  diary.page = [];
  diary.lookup = [];
  diary.lookupFailed = false;
  diary.release = null;
  diary.holdLookup = false;
  diary.releaseLookup = null;
  diary.lookupWaiters = [];
  persisted.notes = [];
  window.sessionStorage.clear();
  saveMock.mockReset();
  saveMock.mockImplementation(
    async (payload: { p_note?: string; p_target_id?: string; p_humidity_pct?: unknown }) => {
      const structured = payload.p_humidity_pct != null && payload.p_humidity_pct !== "";
      persisted.notes.push({
        plantId: String(payload.p_target_id ?? "plant-1"),
        note: String(payload.p_note ?? ""),
        structured,
      });
      const row = savedNote(String(payload.p_note ?? ""), String(payload.p_target_id ?? "plant-1"));
      diary.lookup = [row, ...diary.lookup];
      if (!structured) diary.page = [row, ...diary.page];
      return { ok: true, growEventId: `event-${persisted.notes.length}` };
    },
  );
  Element.prototype.scrollIntoView ??= () => undefined;
});

afterEach(async () => {
  diary.release?.();
  diary.releaseLookup?.();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
});

describe("Quick Log audit 2026-12-24 finding 3 — repeated plain notes", () => {
  it("blocks a repeated plain note after reload when history is still delayed", async () => {
    diary.lookup = [savedNote("leaf tips yellowing")];
    diary.page = [];
    diary.mode = "delayed";
    const first = renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await act(async () => {
      diary.release?.();
      diary.mode = "ready";
    });
    first.unmount();

    diary.mode = "delayed";
    diary.page = [];
    renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    expect(await screen.findByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeTruthy();
    expect(persisted.notes.filter((row) => !row.structured)).toHaveLength(0);
    expect(screen.getByTestId("plant-quick-log-note")).toHaveValue("leaf tips yellowing");
  });

  it("blocks a repeated plain note after reload when history failed", async () => {
    diary.lookup = [savedNote("leaf tips yellowing")];
    diary.mode = "failed";
    renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    expect(await screen.findByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeTruthy();
    expect(saveMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("plant-quick-log-note")).toHaveValue("leaf tips yellowing");
  });

  it("finds a backdated same-plant note that is missing from the first entry_at page", async () => {
    const createdAt = new Date().toISOString();
    diary.page = Array.from({ length: 3 }, (_, index) =>
      savedNote(`recent page row ${index}`, "plant-1", new Date().toISOString()),
    );
    diary.lookup = [
      {
        plant_id: "plant-1",
        note: "leaf tips yellowing",
        entry_at: "2024-01-01T00:00:00.000Z",
        created_at: createdAt,
        details: { event_type: "note" },
      },
    ];
    renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    expect(await screen.findByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeTruthy();
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("uses the plain-note session cache after reload when history and lookup fail", async () => {
    diary.mode = "ready";
    const first = renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await waitFor(() => expect(persisted.notes).toHaveLength(1));
    first.unmount();

    diary.page = [];
    diary.lookup = [];
    diary.mode = "failed";
    diary.lookupFailed = true;
    renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    expect(await screen.findByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeTruthy();
    expect(persisted.notes).toHaveLength(1);
  });

  it("does not let a leftover session cache block a save after a successful empty lookup", async () => {
    const first = renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await waitFor(() => expect(persisted.notes).toHaveLength(1));
    first.unmount();

    diary.page = [];
    diary.lookup = [];
    diary.mode = "ready";
    diary.lookupFailed = false;
    renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await waitFor(() => expect(persisted.notes).toHaveLength(2));
  });

  it("scopes the plain-note session cache to the signed-in owner", async () => {
    const { QuickLogPlainNoteSessionCache } = await import("@/lib/quickLogPlainNoteSessionCache");
    QuickLogPlainNoteSessionCache.remember({
      ownerId: "user-1",
      plantId: "plant-1",
      note: "leaf tips yellowing",
      eventType: "note",
      savedAt: new Date().toISOString(),
    });
    expect(QuickLogPlainNoteSessionCache.candidates("plant-1", new Date(), "user-1")).toHaveLength(
      1,
    );
    expect(QuickLogPlainNoteSessionCache.candidates("plant-1", new Date(), "user-2")).toHaveLength(
      0,
    );
    expect(QuickLogPlainNoteSessionCache.candidates("plant-1", new Date(), null)).toHaveLength(0);
  });

  it("keeps a confirmed session note when lookup fails and diary history is a stale empty array", async () => {
    const { QuickLogPlainNoteSessionCache } = await import("@/lib/quickLogPlainNoteSessionCache");
    const { QuickLogPlainNoteRepeatGuard } = await import("@/lib/quickLogPlainNoteRepeatGuard");
    QuickLogPlainNoteSessionCache.remember({
      ownerId: "user-1",
      plantId: "plant-1",
      note: "leaf tips yellowing",
      eventType: "note",
      savedAt: new Date().toISOString(),
    });
    const rows = QuickLogPlainNoteRepeatGuard.recentEntriesFromKnown({
      plantId: "plant-1",
      diaryRows: [],
      ownerId: "user-1",
      lookupRows: [],
      lookupQueryable: true,
      lookupFailed: true,
      now: new Date(),
    });
    expect(rows.some((row) => row.note === "leaf tips yellowing")).toBe(true);
  });

  it("does not let the plain-note cache block a structured reading with the same caption", async () => {
    const first = renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await waitFor(() => expect(persisted.notes).toHaveLength(1));
    first.unmount();

    renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.change(screen.getByLabelText("Humidity (%)"), { target: { value: "55" } });
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await waitFor(() => expect(persisted.notes).toHaveLength(2));
    expect(persisted.notes[1]?.structured).toBe(true);
  });

  it("allows the same note after 10 minutes and on a different plant", async () => {
    const old = new Date(Date.now() - 11 * 60_000).toISOString();
    diary.lookup = [savedNote("leaf tips yellowing", "plant-1", old)];
    diary.page = [...diary.lookup];
    const first = renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await waitFor(() => expect(persisted.notes).toHaveLength(1));
    first.unmount();

    diary.lookup = [savedNote("leaf tips yellowing", "plant-1")];
    renderPlant("plant-2");
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await waitFor(() => expect(persisted.notes).toHaveLength(2));
    expect(persisted.notes[1]?.plantId).toBe("plant-2");
  });

  it("still retries an uncertain plain-note save instead of treating it as a repeat", async () => {
    saveMock.mockImplementationOnce(async (payload: { p_note?: string }) => {
      diary.lookup = [savedNote(String(payload.p_note ?? ""))];
      diary.page = [...diary.lookup];
      return { ok: false, reason: "network", definitiveRejected: false };
    });
    renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await screen.findByTestId("plant-quick-log-error");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
  });

  it("covers QuickLog and QuickLogV2Sheet delayed-history repeats after reload", async () => {
    diary.lookup = [savedNote("canopy looks even")];
    diary.mode = "failed";
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const quick = render(
      <QueryClientProvider client={client}>
        <QuickLog
          open
          onOpenChange={() => undefined}
          prefill={{ plantId: "plant-1", growId: "grow-1", tentId: "tent-1" }}
        />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByTestId("quicklog-note"), {
      target: { value: "canopy looks even" },
    });
    fireEvent.click(screen.getByTestId("quick-log-save"));
    await waitFor(() =>
      expect(toast.message).toHaveBeenCalledWith(QUICK_LOG_NOTE_ALREADY_SAVED_COPY),
    );
    expect(saveMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("quicklog-note")).toHaveValue("canopy looks even");
    quick.unmount();

    render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    expect(await screen.findByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeTruthy();
    expect(screen.getByTestId("qlv2-note")).toHaveValue("canopy looks even");
  });

  it("keeps one Plant Detail plain note when Save is tapped twice during the lookup", async () => {
    diary.holdLookup = true;
    renderPlant();
    typePlantNote("leaf tips yellowing");
    const save = screen.getByTestId("plant-quick-log-save");
    fireEvent.click(save);
    fireEvent.click(save);
    expect(diary.lookupWaiters).toHaveLength(1);
    expect(saveMock).not.toHaveBeenCalled();
    await act(async () => {
      diary.holdLookup = false;
      diary.releaseLookup?.();
    });
    await waitFor(() => expect(persisted.notes.filter((row) => !row.structured)).toHaveLength(1));
    expect(saveMock).toHaveBeenCalledTimes(1);
  });

  it("does not save a Plant Detail note after the plant changes during the lookup", async () => {
    diary.holdLookup = true;
    const view = renderPlant();
    typePlantNote("leaf tips yellowing");
    fireEvent.click(screen.getByTestId("plant-quick-log-save"));
    expect(diary.lookupWaiters).toHaveLength(1);
    view.rerender(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
      >
        <PlantQuickLog
          open
          onOpenChange={() => undefined}
          plantId="plant-2"
          plantName="Plant 2"
          growId="grow-1"
          tentId="tent-1"
        />
      </QueryClientProvider>,
    );
    await act(async () => {
      diary.holdLookup = false;
      diary.releaseLookup?.();
      await Promise.resolve();
    });
    expect(saveMock).not.toHaveBeenCalled();
    expect(persisted.notes).toHaveLength(0);
  });

  it("keeps one All Activities plain note when Save is clicked twice during the lookup", async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    vi.mocked(supabase.rpc).mockImplementation((async (
      _name: string,
      payload?: { p_note?: string },
    ) => {
      persisted.notes.push({
        plantId: "plant-1",
        note: String(payload?.p_note ?? ""),
        structured: false,
      });
      return {
        data: { ok: true, grow_event_id: "77777777-7777-4777-8777-000000000011" },
        error: null,
      };
    }) as unknown as typeof supabase.rpc);
    diary.holdLookup = true;
    render(
      <MemoryRouter>
        <QuickLogAllActivitiesSection
          growId="grow-1"
          tentId="tent-1"
          plantId="plant-1"
          plantStage="veg"
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("quick-log-all-activities-picker-note"));
    fireEvent.change(await screen.findByTestId("quick-log-all-activities-note"), {
      target: { value: "leaf tips yellowing" },
    });
    const save = screen.getByTestId("quick-log-all-activities-save");
    fireEvent.click(save);
    fireEvent.click(save);
    expect(diary.lookupWaiters).toHaveLength(1);
    window.sessionStorage.clear();
    await act(async () => {
      diary.holdLookup = false;
      diary.releaseLookup?.();
    });
    await waitFor(() => expect(persisted.notes).toHaveLength(1));
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
  });

  it("does not save an All Activities note after the plant changes during the lookup", async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    vi.mocked(supabase.rpc).mockClear();
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: { ok: true, grow_event_id: "77777777-7777-4777-8777-000000000012" },
      error: null,
    } as never);
    diary.holdLookup = true;
    const view = render(
      <MemoryRouter>
        <QuickLogAllActivitiesSection
          growId="grow-1"
          tentId="tent-1"
          plantId="plant-1"
          plantStage="veg"
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("quick-log-all-activities-picker-note"));
    fireEvent.change(await screen.findByTestId("quick-log-all-activities-note"), {
      target: { value: "leaf tips yellowing" },
    });
    fireEvent.click(screen.getByTestId("quick-log-all-activities-save"));
    expect(diary.lookupWaiters.length).toBeGreaterThan(0);
    view.rerender(
      <MemoryRouter>
        <QuickLogAllActivitiesSection
          growId="grow-1"
          tentId="tent-1"
          plantId="plant-2"
          plantStage="veg"
        />
      </MemoryRouter>,
    );
    await act(async () => {
      diary.holdLookup = false;
      diary.releaseLookup?.();
      await Promise.resolve();
    });
    expect(supabase.rpc).not.toHaveBeenCalled();
    expect(persisted.notes).toHaveLength(0);
  });

  it("does not save an All Activities note after the plant changes away and back during the lookup", async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    vi.mocked(supabase.rpc).mockClear();
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: { ok: true, grow_event_id: "77777777-7777-4777-8777-000000000013" },
      error: null,
    } as never);
    diary.holdLookup = true;
    const view = render(
      <MemoryRouter>
        <QuickLogAllActivitiesSection
          growId="grow-1"
          tentId="tent-1"
          plantId="plant-1"
          plantStage="veg"
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("quick-log-all-activities-picker-note"));
    fireEvent.change(await screen.findByTestId("quick-log-all-activities-note"), {
      target: { value: "leaf tips yellowing" },
    });
    fireEvent.click(screen.getByTestId("quick-log-all-activities-save"));
    expect(diary.lookupWaiters.length).toBeGreaterThan(0);
    view.rerender(
      <MemoryRouter>
        <QuickLogAllActivitiesSection
          growId="grow-1"
          tentId="tent-1"
          plantId="plant-2"
          plantStage="veg"
        />
      </MemoryRouter>,
    );
    view.rerender(
      <MemoryRouter>
        <QuickLogAllActivitiesSection
          growId="grow-1"
          tentId="tent-1"
          plantId="plant-1"
          plantStage="veg"
        />
      </MemoryRouter>,
    );
    await act(async () => {
      diary.holdLookup = false;
      diary.releaseLookup?.();
      await Promise.resolve();
    });
    expect(supabase.rpc).not.toHaveBeenCalled();
    expect(persisted.notes).toHaveLength(0);
  });

  it("blocks a Quick Log V2 repeat from the session cache while the lookup is still held", async () => {
    const { QuickLogPlainNoteSessionCache } = await import("@/lib/quickLogPlainNoteSessionCache");
    QuickLogPlainNoteSessionCache.remember({
      ownerId: "user-1",
      plantId: "plant-1",
      note: "canopy looks even",
      eventType: "note",
      savedAt: new Date().toISOString(),
    });
    diary.holdLookup = true;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    expect(saveMock).not.toHaveBeenCalled();
    expect(await screen.findByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeTruthy();
    expect(diary.lookupWaiters.length).toBeGreaterThan(0);
    await act(async () => {
      diary.holdLookup = false;
      diary.releaseLookup?.();
    });
  });

  it("blocks a repeated Quick Log V2 plain note after the held lookup returns that note", async () => {
    diary.holdLookup = true;
    diary.lookup = [savedNote("canopy looks even")];
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    await act(async () => {
      diary.holdLookup = false;
      diary.releaseLookup?.();
    });
    fireEvent.click(screen.getByTestId("quick-log-post-save-another"));
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    expect(await screen.findByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeTruthy();
    expect(saveMock).toHaveBeenCalledTimes(1);
  });

  it("does not cache a Quick Log V2 structured note caption as a plain note", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const first = render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.change(screen.getByLabelText("RH (%)"), { target: { value: "55" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    first.unmount();

    diary.page = [];
    diary.lookup = [];
    diary.lookupFailed = true;
    diary.mode = "failed";
    render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
  });

  it("does not cache a Quick Log V2 soil-reading caption as a plain note", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const first = render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.change(screen.getByTestId("qlv2-vwcPct"), { target: { value: "40" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    first.unmount();

    diary.page = [];
    diary.lookup = [];
    diary.lookupFailed = true;
    diary.mode = "failed";
    const reloaded = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={reloaded}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
  });

  it("does not block a Quick Log V2 soil-reading note as a repeat of the same caption", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const first = render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    first.unmount();

    const reloaded = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={reloaded}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.change(screen.getByTestId("qlv2-vwcPct"), { target: { value: "40" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
  });

  it("saves a Daily Grow Check environment reading while the note lookup is still held", async () => {
    diary.holdLookup = true;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={client}>
        <QuickLog
          open
          onOpenChange={() => undefined}
          prefill={{ plantId: "plant-1", growId: "grow-1", eventType: "environment" }}
        />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByLabelText("Short note"), { target: { value: "room check" } });
    fireEvent.change(screen.getByTestId("quick-log-env-humidity"), { target: { value: "55" } });
    fireEvent.click(screen.getByTestId("quick-log-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(diary.releaseLookup).not.toBeNull();
  });

  it("does not cache a Quick Log V2 maturity-evidence caption as a plain note", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const first = render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.click(screen.getByText("Maturity evidence"));
    fireEvent.change(screen.getByLabelText("Clear %"), { target: { value: "10" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    first.unmount();

    diary.page = [];
    diary.lookup = [];
    diary.lookupFailed = true;
    diary.mode = "failed";
    const reloaded = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={reloaded}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
  });

  it("does not cache a restored Quick Log V2 structured-note retry as a plain note", async () => {
    let saveCalls = 0;
    saveMock.mockImplementation(
      async (payload: { p_note?: string; p_target_id?: string; p_humidity_pct?: unknown }) => {
        saveCalls += 1;
        if (saveCalls === 1) return { ok: false, reason: "save_failed" };
        const structured = payload.p_humidity_pct != null && payload.p_humidity_pct !== "";
        persisted.notes.push({
          plantId: String(payload.p_target_id ?? "plant-1"),
          note: String(payload.p_note ?? ""),
          structured,
        });
        return { ok: true, growEventId: `event-${saveCalls}` };
      },
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const first = render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.change(screen.getByTestId("qlv2-vwcPct"), { target: { value: "40" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(screen.getByTestId("qlv2-save-retry")).toBeEnabled());
    expect(saveMock).toHaveBeenCalledTimes(1);
    first.unmount();

    const restored = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const retryView = render(
      <QueryClientProvider client={restored}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByTestId("qlv2-save-retry"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
    retryView.unmount();

    diary.page = [];
    diary.lookup = [];
    diary.lookupFailed = true;
    diary.mode = "failed";
    const reloaded = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={reloaded}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(3));
  });

  it("does not save a Daily Grow Check note after QuickLog unmounts during the lookup", async () => {
    diary.holdLookup = true;
    const created = vi.fn();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const view = render(
      <QueryClientProvider client={client}>
        <QuickLog
          open
          onOpenChange={() => undefined}
          onCreated={created}
          prefill={{ plantId: "plant-1", growId: "grow-1", eventType: "observation" }}
        />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByTestId("quicklog-note"), {
      target: { value: "leaf tips yellowing" },
    });
    fireEvent.click(screen.getByTestId("quick-log-save"));
    await waitFor(() => expect(diary.lookupWaiters.length).toBeGreaterThan(0));
    view.unmount();
    await act(async () => {
      diary.holdLookup = false;
      diary.releaseLookup?.();
      await Promise.resolve();
    });
    expect(saveMock).not.toHaveBeenCalled();
    expect(created).not.toHaveBeenCalled();
    expect(persisted.notes).toHaveLength(0);
  });

  it("keeps Daily Grow Check bookkeeping after QuickLog unmounts once the write commits", async () => {
    let releaseSave: (() => void) | null = null;
    const created = vi.fn();
    const entryCreated = vi.fn();
    window.addEventListener("verdant:entry-created", entryCreated);
    saveMock.mockImplementation(
      async (payload: { p_note?: string; p_target_id?: string; p_humidity_pct?: unknown }) => {
        await new Promise<void>((resolve) => {
          releaseSave = resolve;
        });
        persisted.notes.push({
          plantId: String(payload.p_target_id ?? "plant-1"),
          note: String(payload.p_note ?? ""),
          structured: false,
        });
        return { ok: true, growEventId: "event-1" };
      },
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const view = render(
      <QueryClientProvider client={client}>
        <QuickLog
          open
          onOpenChange={() => undefined}
          onCreated={created}
          prefill={{ plantId: "plant-1", growId: "grow-1", eventType: "observation" }}
        />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByTestId("quicklog-note"), {
      target: { value: "leaf tips yellowing" },
    });
    fireEvent.click(screen.getByTestId("quick-log-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    view.unmount();
    await act(async () => {
      releaseSave?.();
      await Promise.resolve();
    });
    await waitFor(() => expect(persisted.notes).toHaveLength(1));
    expect(created).not.toHaveBeenCalled();
    expect(entryCreated).toHaveBeenCalled();
    window.removeEventListener("verdant:entry-created", entryCreated);

    diary.page = [];
    diary.lookup = [];
    diary.lookupFailed = true;
    diary.mode = "failed";
    const remounted = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={remounted}>
        <QuickLog
          open
          onOpenChange={() => undefined}
          prefill={{ plantId: "plant-1", growId: "grow-1", eventType: "observation" }}
        />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByTestId("quicklog-note"), {
      target: { value: "leaf tips yellowing" },
    });
    fireEvent.click(screen.getByTestId("quick-log-save"));
    await waitFor(() =>
      expect(toast.message).toHaveBeenCalledWith(QUICK_LOG_NOTE_ALREADY_SAVED_COPY),
    );
    expect(saveMock).toHaveBeenCalledTimes(1);
  });

  it("does not block a Quick Log V2 maturity-evidence note as a repeat of the same caption", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const first = render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    first.unmount();

    const second = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={second}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.click(screen.getByText("Maturity evidence"));
    fireEvent.change(screen.getByLabelText("Clear %"), { target: { value: "10" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeNull();
  });

  it("does not treat a saved maturity-evidence row as a plain-note repeat", async () => {
    diary.lookup = [
      {
        plant_id: "plant-1",
        note: "canopy looks even",
        entry_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        details: {
          event_type: "note",
          quick_log_activity: "note",
          maturity_evidence: { evidence_type: "quick_log_maturity_evidence", clear_pct: 10 },
        },
      },
    ];
    diary.page = [...diary.lookup];
    diary.holdLookup = true;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    await waitFor(() => expect(diary.lookupWaiters.length).toBeGreaterThan(0));
    await act(async () => {
      diary.holdLookup = false;
      diary.releaseLookup?.();
      await Promise.resolve();
    });
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeNull();
  });
});
