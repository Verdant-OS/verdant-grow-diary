/**
 * The timeline launch counts a diary photo only inside the shared 7-day
 * window. A profile photo still counts. An older diary photo does not.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";

const recentActivityMock = vi.fn();
vi.mock("@/hooks/usePlantRecentActivity", () => ({
  usePlantRecentActivity: (id: string) => recentActivityMock(id),
}));
vi.mock("@/hooks/usePlantManualSensorHistory", () => ({
  usePlantManualSensorLogs: () => ({
    data: [],
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadingsByTents: () => ({
    data: [],
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

import PlantDetailTimelineEvidenceReadinessLaunch from "@/components/PlantDetailTimelineEvidenceReadinessLaunch";

const idle = {
  isLoading: false,
  isFetching: false,
  isError: false,
  refetch: vi.fn(),
};

function row(entryAt: string, photoUrl: string | null) {
  return {
    id: "diary-1",
    plant_id: "p1",
    entry_at: entryAt,
    note: "leaf check",
    photo_url: photoUrl,
    details: null,
  };
}

function renderLaunch() {
  render(
    <MemoryRouter>
      <PlantDetailTimelineEvidenceReadinessLaunch
        plantId="p1"
        growId="g1"
        tentId={null}
        hasPlantPhoto={false}
      />
    </MemoryRouter>,
  );
}

describe("timeline launch photo window", () => {
  it("asks for a photo when the only diary photo is older than 7 days", () => {
    const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    recentActivityMock.mockReturnValue({ data: [row(old, "owner/leaf.jpg")], ...idle });
    renderLaunch();
    expect(
      screen.getByTestId("plant-detail-timeline-evidence-readiness-launch-action-add-photo"),
    ).toBeInTheDocument();
  });

  it("treats a diary photo from the last day as a recent photo", () => {
    const recent = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    recentActivityMock.mockReturnValue({
      data: [row(recent, "owner/leaf.jpg")],
      photoRows: [row(recent, "owner/leaf.jpg")],
      photoEvidenceKnown: true,
      ...idle,
    });
    renderLaunch();
    expect(
      screen.queryByTestId("plant-detail-timeline-evidence-readiness-launch-action-add-photo"),
    ).not.toBeInTheDocument();
  });
});
