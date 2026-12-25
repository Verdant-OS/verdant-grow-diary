/**
 * Dec 24 2026 Quick Log audit — Finding 2.
 * After a lost reply, reload plus manual resubmit must reconcile the original
 * reading on Plant Detail sensor Update (PlantQuickLog) and Daily Grow Check
 * → Add plant note (QuickLog). Exactly one reading persists at the intended
 * target; different values, targets, or an expired window still save.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

import PlantQuickLog from "@/components/PlantQuickLog";
import QuickLog from "@/components/QuickLog";
import { QuickLogReadingLostReplyRecovery } from "@/lib/quickLogReadingLostReplyRecovery";

const saveMock = vi.fn();
const storageUpload = vi.fn();
const storageRemove = vi.fn();
const ledger = {
  readings: [] as Array<{
    key: string;
    plantId: string;
    humidity: string;
    savedAt: number;
  }>,
};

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
    grows: [{ id: "grow-1", name: "Test Grow", stage: "veg" }],
    activeGrow: { id: "grow-1", name: "Test Grow", stage: "veg" },
    activeGrowId: "grow-1",
    archivedGrows: [],
    setActiveGrowId: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [
      { id: "plant-1", name: "Test Plant", tent_id: "tent-1", grow_id: "grow-1" },
      { id: "plant-2", name: "Other Plant", tent_id: "tent-1", grow_id: "grow-1" },
    ],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({ data: [{ id: "tent-1", name: "Tent 1", grow_id: "grow-1" }] }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: (...args: unknown[]) => storageUpload(...args),
        remove: (...args: unknown[]) => storageRemove(...args),
      }),
    },
    from: () => {
      const chain = {
        select: () => chain,
        is: () => chain,
        eq: () => chain,
        gte: () => chain,
        order: () => Promise.resolve({ data: [], error: null }),
        update: () => ({ filter: vi.fn().mockResolvedValue({ error: null }) }),
        insert: vi.fn().mockResolvedValue({ error: null }),
      };
      return chain;
    },
  },
}));

function humidityOf(payload: Record<string, unknown>): string {
  if (payload.p_humidity_pct != null && payload.p_humidity_pct !== "") {
    return String(payload.p_humidity_pct);
  }
  const details = (payload.p_details ?? {}) as Record<string, unknown>;
  const snap = (details.manual_sensor_snapshot ?? {}) as Record<string, unknown>;
  return String(snap.humidity_percent ?? "");
}

function plantOf(payload: Record<string, unknown>): string {
  return String(payload.p_target_id ?? payload.p_plant_id ?? "");
}

function persistReading(payload: Record<string, unknown>) {
  const key = String(payload.p_idempotency_key ?? "");
  const existing = ledger.readings.find((row) => row.key === key);
  if (existing) return existing;
  const row = {
    key,
    plantId: plantOf(payload),
    humidity: humidityOf(payload),
    savedAt: Date.now(),
  };
  ledger.readings.push(row);
  return row;
}

function readingsAt(plantId: string) {
  return ledger.readings.filter((row) => row.plantId === plantId);
}

function PlantDetailSensorParent({ plantId }: { plantId: string }) {
  const [open, setOpen] = useState(true);
  return (
    <PlantQuickLog
      open={open}
      onOpenChange={setOpen}
      plantId={plantId}
      plantName={plantId === "plant-2" ? "Other Plant" : "Test Plant"}
      growId="grow-1"
      tentId="tent-1"
    />
  );
}

function DailyCheckNoteParent({ plantId }: { plantId: string }) {
  const [open, setOpen] = useState(true);
  return (
    <QuickLog
      open={open}
      onOpenChange={setOpen}
      prefill={{ plantId, growId: "grow-1", tentId: "tent-1" }}
    />
  );
}

function renderPlantDetail(plantId = "plant-1") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <PlantDetailSensorParent plantId={plantId} />
    </QueryClientProvider>,
  );
}

function renderDailyCheck(plantId = "plant-1") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <DailyCheckNoteParent plantId={plantId} />
    </QueryClientProvider>,
  );
}

async function savePlantHumidity(value: string) {
  fireEvent.change(screen.getByLabelText("Humidity (%)"), { target: { value } });
  fireEvent.click(screen.getByTestId("plant-quick-log-save"));
}

async function saveDailyCheckPh(value: string) {
  fireEvent.change(screen.getByTestId("quicklog-note"), { target: { value: "Daily reading" } });
  fireEvent.click(screen.getByTestId("quicklog-hardware-toggle"));
  fireEvent.change(screen.getByPlaceholderText("6.2"), { target: { value } });
  fireEvent.click(screen.getByTestId("quick-log-save"));
}

beforeEach(() => {
  ledger.readings = [];
  window.sessionStorage.clear();
  saveMock.mockReset();
  storageUpload.mockReset();
  storageRemove.mockReset();
  storageUpload.mockResolvedValue({ data: { path: "p" }, error: null });
  storageRemove.mockResolvedValue({});
  saveMock.mockImplementation(async (payload: Record<string, unknown>) => {
    persistReading(payload);
    return { ok: true, growEventId: "event-1" };
  });
  Element.prototype.scrollIntoView ??= () => undefined;
});

afterEach(async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
});

describe("Quick Log audit 2026-12-24 finding 2 — readings lost reply", () => {
  it("keeps one Plant Detail reading after double-tap", async () => {
    renderPlantDetail();
    fireEvent.change(screen.getByLabelText("Humidity (%)"), { target: { value: "55" } });
    const save = screen.getByTestId("plant-quick-log-save");
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(ledger.readings.length).toBeGreaterThan(0));
    expect(readingsAt("plant-1")).toHaveLength(1);
  });

  it("reconciles a Plant Detail lost reply after reload and manual resubmit", async () => {
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      return { ok: false, reason: "network", definitiveRejected: false };
    });
    const first = renderPlantDetail();
    await savePlantHumidity("55");
    await waitFor(() => expect(ledger.readings).toHaveLength(1));
    first.unmount();

    renderPlantDetail();
    await savePlantHumidity("55");
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(1));
    expect(readingsAt("plant-1")).toHaveLength(1);
    expect(readingsAt("plant-1")[0]?.humidity).toBe("55");
  });

  it("reconciles a Daily Grow Check reading lost reply after reload and resubmit", async () => {
    saveMock.mockImplementation(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      if (ledger.readings.length === 1 && saveMock.mock.calls.length === 1) {
        return { ok: false, reason: "network", definitiveRejected: false };
      }
      return { ok: true, growEventId: "event-1" };
    });
    const first = renderDailyCheck();
    await saveDailyCheckPh("6.2");
    await waitFor(() => expect(ledger.readings).toHaveLength(1));
    first.unmount();

    renderDailyCheck();
    await saveDailyCheckPh("6.2");
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(1));
    expect(readingsAt("plant-1")).toHaveLength(1);
  });

  it("allows a different value, a different plant, and a reading outside the window", async () => {
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      return { ok: false, reason: "network", definitiveRejected: false };
    });
    const first = renderPlantDetail();
    await savePlantHumidity("55");
    await waitFor(() => expect(ledger.readings).toHaveLength(1));
    first.unmount();

    const second = renderPlantDetail();
    await savePlantHumidity("61");
    await waitFor(() => expect(readingsAt("plant-1")).toHaveLength(2));
    second.unmount();

    const otherPlant = renderPlantDetail("plant-2");
    await savePlantHumidity("55");
    await waitFor(() => expect(readingsAt("plant-2")).toHaveLength(1));
    expect(readingsAt("plant-1")).toHaveLength(2);
    otherPlant.unmount();

    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      return { ok: false, reason: "network", definitiveRejected: false };
    });
    const lost = renderPlantDetail();
    await savePlantHumidity("55");
    await waitFor(() => expect(readingsAt("plant-1")).toHaveLength(2));
    lost.unmount();

    const pendingKey = "verdant:quick-log:pending-reading:v1:user-1";
    const pending = JSON.parse(window.sessionStorage.getItem(pendingKey) ?? "null") as
      Array<{ savedAt: number }> | { savedAt: number } | null;
    expect(pending).toBeTruthy();
    const expired = Array.isArray(pending)
      ? pending.map((row) => ({ ...row, savedAt: Date.now() - 11 * 60_000 }))
      : { ...pending, savedAt: Date.now() - 11 * 60_000 };
    window.sessionStorage.setItem(pendingKey, JSON.stringify(expired));
    renderPlantDetail();
    await savePlantHumidity("55");
    await waitFor(() => expect(readingsAt("plant-1")).toHaveLength(3));
  });

  it("mints a fresh Plant Detail key when the caption changes after a lost reading reply", async () => {
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      return { ok: false, reason: "network", definitiveRejected: false };
    });
    const first = renderPlantDetail();
    fireEvent.change(screen.getByTestId("plant-quick-log-note"), {
      target: { value: "first caption" },
    });
    await savePlantHumidity("55");
    await waitFor(() => expect(ledger.readings).toHaveLength(1));
    const firstKey = String(saveMock.mock.calls[0]?.[0]?.p_idempotency_key ?? "");
    first.unmount();

    renderPlantDetail();
    fireEvent.change(screen.getByTestId("plant-quick-log-note"), {
      target: { value: "edited caption" },
    });
    await savePlantHumidity("55");
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(1));
    const secondKey = String(saveMock.mock.calls[1]?.[0]?.p_idempotency_key ?? "");
    expect(secondKey).not.toBe(firstKey);
    expect(readingsAt("plant-1")).toHaveLength(2);
  });

  it("keeps a pending Plant Detail reading after a different reading saves", async () => {
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      return { ok: false, reason: "network", definitiveRejected: false };
    });
    const first = renderPlantDetail();
    await savePlantHumidity("55");
    await waitFor(() => expect(ledger.readings).toHaveLength(1));
    const firstKey = String(saveMock.mock.calls[0]?.[0]?.p_idempotency_key ?? "");
    first.unmount();

    const second = renderPlantDetail();
    await savePlantHumidity("61");
    await waitFor(() => expect(readingsAt("plant-1")).toHaveLength(2));
    second.unmount();

    renderPlantDetail();
    await savePlantHumidity("55");
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(2));
    expect(String(saveMock.mock.calls[2]?.[0]?.p_idempotency_key ?? "")).toBe(firstKey);
    expect(readingsAt("plant-1")).toHaveLength(2);
  });

  it("mints a fresh Daily Grow Check key when the note changes after a lost reading reply", async () => {
    saveMock.mockImplementation(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      if (saveMock.mock.calls.length === 1) {
        return { ok: false, reason: "network", definitiveRejected: false };
      }
      return { ok: true, growEventId: "event-1" };
    });
    const first = renderDailyCheck();
    await saveDailyCheckPh("6.2");
    await waitFor(() => expect(ledger.readings).toHaveLength(1));
    const firstKey = String(saveMock.mock.calls[0]?.[0]?.p_idempotency_key ?? "");
    first.unmount();

    renderDailyCheck();
    fireEvent.change(screen.getByTestId("quicklog-note"), { target: { value: "Edited reading" } });
    fireEvent.click(screen.getByTestId("quicklog-hardware-toggle"));
    fireEvent.change(screen.getByPlaceholderText("6.2"), { target: { value: "6.2" } });
    fireEvent.click(screen.getByTestId("quick-log-save"));
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(1));
    expect(String(saveMock.mock.calls[1]?.[0]?.p_idempotency_key ?? "")).not.toBe(firstKey);
    expect(readingsAt("plant-1")).toHaveLength(2);
  });

  it("reuses the uploaded photo path when a Plant Detail reading reply is lost", async () => {
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      return { ok: false, reason: "network", definitiveRejected: false };
    });
    const file = new File(["leaf"], "leaf.jpg", {
      type: "image/jpeg",
      lastModified: 1_700_000_000_000,
    });
    const first = renderPlantDetail();
    fireEvent.change(screen.getByTestId("plant-quick-log-photo-input"), {
      target: { files: [file] },
    });
    await screen.findByTestId("plant-quick-log-photo-preview");
    await savePlantHumidity("55");
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    const firstPayload = saveMock.mock.calls[0]?.[0] as {
      p_idempotency_key?: string;
      p_details?: { photo_url?: string };
    };
    const firstPath = String(firstPayload.p_details?.photo_url ?? "");
    const firstKey = String(firstPayload.p_idempotency_key ?? "");
    expect(firstPath.length).toBeGreaterThan(0);
    first.unmount();

    renderPlantDetail();
    fireEvent.change(screen.getByTestId("plant-quick-log-photo-input"), {
      target: { files: [file] },
    });
    await screen.findByTestId("plant-quick-log-photo-preview");
    await savePlantHumidity("55");
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(1));
    const secondPayload = saveMock.mock.calls[1]?.[0] as {
      p_idempotency_key?: string;
      p_details?: { photo_url?: string };
    };
    expect(String(secondPayload.p_idempotency_key ?? "")).toBe(firstKey);
    expect(String(secondPayload.p_details?.photo_url ?? "")).toBe(firstPath);
    expect(readingsAt("plant-1")).toHaveLength(1);
  });

  it("does not reuse a confirmed Plant Detail reading key when cleanup cannot write", async () => {
    const originalSetItem = Storage.prototype.setItem;
    const originalRemoveItem = Storage.prototype.removeItem;
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      Storage.prototype.setItem = () => {
        throw new Error("blocked");
      };
      Storage.prototype.removeItem = () => {
        throw new Error("blocked");
      };
      return { ok: true, growEventId: "event-1" };
    });
    renderPlantDetail();
    await savePlantHumidity("55");
    await screen.findByTestId("plant-quick-log-error");
    expect(saveMock).toHaveBeenCalledTimes(1);
    await savePlantHumidity("55");
    expect(saveMock).toHaveBeenCalledTimes(1);
    Storage.prototype.setItem = originalSetItem;
    Storage.prototype.removeItem = originalRemoveItem;
  });

  it("does not reuse a confirmed Daily Grow Check reading key when cleanup cannot write", async () => {
    const originalSetItem = Storage.prototype.setItem;
    const originalRemoveItem = Storage.prototype.removeItem;
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      Storage.prototype.setItem = () => {
        throw new Error("blocked");
      };
      Storage.prototype.removeItem = () => {
        throw new Error("blocked");
      };
      return { ok: true, growEventId: "event-1" };
    });
    renderDailyCheck();
    await saveDailyCheckPh("6.2");
    await screen.findByTestId("quick-log-save-error");
    expect(saveMock).toHaveBeenCalledTimes(1);
    if (!screen.queryByPlaceholderText("6.2")) {
      fireEvent.click(screen.getByTestId("quicklog-hardware-toggle"));
    }
    fireEvent.change(screen.getByPlaceholderText("6.2"), { target: { value: "6.2" } });
    fireEvent.click(screen.getByTestId("quick-log-save"));
    expect(saveMock).toHaveBeenCalledTimes(1);
    Storage.prototype.setItem = originalSetItem;
    Storage.prototype.removeItem = originalRemoveItem;
  });

  it("does not delete a recovered Plant Detail photo when the replay is rejected", async () => {
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      return { ok: false, reason: "network", definitiveRejected: false };
    });
    const file = new File(["leaf"], "leaf.jpg", {
      type: "image/jpeg",
      lastModified: 1_700_000_000_000,
    });
    const first = renderPlantDetail();
    fireEvent.change(screen.getByTestId("plant-quick-log-photo-input"), {
      target: { files: [file] },
    });
    await screen.findByTestId("plant-quick-log-photo-preview");
    await savePlantHumidity("55");
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    first.unmount();

    saveMock.mockImplementationOnce(async () => ({
      ok: false,
      reason: "rejected",
      definitiveRejected: true,
    }));
    renderPlantDetail();
    fireEvent.change(screen.getByTestId("plant-quick-log-photo-input"), {
      target: { files: [file] },
    });
    await screen.findByTestId("plant-quick-log-photo-preview");
    await savePlantHumidity("55");
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
    expect(storageRemove).not.toHaveBeenCalled();
  });

  it("uploads a new Plant Detail photo after a definitive rejection deleted the first", async () => {
    saveMock.mockImplementationOnce(async () => ({
      ok: false,
      reason: "rejected",
      definitiveRejected: true,
    }));
    const file = new File(["leaf"], "leaf.jpg", {
      type: "image/jpeg",
      lastModified: 1_700_000_000_000,
    });
    renderPlantDetail();
    fireEvent.change(screen.getByTestId("plant-quick-log-photo-input"), {
      target: { files: [file] },
    });
    await screen.findByTestId("plant-quick-log-photo-preview");
    await savePlantHumidity("55");
    await waitFor(() => expect(storageRemove).toHaveBeenCalledTimes(1));
    expect(storageUpload).toHaveBeenCalledTimes(1);

    await savePlantHumidity("55");
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
    expect(storageUpload).toHaveBeenCalledTimes(2);
    const secondPayload = saveMock.mock.calls[1]?.[0] as { p_details?: { photo_url?: string } };
    expect(String(secondPayload.p_details?.photo_url ?? "").length).toBeGreaterThan(0);
  });

  it("keeps a failed Plant Detail cleanup fence after a different reading saves", async () => {
    const originalSetItem = Storage.prototype.setItem;
    const originalRemoveItem = Storage.prototype.removeItem;
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      Storage.prototype.setItem = () => {
        throw new Error("blocked");
      };
      Storage.prototype.removeItem = () => {
        throw new Error("blocked");
      };
      return { ok: true, growEventId: "event-1" };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={client}>
        <PlantQuickLog
          open
          onOpenChange={() => undefined}
          plantId="plant-1"
          plantName="Test Plant"
          growId="grow-1"
          tentId="tent-1"
        />
      </QueryClientProvider>,
    );
    await savePlantHumidity("55");
    await screen.findByTestId("plant-quick-log-error");
    Storage.prototype.setItem = originalSetItem;
    Storage.prototype.removeItem = originalRemoveItem;

    await savePlantHumidity("61");
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));
    await savePlantHumidity("55");
    expect(saveMock).toHaveBeenCalledTimes(2);
  });

  it("does not save a Plant Detail reading when the retry record cannot be stored", async () => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (String(key).startsWith("verdant:quick-log:pending-reading:")) {
        throw new Error("blocked");
      }
      return originalSetItem.call(this, key, value);
    };
    renderPlantDetail();
    await savePlantHumidity("55");
    await screen.findByTestId("plant-quick-log-error");
    expect(saveMock).not.toHaveBeenCalled();
    Storage.prototype.setItem = originalSetItem;
  });

  it("refreshes a confirmed Plant Detail reading when cleanup cannot write", async () => {
    const originalSetItem = Storage.prototype.setItem;
    const originalRemoveItem = Storage.prototype.removeItem;
    const created = vi.fn();
    window.addEventListener("verdant:entry-created", created);
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      Storage.prototype.setItem = () => {
        throw new Error("blocked");
      };
      Storage.prototype.removeItem = () => {
        throw new Error("blocked");
      };
      return { ok: true, growEventId: "event-1" };
    });
    renderPlantDetail();
    await savePlantHumidity("55");
    await screen.findByTestId("plant-quick-log-error");
    expect(created).toHaveBeenCalledTimes(1);
    window.removeEventListener("verdant:entry-created", created);
    Storage.prototype.setItem = originalSetItem;
    Storage.prototype.removeItem = originalRemoveItem;
  });

  it("does not save a Daily Grow Check reading when the retry record cannot be stored", async () => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (String(key).startsWith("verdant:quick-log:pending-reading:")) {
        throw new Error("blocked");
      }
      return originalSetItem.call(this, key, value);
    };
    renderDailyCheck();
    await saveDailyCheckPh("6.2");
    await screen.findByTestId("quick-log-save-error");
    expect(saveMock).not.toHaveBeenCalled();
    Storage.prototype.setItem = originalSetItem;
  });

  it("refreshes a confirmed Daily Grow Check reading when cleanup cannot write", async () => {
    const originalSetItem = Storage.prototype.setItem;
    const originalRemoveItem = Storage.prototype.removeItem;
    const created = vi.fn();
    window.addEventListener("verdant:entry-created", created);
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      Storage.prototype.setItem = () => {
        throw new Error("blocked");
      };
      Storage.prototype.removeItem = () => {
        throw new Error("blocked");
      };
      return { ok: true, growEventId: "event-1" };
    });
    renderDailyCheck();
    await saveDailyCheckPh("6.2");
    await screen.findByTestId("quick-log-save-error");
    expect(created).toHaveBeenCalledTimes(1);
    window.removeEventListener("verdant:entry-created", created);
    Storage.prototype.setItem = originalSetItem;
    Storage.prototype.removeItem = originalRemoveItem;
  });

  it("reconciles a Plant Detail lost reply when the retyped humidity is 55.0", async () => {
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      return { ok: false, reason: "network", definitiveRejected: false };
    });
    const first = renderPlantDetail();
    await savePlantHumidity("55");
    await waitFor(() => expect(ledger.readings).toHaveLength(1));
    first.unmount();

    renderPlantDetail();
    await savePlantHumidity("55.0");
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(1));
    expect(readingsAt("plant-1")).toHaveLength(1);
  });

  it("reconciles a Daily Grow Check lost reply when the retyped pH is 6.20", async () => {
    saveMock.mockImplementation(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      if (ledger.readings.length === 1 && saveMock.mock.calls.length === 1) {
        return { ok: false, reason: "network", definitiveRejected: false };
      }
      return { ok: true, growEventId: "event-1" };
    });
    const first = renderDailyCheck();
    await saveDailyCheckPh("6.2");
    await waitFor(() => expect(ledger.readings).toHaveLength(1));
    first.unmount();

    renderDailyCheck();
    await saveDailyCheckPh("6.20");
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(1));
    expect(readingsAt("plant-1")).toHaveLength(1);
  });

  it("mints a new Plant Detail key after cleanup failure once the window expires", async () => {
    const originalSetItem = Storage.prototype.setItem;
    const originalRemoveItem = Storage.prototype.removeItem;
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      Storage.prototype.setItem = () => {
        throw new Error("blocked");
      };
      Storage.prototype.removeItem = () => {
        throw new Error("blocked");
      };
      return { ok: true, growEventId: "event-1" };
    });
    renderPlantDetail();
    await savePlantHumidity("55");
    await screen.findByTestId("plant-quick-log-error");
    const firstKey = String(
      (saveMock.mock.calls[0]?.[0] as { p_idempotency_key?: string }).p_idempotency_key ?? "",
    );
    Storage.prototype.setItem = originalSetItem;
    Storage.prototype.removeItem = originalRemoveItem;
    const pendingKey = "verdant:quick-log:pending-reading:v1:user-1";
    const pending = JSON.parse(window.sessionStorage.getItem(pendingKey) ?? "null") as
      | Array<{ savedAt: number }>
      | { savedAt: number }
      | null;
    expect(pending).toBeTruthy();
    const expired = Array.isArray(pending)
      ? pending.map((row) => ({ ...row, savedAt: Date.now() - 11 * 60_000 }))
      : { ...pending, savedAt: Date.now() - 11 * 60_000 };
    window.sessionStorage.setItem(pendingKey, JSON.stringify(expired));
    await savePlantHumidity("55");
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(1));
    const secondKey = String(
      (saveMock.mock.calls[1]?.[0] as { p_idempotency_key?: string }).p_idempotency_key ?? "",
    );
    expect(secondKey).not.toBe(firstKey);
    expect(readingsAt("plant-1")).toHaveLength(2);
  });

  it("mints a new Daily Grow Check key after cleanup failure once the window expires", async () => {
    const originalSetItem = Storage.prototype.setItem;
    const originalRemoveItem = Storage.prototype.removeItem;
    saveMock.mockImplementationOnce(async (payload: Record<string, unknown>) => {
      persistReading(payload);
      Storage.prototype.setItem = () => {
        throw new Error("blocked");
      };
      Storage.prototype.removeItem = () => {
        throw new Error("blocked");
      };
      return { ok: true, growEventId: "event-1" };
    });
    renderDailyCheck();
    await saveDailyCheckPh("6.2");
    await screen.findByTestId("quick-log-save-error");
    const firstKey = String(
      (saveMock.mock.calls[0]?.[0] as { p_idempotency_key?: string }).p_idempotency_key ?? "",
    );
    Storage.prototype.setItem = originalSetItem;
    Storage.prototype.removeItem = originalRemoveItem;
    const pendingKey = "verdant:quick-log:pending-reading:v1:user-1";
    const pending = JSON.parse(window.sessionStorage.getItem(pendingKey) ?? "null") as
      | Array<{ savedAt: number }>
      | { savedAt: number }
      | null;
    expect(pending).toBeTruthy();
    const expired = Array.isArray(pending)
      ? pending.map((row) => ({ ...row, savedAt: Date.now() - 11 * 60_000 }))
      : { ...pending, savedAt: Date.now() - 11 * 60_000 };
    window.sessionStorage.setItem(pendingKey, JSON.stringify(expired));
    const storedAfterExpire = JSON.parse(window.sessionStorage.getItem(pendingKey) ?? "null") as
      | Array<{ savedAt: number }>
      | { savedAt: number }
      | null;
    const expiredSavedAt = Array.isArray(storedAfterExpire)
      ? storedAfterExpire[0]?.savedAt
      : storedAfterExpire?.savedAt;
    expect(expiredSavedAt).toBeLessThan(Date.now() - 10 * 60_000);
    fireEvent.click(screen.getByTestId("quick-log-post-save-another"));
    await saveDailyCheckPh("6.2");
    await waitFor(() => expect(saveMock.mock.calls.length).toBeGreaterThan(1));
    const secondKey = String(
      (saveMock.mock.calls[1]?.[0] as { p_idempotency_key?: string }).p_idempotency_key ?? "",
    );
    expect(secondKey).not.toBe(firstKey);
    expect(readingsAt("plant-1")).toHaveLength(2);
  });

  it("keeps unexpired unconfirmed readings when a new reading is remembered", () => {
    const now = Date.now();
    for (let index = 0; index < 20; index += 1) {
      expect(
        QuickLogReadingLostReplyRecovery.remember({
          ownerId: "user-1",
          plantId: "plant-1",
          signature: `sig-${index}`,
          key: `key-${index}`,
          savedAt: now,
        }),
      ).toBe(true);
    }
    expect(
      QuickLogReadingLostReplyRecovery.remember({
        ownerId: "user-1",
        plantId: "plant-1",
        signature: "sig-new",
        key: "key-new",
        savedAt: now,
      }),
    ).toBe(true);
    const stored = JSON.parse(
      window.sessionStorage.getItem("verdant:quick-log:pending-reading:v1:user-1") ?? "[]",
    ) as Array<{ signature: string }>;
    expect(stored).toHaveLength(21);
    expect(stored.some((row) => row.signature === "sig-0")).toBe(true);
    expect(stored.some((row) => row.signature === "sig-new")).toBe(true);
  });
});
