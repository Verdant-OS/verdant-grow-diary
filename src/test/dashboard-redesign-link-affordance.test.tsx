import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import DashboardRedesignSurface from "@/components/DashboardRedesignSurface";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";

const TENT = { id: "tent-a", name: "Tent A", growId: "grow-a", growName: "Grow A", stage: "veg" };

function renderSurface() {
  render(
    <MemoryRouter>
      <DashboardRedesignSurface
        tents={[TENT]}
        changeTents={[TENT]}
        plants={[
          { id: "plant-a", name: "Maple", tentId: "tent-a", lastNote: "Watered", stage: "veg" },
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
}

const classesOf = (element: Element) => (element.getAttribute("class") ?? "").split(/\s+/);

describe("dashboard redesign link affordance", () => {
  it("gives the plant link the 44px minimum height and covers the last-log line", () => {
    renderSurface();
    const link = screen.getByRole("link", { name: "Maple" });
    // min-h-11 is 2.75rem, 44px at the default root size: the Note button's minimum.
    expect(classesOf(link)).toContain("min-h-11");
    expect(classesOf(link)).toContain("flex-1");
    expect(link).toContainElement(screen.getByText(DASHBOARD_REDESIGN_COPY.lastLog("Watered")));
    expect(link).toHaveAccessibleDescription(DASHBOARD_REDESIGN_COPY.lastLog("Watered"));
    expect(link).not.toContainElement(screen.getByRole("button", { name: "Note Maple" }));
  });

  it("underlines the plant name and tent heading links without hover or focus", () => {
    renderSurface();
    expect(classesOf(screen.getByText("Maple"))).toContain("underline");
    expect(classesOf(screen.getByRole("link", { name: "Tent A" }))).toContain("underline");
  });
});
