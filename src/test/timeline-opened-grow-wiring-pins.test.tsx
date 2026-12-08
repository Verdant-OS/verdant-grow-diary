import { readFileSync } from "node:fs";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TimelineGrowVisitRecorder from "@/components/TimelineGrowVisitRecorder";
import { TimelineOpenedGrow } from "@/lib/timelineOpenedGrow";

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "owner-a" }, session: null, loading: false, signOut: vi.fn() }),
}));

describe("opened-grow wiring pins", () => {
  it("records a V2 confirmed save as a log mark, not a route mark", () => {
    const source = readFileSync("src/components/QuickLogV2Sheet.tsx", "utf8");
    const start = source.indexOf("function rememberConfirmedPlantTarget");
    const end = source.indexOf("function ", start + 1);
    const fn = source.slice(start, end);
    expect(fn).toContain('reason: "log"');
    expect(fn).not.toContain('reason: "route"');
    expect(fn).toContain("resolved.growId");
  });

  it("keeps the plant page recorder", () => {
    const source = readFileSync("src/pages/PlantDetail.tsx", "utf8");
    expect(source).toContain("TimelineGrowVisitRecorder");
    expect(source).toContain("plantId={plant.id}");
    expect(source).toContain('reason="route"');
  });

  it("returns null when reading sessionStorage throws", () => {
    const original = Object.getOwnPropertyDescriptor(window, "sessionStorage");
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get() {
        throw new Error("blocked");
      },
    });
    try {
      expect(TimelineOpenedGrow.browserSessionStorage()).toBeNull();
    } finally {
      if (original) Object.defineProperty(window, "sessionStorage", original);
    }
  });

  it("records a newer route mark when another plant in the same grow is shown", async () => {
    window.sessionStorage.clear();
    const view = render(
      <TimelineGrowVisitRecorder growId="grow-a" plantId="plant-1" reason="route" />,
    );
    await waitFor(() => {
      expect(TimelineOpenedGrow.read(window.sessionStorage, "owner-a")[0]?.growId).toBe("grow-a");
    });
    const first = TimelineOpenedGrow.read(window.sessionStorage, "owner-a")[0]!;
    TimelineOpenedGrow.record({
      storage: window.sessionStorage,
      ownerId: "owner-a",
      growId: "grow-b",
      reason: "log",
      atMs: first.atMs + 1,
    });

    view.rerender(<TimelineGrowVisitRecorder growId="grow-a" plantId="plant-2" reason="route" />);

    await waitFor(() => {
      const route = TimelineOpenedGrow.read(window.sessionStorage, "owner-a").find(
        (mark) => mark.reason === "route",
      );
      expect(route?.growId).toBe("grow-a");
      expect(route!.atMs).toBeGreaterThan(first.atMs + 1);
    });
  });
});
