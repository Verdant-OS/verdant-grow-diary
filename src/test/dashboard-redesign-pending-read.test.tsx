import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import type { PendingAction, PendingState } from "@/hooks/useDashboardScopedData";

const readPending = vi.hoisted(() => vi.fn<(growId: string) => Promise<PendingState>>());

vi.mock("@/hooks/useQuickLogV2Save", () => ({
  useQuickLogV2Save: () => ({ save: async () => ({ ok: true, growEventId: "evt-1" }) }),
}));
vi.mock("@/hooks/useGrowData", () => ({
  useGrowPlants: () => ({ data: [] }),
  useGrowTents: () => ({ data: [] }),
}));
vi.mock("@/hooks/useDashboardScopedData", () => ({
  readDashboardRecent: async () => ({ status: "ok", items: [] }),
  readDashboardPending: readPending,
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [
      { id: "grow-a", name: "Grow A", started_at: "2026-11-01T00:00:00.000Z" },
      { id: "grow-b", name: "Grow B", started_at: "2026-11-01T00:00:00.000Z" },
    ],
  }),
}));

import DashboardRedesignMount, {
  type DashboardRedesignMountProps,
} from "@/components/DashboardRedesignMount";

const tent = (id: string, name: string, growId: string) => ({
  id,
  name,
  brand: "",
  size: "",
  stage: "veg" as const,
  light: { on: false, schedule: "", wattage: 0 },
  alertCount: 0,
  growId,
});
const TENTS = [tent("tent-a", "Tent A", "grow-a"), tent("tent-b", "Tent B", "grow-b")];

const suggestion = (id: string, change: string): PendingAction => ({
  id,
  risk_level: "low",
  suggested_change: change,
  reason: "",
  created_at: "2026-12-30T12:00:00.000Z",
  tent_id: null,
  plant_id: null,
  source: "alert",
  status: "pending_approval",
});

function deferred() {
  let resolve!: (state: PendingState) => void;
  const promise = new Promise<PendingState>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function renderMount(overrides: Partial<DashboardRedesignMountProps> = {}) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <DashboardRedesignMount
          growId="grow-a"
          growName="Grow A"
          tents={TENTS}
          plants={[]}
          readingsByTent={{}}
          recentItems={[]}
          pendingItems={[]}
          alerts={[]}
          pendingKnown={false}
          pendingGrowId={null}
          {...overrides}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const note = () => screen.queryByTestId("dashboard-redesign-attention-note");

describe("dashboard redesign pending-suggestion read", () => {
  beforeEach(() => {
    sessionStorage.clear();
    readPending.mockReset();
  });

  it("reads the active grow's suggestions when the page has no grow scope", async () => {
    const read = deferred();
    readPending.mockReturnValue(read.promise);
    renderMount();
    expect(readPending).toHaveBeenCalledTimes(1);
    expect(readPending).toHaveBeenCalledWith("grow-a");
    // Until the read lands the list is marked incomplete, never empty.
    expect(note()).toHaveTextContent(DASHBOARD_REDESIGN_COPY.needsAttentionPartialSuggestions);
    await act(async () => {
      read.resolve({ status: "ok", items: [suggestion("s-a", "Raise the light 5 cm")] });
    });
    expect(screen.getByText("Raise the light 5 cm")).toBeInTheDocument();
    expect(note()).toBeNull();
  });

  it("does not read again when the page already read this grow", () => {
    renderMount({
      pendingKnown: true,
      pendingGrowId: "grow-a",
      pendingItems: [suggestion("s-page", "Page suggestion")],
    });
    expect(readPending).not.toHaveBeenCalled();
    expect(screen.getByText("Page suggestion")).toBeInTheDocument();
  });

  it.each([
    ["reports unavailable", () => Promise.resolve<PendingState>({ status: "unavailable" })],
    ["rejects", () => Promise.reject(new Error("offline"))],
  ])("marks the list incomplete when the read %s", async (_label, result) => {
    readPending.mockImplementation(result);
    renderMount();
    await waitFor(() => expect(readPending).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(note()).toHaveTextContent(DASHBOARD_REDESIGN_COPY.needsAttentionPartialSuggestions);
    expect(screen.queryByText(DASHBOARD_REDESIGN_COPY.needsAttentionEmpty)).toBeNull();
  });

  it("ignores a read that lands after the grower moved to another grow", async () => {
    const growA = deferred();
    const growB = deferred();
    readPending.mockImplementation((growId) => (growId === "grow-a" ? growA : growB).promise);
    renderMount();
    fireEvent.click(screen.getByRole("tab", { name: /Tent B/ }));
    expect(readPending.mock.calls.map(([growId]) => growId)).toEqual(["grow-a", "grow-b"]);
    await act(async () => {
      growB.resolve({ status: "ok", items: [suggestion("s-b", "Grow B suggestion")] });
    });
    expect(screen.getByText("Grow B suggestion")).toBeInTheDocument();
    // The slower grow A response must not replace what is on screen.
    await act(async () => {
      growA.resolve({ status: "ok", items: [suggestion("s-a", "Grow A suggestion")] });
    });
    expect(screen.getByText("Grow B suggestion")).toBeInTheDocument();
    expect(screen.queryByText("Grow A suggestion")).toBeNull();
    expect(note()).toBeNull();
  });
});
