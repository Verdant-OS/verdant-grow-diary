/**
 * Follow-up to the Dec 24 2026 Quick Log audit (#3279).
 * A video whose caption matches a recent plain note is a new non-plain
 * entry. A repeated plain note with that same caption stays blocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { QUICK_LOG_NOTE_ALREADY_SAVED_COPY } from "@/lib/quickLogNoteSaveRules";

const saveMock = vi.fn();
const videoValidationMock = vi.fn();
const diary = vi.hoisted(() => ({
  lookup: [] as Array<Record<string, unknown>>,
}));
const persisted = { notes: [] as Array<{ note: string; hasVideo: boolean }> };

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
    data: [{ id: "plant-1", name: "Plant 1", tent_id: "tent-1", grow_id: "grow-1" }],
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
vi.mock("@/lib/videoAttachmentRules", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/videoAttachmentRules")>();
  return {
    ...actual,
    validateVideoAttachment: (...args: unknown[]) => videoValidationMock(...args),
  };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn(),
    storage: {
      from: () => ({
        upload: vi.fn().mockResolvedValue({ data: { path: "clip.mp4" }, error: null }),
        remove: vi.fn().mockResolvedValue({}),
      }),
    },
    from: () => {
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      chain.is = () => chain;
      chain.eq = () => chain;
      chain.gte = () => chain;
      chain.order = () => {
        const pending = Promise.resolve({ data: [...diary.lookup], error: null });
        return Object.assign(pending, {
          limit: () => pending,
        });
      };
      chain.insert = vi.fn().mockResolvedValue({ error: null });
      chain.update = () => ({ filter: vi.fn().mockResolvedValue({ error: null }) });
      return chain;
    },
  },
}));

function savedNote(note: string) {
  const createdAt = new Date().toISOString();
  return {
    plant_id: "plant-1",
    note,
    entry_at: createdAt,
    created_at: createdAt,
    details: { event_type: "note", quick_log_activity: "note" },
  };
}

function renderSheet() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey="plant:plant-1" />
    </QueryClientProvider>,
  );
}

async function attachVideo() {
  const video = new File([new Uint8Array([1])], "canopy.mp4", { type: "video/mp4" });
  fireEvent.change(screen.getByTestId("qlv2-video-input"), { target: { files: [video] } });
  expect(await screen.findByTestId("qlv2-video-preview")).toBeVisible();
}

beforeEach(() => {
  diary.lookup = [];
  persisted.notes = [];
  window.sessionStorage.clear();
  saveMock.mockReset();
  videoValidationMock.mockReset();
  videoValidationMock.mockResolvedValue({
    ok: true,
    mime: "video/mp4",
    sizeBytes: 1,
    durationS: 10,
  });
  saveMock.mockImplementation(async (payload: { p_note?: string; p_details?: { video?: unknown } }) => {
    const note = String(payload.p_note ?? "");
    const hasVideo = payload.p_details?.video != null;
    persisted.notes.push({ note, hasVideo });
    if (!hasVideo) diary.lookup = [savedNote(note), ...diary.lookup];
    return { ok: true, growEventId: `event-${persisted.notes.length}` };
  });
  if (typeof URL.createObjectURL !== "function") {
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:canopy-video"),
    });
  } else {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:canopy-video");
  }
  Element.prototype.scrollIntoView ??= () => undefined;
});

afterEach(async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
});

describe("Quick Log audit follow-up — video caption versus plain note", () => {
  it("saves a video with the same caption as a recent plain note", async () => {
    renderSheet();
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));

    fireEvent.click(await screen.findByTestId("quick-log-post-save-another"));
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await attachVideo();
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeNull();
    expect(saveMock.mock.calls[1]?.[0]).toEqual(
      expect.objectContaining({ p_note: "canopy looks even" }),
    );
    expect(screen.getByTestId("qlv2-video-preview")).toBeVisible();
  });

  it("still blocks a repeated plain note with that caption", async () => {
    renderSheet();
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));

    fireEvent.click(await screen.findByTestId("quick-log-post-save-another"));
    fireEvent.click(screen.getByRole("button", { name: "Note" }));
    fireEvent.change(screen.getByTestId("qlv2-note"), { target: { value: "canopy looks even" } });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    expect(await screen.findByText(QUICK_LOG_NOTE_ALREADY_SAVED_COPY)).toBeTruthy();
    expect(saveMock).toHaveBeenCalledTimes(1);
  });
});
