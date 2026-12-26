/**
 * Detail and launch cards read the diary window, not the 10-row recap.
 * A 5-day-old photo under ten newer notes still counts.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";

const activity = vi.hoisted(() => ({
  data: [] as unknown[],
  photoRows: [] as unknown[],
}));

vi.mock("@/hooks/usePlantRecentActivity", () => ({
  usePlantRecentActivity: () => ({
    data: activity.data,
    photoRows: activity.photoRows,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/useSensorBridgeHealth", () => ({
  useSensorBridgeHealth: () => ({ data: null }),
}));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadingsByTents: () => ({
    byTent: {},
    statusByTent: {},
    refetch: vi.fn(),
  }),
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

import PlantDetailAiDoctorReadiness from "@/components/PlantDetailAiDoctorReadiness";
import PlantDetailTimelineEvidenceReadinessLaunch from "@/components/PlantDetailTimelineEvidenceReadinessLaunch";

const NOW = new Date("2026-06-15T12:00:00.000Z");
const PHOTO_AT = new Date(NOW.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString();

function note(index: number) {
  return {
    id: `note-${index}`,
    plant_id: "plant-a",
    entry_at: new Date(NOW.getTime() - index * 60_000).toISOString(),
    note: "check",
    photo_url: null,
    details: null,
  };
}

function photoRow() {
  return {
    id: "photo-old",
    plant_id: "plant-a",
    entry_at: PHOTO_AT,
    note: null,
    photo_url: "owner/leaf.jpg",
    details: null,
  };
}

describe("readiness photo window versus the 10-row recap", () => {
  it("counts a 5-day photo that the 10 newest notes would hide", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    activity.data = Array.from({ length: 10 }, (_, index) => note(index));
    activity.photoRows = [photoRow()];
    render(
      <MemoryRouter>
        <PlantDetailAiDoctorReadiness plantId="plant-a" growId="grow-a" tentId={null} stage="veg" />
      </MemoryRouter>,
    );
    expect(
      screen.queryByTestId("plant-detail-ai-doctor-readiness-missing-no_photo"),
    ).not.toBeInTheDocument();

    render(
      <MemoryRouter>
        <PlantDetailTimelineEvidenceReadinessLaunch
          plantId="plant-a"
          growId="grow-a"
          tentId={null}
          hasPlantPhoto={false}
        />
      </MemoryRouter>,
    );
    expect(
      screen.queryByTestId("plant-detail-timeline-evidence-readiness-launch-action-add-photo"),
    ).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it("counts a companion photo that only lives on details.photo_url", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    activity.data = Array.from({ length: 10 }, (_, index) => note(index));
    activity.photoRows = [
      {
        id: "companion-1",
        plant_id: "plant-a",
        entry_at: PHOTO_AT,
        note: null,
        photo_url: null,
        details: {
          photo_url: "owner/companion.jpg",
          linked_grow_event_id: "evt-1",
          quick_log_version: 1,
        },
      },
    ];
    render(
      <MemoryRouter>
        <PlantDetailAiDoctorReadiness plantId="plant-a" growId="grow-a" tentId={null} stage="veg" />
      </MemoryRouter>,
    );
    expect(
      screen.queryByTestId("plant-detail-ai-doctor-readiness-missing-no_photo"),
    ).not.toBeInTheDocument();
    vi.useRealTimers();
  });
});
