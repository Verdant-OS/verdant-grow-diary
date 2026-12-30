import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import DashboardRedesignSurface, {
  type DashboardRedesignSaveRequest,
} from "@/components/DashboardRedesignSurface";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import {
  dashboardRedesignLogBarBottom,
  DASHBOARD_REDESIGN_GAP_SEAL_CLASS,
} from "@/lib/dashboardRedesignRules";

const TENTS = [
  {
    id: "tent-a",
    name: "Tent A",
    growId: "grow-a",
    growName: "Grow A",
    stage: "veg",
  },
  {
    id: "tent-b",
    name: "Tent B",
    growId: "grow-b",
    growName: "Grow B",
    stage: "flower",
  },
];

const PLANTS = [
  { id: "plant-b", name: "Cedar", tentId: "tent-b", lastNote: "", stage: "flower" },
  { id: "plant-a", name: "Maple", tentId: "tent-a", lastNote: "", stage: "veg" },
];

function renderSurface(onSave = vi.fn(async (_request: DashboardRedesignSaveRequest) => true)) {
  render(
    <MemoryRouter>
      <DashboardRedesignSurface
        tents={TENTS}
        changeTents={TENTS}
        plants={PLANTS}
        readingsByTent={{}}
        recent={[{ id: "r1", title: "Note leaves look even", detail: "Tent B" }]}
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
        confirmation="Note saved to Tent B."
        onSave={onSave}
        onOpenFeed={vi.fn()}
        onOpenExistingLog={vi.fn()}
      />
    </MemoryRouter>,
  );
  return onSave;
}

describe("dashboard redesign surface", () => {
  it("keeps Grow, Timeline, and Library reachable and lists current destinations", () => {
    renderSurface();
    const nav = screen.getByTestId("dashboard-redesign-nav");
    expect(within(nav).getByRole("link", { name: DASHBOARD_REDESIGN_COPY.grow })).toHaveAttribute(
      "href",
      "/",
    );
    expect(
      within(nav).getByRole("link", { name: DASHBOARD_REDESIGN_COPY.timeline }),
    ).toHaveAttribute("href", "/timeline");
    fireEvent.click(within(nav).getByRole("button", { name: DASHBOARD_REDESIGN_COPY.library }));
    const library = screen.getByTestId("dashboard-redesign-library");
    for (const label of [
      "Dashboard",
      "My Grows",
      "Tents",
      "Plants",
      "Action Queue",
      "Alerts",
      "Sensors",
      "Reports",
      "Settings",
      "Invite a Grower",
      "Timeline",
      "Log",
    ]) {
      expect(within(library).getByRole("link", { name: label })).toBeInTheDocument();
    }
  });

  it("saves a note to tent B after a tab switch, not tent A", async () => {
    const onSave = renderSurface();
    fireEvent.click(screen.getByRole("tab", { name: "Tent B" }));
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.note }));
    fireEvent.change(await screen.findByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Leaves look even" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent B") }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      action: "note",
      tentId: "tent-b",
      growId: "grow-b",
      plantId: null,
      note: "Leaves look even",
    });
  });

  it("saves a note to tent B after Change, including the other grow", async () => {
    const onSave = renderSurface();
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.change }));
    fireEvent.click(screen.getByRole("button", { name: "Tent B · Grow B" }));
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.note }));
    fireEvent.change(await screen.findByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Changed tent note" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Tent B") }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      tentId: "tent-b",
      growId: "grow-b",
    });
  });

  it("plant-row Note targets that plant in the tent on screen", async () => {
    const onSave = renderSurface();
    fireEvent.click(screen.getByRole("tab", { name: "Tent B" }));
    fireEvent.click(screen.getByRole("button", { name: "Note Cedar" }));
    fireEvent.change(await screen.findByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Cedar looks even" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Cedar") }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      tentId: "tent-b",
      plantId: "plant-b",
      plantName: "Cedar",
    });
  });

  it("More opens existing activities for the tent on screen", () => {
    const onOpenExistingLog = vi.fn();
    render(
      <MemoryRouter>
        <DashboardRedesignSurface
          tents={TENTS}
          changeTents={TENTS}
          plants={PLANTS}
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
          onOpenExistingLog={onOpenExistingLog}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Tent B" }));
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.more }));
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.moreProblem }));
    // Problem spotted saves to one plant, so the whole-tent target asks for one.
    expect(onOpenExistingLog).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.pickPlant("Cedar") }),
    );
    expect(onOpenExistingLog).toHaveBeenCalledWith({
      tentId: "tent-b",
      growId: "grow-b",
      plantId: "plant-b",
      activityId: "issue_observation",
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.more }));
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.moreEnvironment }));
    expect(onOpenExistingLog).toHaveBeenLastCalledWith({
      tentId: "tent-b",
      growId: "grow-b",
      plantId: null,
      activityId: "environment_check",
    });
  });

  it("shows the confirmation in the log bar, outside Recent logs, and seals the log-bar gap", () => {
    renderSurface();
    const confirmation = screen.getByTestId("dashboard-redesign-confirmation");
    const recent = screen.getByTestId("dashboard-redesign-recent");
    expect(screen.getByTestId("dashboard-redesign-log-bar")).toContainElement(confirmation);
    expect(recent).not.toContainElement(confirmation);
    expect(screen.getByText("Note leaves look even")).toBeInTheDocument();
    const seal = screen.getByTestId("dashboard-redesign-gap-seal");
    expect(seal.className.split(/\s+/)).toContain(DASHBOARD_REDESIGN_GAP_SEAL_CLASS);
    expect(screen.getByTestId("dashboard-redesign-log-bar").getAttribute("data-bottom")).toBe(
      dashboardRedesignLogBarBottom(),
    );
  });
});
