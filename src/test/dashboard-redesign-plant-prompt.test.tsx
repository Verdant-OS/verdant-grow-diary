import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import DashboardRedesignSurface from "@/components/DashboardRedesignSurface";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";

const TENTS = [
  { id: "tent-a", name: "Tent A", growId: "grow-a", growName: "Grow A", stage: "veg" },
];
const PLANTS = Array.from({ length: 12 }, (_, i) => ({
  id: `plant-${i}`,
  name: `Plant ${i}`,
  tentId: "tent-a",
  lastNote: "",
  stage: "veg",
}));

function renderSurface() {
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
        attentionReads={{
          alertsKnown: true,
          alertsGrowId: null,
          pendingKnown: true,
          pendingGrowId: "grow-a",
        }}
        confirmation={null}
        onSave={vi.fn(async () => true)}
        onOpenFeed={vi.fn()}
        onOpenExistingLog={vi.fn()}
      />
    </MemoryRouter>,
  );
}

const PROMPT = DASHBOARD_REDESIGN_COPY.plantRequired(DASHBOARD_REDESIGN_COPY.photo, "Tent A");
const openPrompt = () =>
  fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.photo }));

describe("dashboard redesign plant prompt", () => {
  it("closes when the grower starts a plant note instead", () => {
    renderSurface();
    openPrompt();
    expect(screen.getByTestId("dashboard-redesign-plant-prompt")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: `${DASHBOARD_REDESIGN_COPY.notePlant} Plant 0` }),
    );
    expect(screen.queryByTestId("dashboard-redesign-plant-prompt")).toBeNull();
  });

  it("is a named group and announces itself through a region that was already there", () => {
    renderSurface();
    const live = screen.getByTestId("dashboard-redesign-plant-prompt-announcement");
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live).toBeEmptyDOMElement();
    openPrompt();
    expect(screen.getByRole("group", { name: PROMPT })).toBe(
      screen.getByTestId("dashboard-redesign-plant-prompt"),
    );
    expect(live).toHaveTextContent(PROMPT);
  });

  it("keeps a long plant list inside a scrolling area on phones", () => {
    renderSurface();
    openPrompt();
    const list = within(screen.getByTestId("dashboard-redesign-plant-prompt")).getByRole("list");
    expect(within(list).getAllByRole("button")).toHaveLength(PLANTS.length);
    // jsdom has no layout: this pins the bound itself, not how it looks.
    expect(list).toHaveClass("max-h-[min(16rem,40dvh)]", "overflow-y-auto");
  });
});
