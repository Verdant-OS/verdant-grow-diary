import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";

const saveCalls: Array<{ telemetryIntent?: string; verifyPersistedNote?: boolean }> = [];

vi.mock("@/hooks/useQuickLogV2Save", () => ({
  useQuickLogV2Save: () => ({
    save: async (
      payload: { p_action: string; p_note: string | null },
      options: { telemetryIntent?: string; verifyPersistedNote?: boolean } = {},
    ) => {
      saveCalls.push({
        telemetryIntent: options.telemetryIntent,
        verifyPersistedNote: options.verifyPersistedNote,
      });
      return {
        ok: true,
        growEventId: `evt-${saveCalls.length}`,
        persistedNote: payload.p_note,
        serverOccurredAt: "2026-12-29T12:00:00.000Z",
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
    ],
  }),
}));

vi.mock("@/hooks/useDashboardScopedData", () => ({
  readDashboardRecent: async () => ({ status: "ok", items: [] }),
}));

vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: "grow-a", name: "Grow A", started_at: "2026-11-01T00:00:00.000Z" }],
  }),
}));

import DashboardRedesignMount from "@/components/DashboardRedesignMount";

function renderMount() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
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
}

describe("dashboard redesign save telemetry", () => {
  beforeEach(() => {
    saveCalls.length = 0;
  });

  it("passes note on a confirmed Note save and water on a confirmed Water save", async () => {
    renderMount();
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.note }));
    fireEvent.change(screen.getByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Leaves look even" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent A") }));
    expect(
      await screen.findByTestId("dashboard-redesign-confirmation", {}, { timeout: 5000 }),
    ).toHaveTextContent("Note saved to Tent A.");
    expect(saveCalls).toHaveLength(1);
    expect(saveCalls[0]?.telemetryIntent).toBe("note");

    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.water }));
    fireEvent.change(screen.getByLabelText(DASHBOARD_REDESIGN_COPY.waterAmount), {
      target: { value: "500" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent A") }));
    expect(
      await screen.findByTestId("dashboard-redesign-confirmation", {}, { timeout: 5000 }),
    ).toHaveTextContent("Water saved to Tent A.");
    expect(saveCalls).toHaveLength(2);
    expect(saveCalls[1]?.telemetryIntent).toBe("water");
  });
});
