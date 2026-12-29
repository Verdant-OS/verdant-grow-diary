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

describe("dashboard redesign grow scope", () => {
  it("does not select or save to a tent from another grow restored on this grow page", async () => {
    const onSave = vi.fn(async (_request: DashboardRedesignSaveRequest) => true);
    render(
      <MemoryRouter>
        <DashboardRedesignSurface
          tents={[TENT_A]}
          changeTents={[TENT_A, TENT_B]}
          plants={[]}
          readingsByTent={{}}
          recent={[]}
          alerts={[]}
          pending={[]}
          weekLabel="week 5"
          growName="Grow A"
          timelineHref="/timeline"
          sensorsHref="/sensors"
          manualHref="/sensors#manual-reading"
          csvHref="/sensors#csv-import"
          alertsHref="/alerts"
          actionsHref="/actions"
          doctorHref="/doctor"
          preferredTentId="tent-b"
          confirmation={null}
          onSave={onSave}
          onOpenFeed={vi.fn()}
          onOpenExistingLog={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Tent A" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Tent B" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.note }));
    fireEvent.change(await screen.findByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Stay on grow A" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent A") }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      tentId: "tent-a",
      growId: "grow-a",
    });
  });

  it("shows a saved PPFD on the Light tile and keeps a missing light state honest", () => {
    const { rerender } = render(
      <MemoryRouter>
        <DashboardRedesignSurface
          tents={[TENT_A]}
          changeTents={[TENT_A]}
          plants={[]}
          readingsByTent={{
            "tent-a": [
              {
                label: "PPFD",
                value: "640 µmol",
                source: "manual",
                ageLabel: "2m ago",
                capturedAtMs: 1,
              },
            ],
          }}
          recent={[]}
          alerts={[]}
          pending={[]}
          weekLabel="week 5"
          growName="Grow A"
          timelineHref="/timeline"
          sensorsHref="/sensors"
          manualHref="/sensors#manual-reading"
          csvHref="/sensors#csv-import"
          alertsHref="/alerts"
          actionsHref="/actions"
          doctorHref="/doctor"
          confirmation={null}
          onSave={vi.fn(async () => true)}
          onOpenFeed={vi.fn()}
          onOpenExistingLog={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("640 µmol")).toBeInTheDocument();
    rerender(
      <MemoryRouter>
        <DashboardRedesignSurface
          tents={[TENT_A]}
          changeTents={[TENT_A]}
          plants={[]}
          readingsByTent={{}}
          recent={[]}
          alerts={[]}
          pending={[]}
          weekLabel="week 5"
          growName="Grow A"
          timelineHref="/timeline"
          sensorsHref="/sensors"
          manualHref="/sensors#manual-reading"
          csvHref="/sensors#csv-import"
          alertsHref="/alerts"
          actionsHref="/actions"
          doctorHref="/doctor"
          confirmation={null}
          onSave={vi.fn(async () => true)}
          onOpenFeed={vi.fn()}
          onOpenExistingLog={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.queryByText("640 µmol")).toBeNull();
    expect(screen.getAllByText(DASHBOARD_REDESIGN_COPY.missing).length).toBeGreaterThan(0);
  });

  it("shows the latest diary log and does not call an unread plant unlogged", () => {
    render(
      <MemoryRouter>
        <DashboardRedesignSurface
          tents={[TENT_A]}
          changeTents={[TENT_A]}
          plants={[
            {
              id: "plant-a",
              name: "Maple",
              tentId: "tent-a",
              lastNote: "Leaves look even",
              lastLogKnown: true,
              stage: "veg",
            },
            {
              id: "plant-b",
              name: "Cedar",
              tentId: "tent-a",
              lastNote: "",
              lastLogKnown: false,
              stage: "veg",
            },
          ]}
          readingsByTent={{}}
          recent={[]}
          alerts={[]}
          pending={[]}
          weekLabel="week 5"
          growName="Grow A"
          timelineHref="/timeline"
          sensorsHref="/sensors"
          manualHref="/sensors#manual-reading"
          csvHref="/sensors#csv-import"
          alertsHref="/alerts"
          actionsHref="/actions"
          doctorHref="/doctor"
          confirmation={null}
          onSave={vi.fn(async () => true)}
          onOpenFeed={vi.fn()}
          onOpenExistingLog={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(
      screen.getByText(DASHBOARD_REDESIGN_COPY.lastLog("Leaves look even")),
    ).toBeInTheDocument();
    expect(screen.getByText(DASHBOARD_REDESIGN_COPY.logHistoryUnavailable)).toBeInTheDocument();
    expect(screen.queryByText(DASHBOARD_REDESIGN_COPY.noLogYet)).toBeNull();
  });

  it("opens the existing targets editor from Edit targets", () => {
    const onEditTargets = vi.fn();
    render(
      <MemoryRouter>
        <DashboardRedesignSurface
          tents={[TENT_A]}
          changeTents={[TENT_A]}
          plants={[]}
          readingsByTent={{}}
          recent={[]}
          alerts={[]}
          pending={[]}
          weekLabel="week 5"
          growName="Grow A"
          timelineHref="/timeline"
          sensorsHref="/sensors"
          manualHref="/sensors#manual-reading"
          csvHref="/sensors#csv-import"
          alertsHref="/alerts"
          actionsHref="/actions"
          doctorHref="/doctor"
          confirmation={null}
          onSave={vi.fn(async () => true)}
          onOpenFeed={vi.fn()}
          onOpenExistingLog={vi.fn()}
          onEditTargets={onEditTargets}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText(DASHBOARD_REDESIGN_COPY.targets));
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.editTargets }));
    expect(onEditTargets).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("link", { name: DASHBOARD_REDESIGN_COPY.editTargets })).toBeNull();
  });
});
