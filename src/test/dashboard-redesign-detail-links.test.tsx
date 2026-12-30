import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "@/lib/react-router-compat";
import DashboardRedesignSurface, {
  type DashboardRedesignSaveRequest,
} from "@/components/DashboardRedesignSurface";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";

const TENTS = [
  { id: "tent-a", name: "Tent A", growId: "grow-a", growName: "Grow A", stage: "veg" },
  { id: "tent-b", name: "Tent B", growId: "grow-b", growName: "Grow B", stage: "flower" },
];

const PLANTS = [
  { id: "plant-b", name: "Cedar", tentId: "tent-b", lastNote: "", stage: "flower" },
  { id: "plant-a", name: "Maple", tentId: "tent-a", lastNote: "", stage: "veg" },
];

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

function renderSurface(onSave = vi.fn(async (_request: DashboardRedesignSaveRequest) => true)) {
  const onSelectTent = vi.fn();
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route
          path="/"
          element={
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
              onSave={onSave}
              onOpenFeed={vi.fn()}
              onOpenExistingLog={vi.fn()}
              onSelectTent={onSelectTent}
            />
          }
        />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
  return { onSave, onSelectTent };
}

describe("dashboard redesign detail links", () => {
  it("links the selected tent heading to the tent detail page", () => {
    renderSurface();
    const heading = screen.getByRole("heading", { level: 1, name: "Tent A" });
    expect(screen.getByRole("link", { name: "Tent A" })).toHaveAttribute("href", "/tents/tent-a");
    expect(heading.querySelector("a")).toHaveAttribute("href", "/tents/tent-a");
  });

  it("links each plant name to its plant detail page with the tent on screen", () => {
    renderSurface();
    expect(screen.getByRole("link", { name: "Maple" })).toHaveAttribute(
      "href",
      "/plants/plant-a?tentId=tent-a",
    );
  });

  it("follows the tent tab: heading and plant links point at the newly selected tent", () => {
    renderSurface();
    fireEvent.click(screen.getByRole("tab", { name: "Tent B" }));
    expect(screen.getByRole("link", { name: "Tent B" })).toHaveAttribute("href", "/tents/tent-b");
    expect(screen.getByRole("link", { name: "Cedar" })).toHaveAttribute(
      "href",
      "/plants/plant-b?tentId=tent-b",
    );
    expect(screen.queryByRole("link", { name: "Maple" })).toBeNull();
  });

  it("opens the plant record when the plant name is clicked", async () => {
    renderSurface();
    fireEvent.click(screen.getByRole("link", { name: "Maple" }));
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("/plants/plant-a?tentId=tent-a"),
    );
  });

  it("opens the tent record when the tent heading is clicked", async () => {
    renderSurface();
    fireEvent.click(screen.getByRole("link", { name: "Tent A" }));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/tents/tent-a"));
  });

  it("keeps tent tabs as context switches, not links", () => {
    const { onSelectTent } = renderSurface();
    const selected = screen.getByRole("tab", { name: "Tent A" });
    expect(selected.tagName).toBe("BUTTON");
    fireEvent.click(selected);
    expect(screen.queryByTestId("location")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Tent A" })).toBeInTheDocument();
    expect(onSelectTent).toHaveBeenCalledWith(TENTS[0]);
  });

  it("keeps the plant-row Note button targeting that plant without navigating", async () => {
    const { onSave } = renderSurface();
    fireEvent.click(screen.getByRole("button", { name: "Note Maple" }));
    expect(screen.queryByTestId("location")).toBeNull();
    fireEvent.change(await screen.findByLabelText(DASHBOARD_REDESIGN_COPY.whatDidYouSee), {
      target: { value: "Maple looks even" },
    });
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.saveTo("Maple") }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      tentId: "tent-a",
      plantId: "plant-a",
      note: "Maple looks even",
    });
  });
});
