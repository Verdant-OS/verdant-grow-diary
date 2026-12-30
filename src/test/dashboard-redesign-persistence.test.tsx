import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";

const STORE_KEY = "dashboard-redesign-persisted-logs";

interface StoredLog {
  action: string;
  targetId: string;
  tentId: string | null;
  growId: string | null;
  note: string | null;
  volumeMl: number | null;
}

function readStore(): StoredLog[] {
  const raw = sessionStorage.getItem(STORE_KEY);
  return raw ? (JSON.parse(raw) as StoredLog[]) : [];
}

function writeStore(rows: StoredLog[]) {
  sessionStorage.setItem(STORE_KEY, JSON.stringify(rows));
}

vi.mock("@/hooks/useQuickLogV2Save", () => ({
  useQuickLogV2Save: () => ({
    save: async (payload: {
      p_action: string;
      p_target_id: string;
      p_note: string | null;
      p_volume_ml: number | null;
    }) => {
      const rows = readStore();
      rows.push({
        action: payload.p_action,
        targetId: payload.p_target_id,
        tentId: payload.p_target_id,
        growId: "grow-b",
        note: payload.p_note,
        volumeMl: payload.p_volume_ml,
      });
      writeStore(rows);
      return {
        ok: true,
        growEventId: `evt-${rows.length}`,
        persistedNote: payload.p_note,
        serverOccurredAt: "2026-12-27T12:00:00.000Z",
      };
    },
  }),
}));

vi.mock("@/hooks/useGrowData", () => ({
  useGrowPlants: () => ({ data: [] }),
  useGrowTents: () => ({
    data: [
      {
        id: "tent-a",
        name: "Tent A",
        brand: "",
        size: "",
        stage: "veg",
        light: { on: false, schedule: "", wattage: 0 },
        alertCount: 0,
        growId: "grow-a",
      },
      {
        id: "tent-b",
        name: "Tent B",
        brand: "",
        size: "",
        stage: "flower",
        light: { on: false, schedule: "", wattage: 0 },
        alertCount: 0,
        growId: "grow-b",
      },
    ],
  }),
}));

vi.mock("@/hooks/useDashboardScopedData", () => ({
  readDashboardRecent: async () => ({
    status: "ok",
    items: readStore().map((row, index) => ({
      id: `stored-${index}`,
      kind: "diary",
      ts: "2026-12-27T12:00:00.000Z",
      title: row.note ?? `${row.action} ${row.volumeMl ?? ""}`.trim(),
      detail: row.targetId,
    })),
  }),
}));

vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [
      { id: "grow-a", name: "Grow A", started_at: "2026-11-01T00:00:00.000Z" },
      { id: "grow-b", name: "Grow B", started_at: "2026-11-01T00:00:00.000Z" },
    ],
  }),
}));

import DashboardRedesignMount from "@/components/DashboardRedesignMount";

const TENTS = [
  {
    id: "tent-a",
    name: "Tent A",
    brand: "",
    size: "",
    stage: "veg" as const,
    light: { on: false, schedule: "", wattage: 0 },
    alertCount: 0,
    growId: "grow-a",
  },
  {
    id: "tent-b",
    name: "Tent B",
    brand: "",
    size: "",
    stage: "flower" as const,
    light: { on: false, schedule: "", wattage: 0 },
    alertCount: 0,
    growId: "grow-b",
  },
];

function renderMount() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DashboardRedesignMount
          growId="grow-a"
          growName="Grow A"
          tents={TENTS}
          plants={[]}
          readingsByTent={{}}
          recentItems={readStore().map((row, index) => ({
            id: `stored-${index}`,
            kind: "diary",
            ts: "2026-12-27T12:00:00.000Z",
            title: row.note ?? `${row.action} ${row.volumeMl ?? ""}`.trim(),
            detail: row.targetId,
          }))}
          pendingItems={[]}
          alerts={[]}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("dashboard redesign persistence", () => {
  beforeEach(() => {
    sessionStorage.removeItem(STORE_KEY);
  });

  it("saves a note and a water log to the tent on screen and reads them back after remount", async () => {
    const first = renderMount();
    fireEvent.click(screen.getByRole("tab", { name: "Tent B" }));
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.note }));
    fireEvent.change(screen.getByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Persisted tent B note" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent B") }));
    expect(
      await screen.findByTestId("dashboard-redesign-confirmation", {}, { timeout: 5000 }),
    ).toHaveTextContent("Note saved to Tent B.");

    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.water }));
    fireEvent.change(screen.getByLabelText(DASHBOARD_REDESIGN_COPY.waterAmount), {
      target: { value: "500" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent B") }));
    expect(
      await screen.findByTestId("dashboard-redesign-confirmation", {}, { timeout: 5000 }),
    ).toHaveTextContent("Water saved to Tent B.");

    const stored = readStore();
    expect(stored).toHaveLength(2);
    expect(stored[0]).toMatchObject({
      action: "note",
      targetId: "tent-b",
      note: "Persisted tent B note",
    });
    expect(stored[1]).toMatchObject({
      action: "water",
      targetId: "tent-b",
      volumeMl: 500,
    });

    first.unmount();
    renderMount();
    expect(screen.getByText("Persisted tent B note")).toBeInTheDocument();
    expect(screen.getByText("water 500")).toBeInTheDocument();
  });
});
