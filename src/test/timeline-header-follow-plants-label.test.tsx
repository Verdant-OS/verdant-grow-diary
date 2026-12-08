/**
 * The Timeline header label with no plant picked (#3155): it reads Flowering
 * when every plant in view is Flowering, keeping the grow's day count, and a
 * picked plant still wins.
 */
import { render, screen } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { TimelineGrowDayLabel } from "@/components/TimelineGrowDayLabel";

const previousTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "America/Chicago";
});
afterAll(() => {
  if (previousTz === undefined) delete process.env.TZ;
  else process.env.TZ = previousTz;
});

describe("TimelineGrowDayLabel with plants in view", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("labels the unscoped Timeline Flowering when every plant is Flowering", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 2, 23, 0, 0));
    render(
      <TimelineGrowDayLabel
        startedAt="2026-08-20T15:00:00Z"
        stage="veg"
        plantsInView={{ stage: "flower" }}
      />,
    );
    const label = screen.getByTestId("timeline-grow-day");
    expect(label.textContent).toBe("Flowering · day 104");
    expect(label.getAttribute("data-stage-source")).toBe("plants");
  });

  it("keeps the grow's stage when no plants share one", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 2, 23, 0, 0));
    render(
      <TimelineGrowDayLabel startedAt="2026-08-20T15:00:00Z" stage="veg" plantsInView={null} />,
    );
    const label = screen.getByTestId("timeline-grow-day");
    expect(label.textContent).toBe("Vegetative · day 104");
    expect(label.getAttribute("data-stage-source")).toBe("grow");
  });

  it("lets a picked plant win over the plants in view", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 2, 23, 0, 0));
    render(
      <TimelineGrowDayLabel
        startedAt="2026-08-20T15:00:00Z"
        stage="veg"
        plant={{ stage: "veg", started_at: null }}
        plantsInView={{ stage: "flower" }}
      />,
    );
    const label = screen.getByTestId("timeline-grow-day");
    expect(label.textContent).toBe("Vegetative · day 104");
    expect(label.getAttribute("data-stage-source")).toBe("plant");
  });
});
