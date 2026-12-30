/**
 * Follow-up to the Dec 24 2026 Quick Log audit (#3279).
 * When a confirmed reading cannot clear its retry record, Plant Detail and
 * Daily Grow Check tell the grower to check Timeline and not to save the
 * same reading again for 10 minutes. They do not tell the grower to refresh.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import PlantQuickLog from "@/components/PlantQuickLog";
import QuickLog from "@/components/QuickLog";

const CLEANUP_FAILURE_COPY =
  "Your reading was saved, but Verdant could not clear the retry record. Check Timeline, and do not save the same reading again for 10 minutes.";
const OLD_REFRESH_COPY = "Refresh before saving the same reading again.";

const saveMock = vi.fn();
const originalSetItem = Storage.prototype.setItem;
const originalRemoveItem = Storage.prototype.removeItem;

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
    data: [{ id: "plant-1", name: "Test Plant", tent_id: "tent-1", grow_id: "grow-1" }],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({ data: [{ id: "tent-1", name: "Tent 1", grow_id: "grow-1" }] }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: vi.fn().mockResolvedValue({ data: { path: "p" }, error: null }),
        remove: vi.fn().mockResolvedValue({}),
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

function PlantDetailSensorParent() {
  const [open, setOpen] = useState(true);
  return (
    <PlantQuickLog
      open={open}
      onOpenChange={setOpen}
      plantId="plant-1"
      plantName="Test Plant"
      growId="grow-1"
      tentId="tent-1"
    />
  );
}

function DailyCheckNoteParent() {
  const [open, setOpen] = useState(true);
  return (
    <QuickLog
      open={open}
      onOpenChange={setOpen}
      prefill={{ plantId: "plant-1", growId: "grow-1", tentId: "tent-1" }}
    />
  );
}

function renderWithClient(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

function blockRetryRecordCleanup() {
  saveMock.mockImplementationOnce(async () => {
    Storage.prototype.setItem = () => {
      throw new Error("blocked");
    };
    Storage.prototype.removeItem = () => {
      throw new Error("blocked");
    };
    return { ok: true, growEventId: "event-1" };
  });
}

async function savePlantHumidity(value: string) {
  fireEvent.change(screen.getByLabelText("Humidity (%)"), { target: { value } });
  fireEvent.click(screen.getByTestId("plant-quick-log-save"));
}

async function saveDailyCheckPh(value: string) {
  fireEvent.change(screen.getByTestId("quicklog-note"), { target: { value: "Daily reading" } });
  if (!screen.queryByPlaceholderText("6.2")) {
    fireEvent.click(screen.getByTestId("quicklog-hardware-toggle"));
  }
  fireEvent.change(screen.getByPlaceholderText("6.2"), { target: { value } });
  fireEvent.click(screen.getByTestId("quick-log-save"));
}

function expectCleanupCopy(testId: string) {
  const message = screen.getByTestId(testId);
  expect(message).toHaveTextContent(CLEANUP_FAILURE_COPY);
  expect(message).not.toHaveTextContent(OLD_REFRESH_COPY);
  expect(message.textContent ?? "").not.toMatch(/refresh/i);
}

beforeEach(() => {
  window.sessionStorage.clear();
  saveMock.mockReset();
  saveMock.mockResolvedValue({ ok: true, growEventId: "event-1" });
  Element.prototype.scrollIntoView ??= () => undefined;
});

afterEach(() => {
  Storage.prototype.setItem = originalSetItem;
  Storage.prototype.removeItem = originalRemoveItem;
  window.sessionStorage.clear();
});

describe("Quick Log audit follow-up cleanup-failure copy", () => {
  it("tells Plant Detail to check Timeline after cleanup cannot write", async () => {
    blockRetryRecordCleanup();
    renderWithClient(<PlantDetailSensorParent />);
    await savePlantHumidity("55");
    await screen.findByTestId("plant-quick-log-error");
    expectCleanupCopy("plant-quick-log-error");
    expect(saveMock).toHaveBeenCalledTimes(1);

    await savePlantHumidity("55");
    expectCleanupCopy("plant-quick-log-error");
    expect(saveMock).toHaveBeenCalledTimes(1);
  });

  it("tells Daily Grow Check to check Timeline after cleanup cannot write", async () => {
    blockRetryRecordCleanup();
    renderWithClient(<DailyCheckNoteParent />);
    await saveDailyCheckPh("6.2");
    await screen.findByTestId("quick-log-save-error");
    expectCleanupCopy("quick-log-save-error");
    expect(saveMock).toHaveBeenCalledTimes(1);

    await saveDailyCheckPh("6.2");
    expectCleanupCopy("quick-log-save-error");
    expect(saveMock).toHaveBeenCalledTimes(1);
  });
});
