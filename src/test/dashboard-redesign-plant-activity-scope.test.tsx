import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";

const activityPlantIds = vi.fn();

vi.mock("@/hooks/useQuickLogV2Save", () => ({
  useQuickLogV2Save: () => ({
    save: async () => ({ ok: true, growEventId: "evt-1" }),
  }),
}));

vi.mock("@/hooks/useGrowData", () => ({
  useGrowPlants: () => ({
    data: [
      {
        id: "plant-a",
        name: "Maple",
        strain: "",
        tentId: "tent-a",
        stage: "veg",
        startedAt: "2026-11-01T00:00:00.000Z",
        health: "unknown",
        photo: "",
        lastNote: "",
        growId: "grow-a",
      },
      {
        id: "plant-b",
        name: "Cedar",
        strain: "",
        tentId: "tent-b",
        stage: "flower",
        startedAt: "2026-11-01T00:00:00.000Z",
        health: "unknown",
        photo: "",
        lastNote: "",
        growId: "grow-b",
      },
    ],
  }),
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

vi.mock("@/hooks/useTentPlantRosterActivity", () => ({
  useTentPlantRosterActivity: (plants: ReadonlyArray<{ id: string }> | null | undefined) => {
    activityPlantIds((plants ?? []).map((plant) => plant.id));
    return {
      byPlantId: {},
      rows: [],
      readStateByPlantId: {},
      isLoading: false,
      isError: false,
    };
  },
}));

vi.mock("@/hooks/useDashboardScopedData", () => ({
  readDashboardRecent: async () => ({ status: "ok", items: [] }),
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

describe("dashboard redesign plant activity scope", () => {
  it("reads diary activity only for plants in the active grow", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <DashboardRedesignMount
            growId="grow-a"
            growName="Grow A"
            tents={[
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
            ]}
            plants={[]}
            readingsByTent={{}}
            recentItems={[]}
            pendingItems={[]}
            alerts={[]}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Tent A" })).toBeInTheDocument();
    const queried = activityPlantIds.mock.calls.at(-1)?.[0] as string[];
    expect(queried).toEqual(["plant-a"]);
    expect(queried).not.toContain("plant-b");
  });
});
