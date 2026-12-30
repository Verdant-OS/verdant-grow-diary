import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import DashboardRedesignSurface, {
  type DashboardRedesignSaveRequest,
} from "@/components/DashboardRedesignSurface";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";

const TENT_A = {
  id: "tent-a",
  name: "Tent A",
  growId: "grow-a",
  growName: "Grow A",
  stage: "veg",
};

const TENT_B = {
  id: "tent-b",
  name: "Tent B",
  growId: "grow-b",
  growName: "Grow B",
  stage: "flower",
};

const PLANT_A = { id: "plant-a", name: "Maple", tentId: "tent-a", lastNote: "", stage: "veg" };
const PLANT_B = { id: "plant-b", name: "Cedar", tentId: "tent-b", lastNote: "", stage: "flower" };

describe("dashboard redesign plant target after a grow change", () => {
  it("saves after a plant note is open and the mounted page switches grows", async () => {
    const onSave = vi.fn(async (_request: DashboardRedesignSaveRequest) => true);
    const shared = {
      changeTents: [TENT_A, TENT_B],
      readingsByTent: {},
      recent: [],
      alerts: [],
      pending: [],
      weekLabel: "week 5",
      timelineHref: "/timeline",
      sensorsHref: "/sensors",
      manualHref: "/sensors#manual-reading",
      csvHref: "/sensors#csv-import",
      alertsHref: "/alerts",
      actionsHref: "/actions",
      doctorHref: "/doctor",
      confirmation: null,
      onSave,
      onOpenFeed: vi.fn(),
      onOpenExistingLog: vi.fn(),
    };
    const { rerender } = render(
      <MemoryRouter>
        <DashboardRedesignSurface
          {...shared}
          tents={[TENT_A]}
          plants={[PLANT_A]}
          growName="Grow A"
          growId="grow-a"
          preferredTentId="tent-a"
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Note Maple" }));
    fireEvent.change(await screen.findByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Maple looks even" },
    });
    rerender(
      <MemoryRouter>
        <DashboardRedesignSurface
          {...shared}
          tents={[TENT_B]}
          plants={[PLANT_B]}
          growName="Grow B"
          growId="grow-b"
          preferredTentId="tent-a"
        />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { name: "Tent B" })).toBeInTheDocument();
    fireEvent.change(await screen.findByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Now on grow B" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent B") }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      action: "note",
      tentId: "tent-b",
      growId: "grow-b",
      plantId: null,
      note: "Now on grow B",
    });
  });
});
