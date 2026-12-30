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

describe("dashboard redesign grow switch", () => {
  it("drops a tent from the previous grow when the mounted page switches grows", async () => {
    const onSave = vi.fn(async (_request: DashboardRedesignSaveRequest) => true);
    const shared = {
      changeTents: [TENT_A, TENT_B],
      plants: [],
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
          growName="Grow A"
          growId="grow-a"
          preferredTentId="tent-a"
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Tent A" })).toBeInTheDocument();
    rerender(
      <MemoryRouter>
        <DashboardRedesignSurface
          {...shared}
          tents={[TENT_B]}
          growName="Grow B"
          growId="grow-b"
          preferredTentId="tent-a"
        />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { name: "Tent B" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Tent A" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.note }));
    fireEvent.change(await screen.findByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Now on grow B" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent B") }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      tentId: "tent-b",
      growId: "grow-b",
    });
  });

  it("returns to the current grow after Change picked another grow's tent", async () => {
    const onSave = vi.fn(async (_request: DashboardRedesignSaveRequest) => true);
    const onSelectTent = vi.fn();
    const shared = {
      changeTents: [TENT_A, TENT_B],
      plants: [],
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
      onSelectTent,
    };
    const { rerender } = render(
      <MemoryRouter>
        <DashboardRedesignSurface
          {...shared}
          tents={[TENT_A]}
          growName="Grow A"
          growId="grow-a"
          preferredTentId="tent-a"
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.change }));
    fireEvent.click(screen.getByRole("button", { name: "Tent B · Grow B" }));
    expect(onSelectTent).toHaveBeenCalledWith(expect.objectContaining({ id: "tent-b", growId: "grow-b" }));
    expect(screen.getByRole("heading", { name: "Tent A" })).toBeInTheDocument();
    rerender(
      <MemoryRouter>
        <DashboardRedesignSurface
          {...shared}
          tents={[TENT_B]}
          growName="Grow B"
          growId="grow-b"
          preferredTentId="tent-b"
        />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { name: "Tent B" })).toBeInTheDocument();
    rerender(
      <MemoryRouter>
        <DashboardRedesignSurface
          {...shared}
          tents={[TENT_A]}
          growName="Grow A"
          growId="grow-a"
          preferredTentId="tent-b"
        />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { name: "Tent A" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Tent B" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.note }));
    fireEvent.change(await screen.findByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Back on grow A" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent A") }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      tentId: "tent-a",
      growId: "grow-a",
    });
  });
});
