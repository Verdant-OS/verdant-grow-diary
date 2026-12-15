/**
 * Summary card, detail card, and the review request share one reading.
 * Photo option A: a diary photo in the recent window counts.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "@/lib/react-router-compat";
import type { ReactElement } from "react";
import type { TimelineMemoryItem } from "@/lib/timelineFilterRules";
import type { ManualSnapshotTimelineCard } from "@/lib/manualSensorSnapshotViewModel";
import type { ReadinessCSignal } from "@/lib/aiDoctorReadinessSummaryRules";
import { AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL } from "@/lib/aiDoctorReadinessEffectiveSensorRules";

vi.mock("@/lib/funnelAnalytics", () => ({ trackFunnelEvent: vi.fn() }));
vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => ({
    loading: false,
    entitlement: {
      displayPlanId: "free",
      effectivePlanId: "free",
      status: "active",
      isActive: true,
      capabilities: {},
      degraded: false,
      degradedReason: "null_row_free",
      isStaff: false,
      source: "free",
    },
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ data: [], error: null }) }) }),
    functions: { invoke: vi.fn() },
  },
}));

const itemsRef: { current: TimelineMemoryItem[] } = { current: [] };
vi.mock("@/hooks/useTimelineMemory", () => ({
  useTimelineMemory: () => ({ items: itemsRef.current, isLoading: false }),
  TIMELINE_MEMORY_DEFAULT_LIMIT: 100,
}));

const sensorState = vi.hoisted(() => ({
  status: "success" as "loading" | "error" | "success",
}));
const refetch = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadingsByTents: (tentIds: string[]) => {
    const byTent: Record<string, unknown[]> = {};
    const statusByTent: Record<string, string> = {};
    for (const id of tentIds) {
      byTent[id] = [];
      statusByTent[id] = sensorState.status;
    }
    return { byTent, statusByTent, refetch };
  },
}));
vi.mock("@/hooks/usePlantRecentActivity", () => ({
  usePlantRecentActivity: () => ({ data: [], isLoading: false }),
}));
vi.mock("@/hooks/useSensorBridgeHealth", () => ({
  useSensorBridgeHealth: () => ({ data: null }),
}));

import PlantDetailAiDoctorLiveReview from "@/components/PlantDetailAiDoctorLiveReview";
import PlantDetailAiDoctorReadiness from "@/components/PlantDetailAiDoctorReadiness";
import { buildAiDoctorReadinessSensorLine } from "@/lib/aiDoctorReadinessSummaryRules";

const TENT = "5a1c6e0f-2b3d-4c5e-8f90-1a2b3c4d5e77";
const PLANT = "6b2d7f10-3c4e-4d5f-9012-2b3c4d5e6f88";

function renderUi(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  );
}

const plant = {
  id: PLANT,
  name: "Alpha",
  strain: "Northern Lights Auto",
  stage: "flower",
  medium: "coco",
  photo: null,
  hasPlantPhoto: false,
};

function diaryPhoto(when: string, plantId: string): TimelineMemoryItem {
  return {
    kind: "diary",
    key: `photo-${plantId}-${when}`,
    occurredAt: when,
    eventType: "note",
    hasPhoto: true,
    note: "leaf",
    plantId,
  } as TimelineMemoryItem;
}

function manualSnapshot(when: string): TimelineMemoryItem {
  const card = {
    id: "snap-1",
    title: "Manual sensor snapshot",
    capturedAt: when,
    sourceLabel: "Manual",
    source: "manual",
    tentId: TENT,
    plantId: PLANT,
    isTentLevel: true,
    notes: null,
    readings: [{ field: "temperature_c", value: 24, unit: "°C", derived: false }],
    severity: "ok",
    warnings: [],
  } as unknown as ManualSnapshotTimelineCard;
  return { kind: "manual_sensor_snapshot", key: "snap-1", occurredAt: when, card };
}

beforeEach(() => {
  itemsRef.current = [];
  sensorState.status = "success";
  refetch.mockReset();
});

describe("AI Plant Check cards agree with the request", () => {
  it("agrees on a diary reading when the tent has no rows", async () => {
    const when = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    itemsRef.current = [manualSnapshot(when)];
    const onSignal = vi.fn();
    renderUi(
      <>
        <PlantDetailAiDoctorLiveReview
          plantId={PLANT}
          plant={plant}
          growId="grow-1"
          tentId={TENT}
          onReadinessSignal={onSignal}
        />
        <PlantDetailAiDoctorReadiness
          plantId={PLANT}
          growId="grow-1"
          tentId={TENT}
          stage="flower"
          hasPlantPhoto={false}
          requestSensor={{
            source: "manual",
            capturedAt: when,
            stale: false,
            severity: "ok",
            trust: "high",
          }}
        />
      </>,
    );
    await waitFor(() => expect(onSignal).toHaveBeenCalled());
    const signal = onSignal.mock.calls.at(-1)![0] as ReadinessCSignal;
    expect(signal.sensor).toMatchObject({
      source: "manual",
      capturedAt: when,
      stale: false,
      severity: "ok",
    });
    const line = buildAiDoctorReadinessSensorLine(
      signal.sensor ? { scope: "tent", scopeName: "Flower", ...signal.sensor } : null,
      new Date(),
    );
    expect(line).not.toBe("No current tent readings.");
    expect(line).toContain("Manual");
    expect(
      screen.getByTestId("plant-detail-ai-doctor-sensor-evidence-explanation"),
    ).toHaveTextContent(AI_DOCTOR_READINESS_MANUAL_ACCEPTED_LABEL);
  });

  it("keeps loading, error, and retry when the sensor read has not settled", async () => {
    sensorState.status = "loading";
    const onSignal = vi.fn();
    const { rerender } = renderUi(
      <PlantDetailAiDoctorReadiness
        plantId={PLANT}
        growId="grow-1"
        tentId={TENT}
        stage="flower"
        onReadinessSignal={onSignal}
      />,
    );
    expect(screen.getByTestId("plant-detail-ai-doctor-readiness-loading")).toBeTruthy();
    await waitFor(() => expect(onSignal.mock.calls.at(-1)?.[0].loading).toBe(true));

    sensorState.status = "error";
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PlantDetailAiDoctorReadiness
            plantId={PLANT}
            growId="grow-1"
            tentId={TENT}
            stage="flower"
            onReadinessSignal={onSignal}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByTestId("plant-detail-ai-doctor-readiness-sensor-error")).toBeTruthy();
    screen.getByTestId("plant-detail-ai-doctor-readiness-sensor-error-retry").click();
    expect(refetch).toHaveBeenCalled();
  });

  it("counts a recent diary photo and ignores an older or other plant photo", async () => {
    const recent = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const older = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    const onSignal = vi.fn();
    itemsRef.current = [diaryPhoto(recent, PLANT)];
    const view = renderUi(
      <PlantDetailAiDoctorLiveReview
        plantId={PLANT}
        plant={plant}
        growId="grow-1"
        tentId={TENT}
        onReadinessSignal={onSignal}
      />,
    );
    await waitFor(() => expect(onSignal).toHaveBeenCalled());
    const recentSignal = onSignal.mock.calls.at(-1)![0] as ReadinessCSignal;
    expect(recentSignal.missing).not.toContain("plant-photo");

    onSignal.mockClear();
    itemsRef.current = [diaryPhoto(older, PLANT)];
    view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PlantDetailAiDoctorLiveReview
            plantId={PLANT}
            plant={plant}
            growId="grow-1"
            tentId={TENT}
            onReadinessSignal={onSignal}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(onSignal).toHaveBeenCalled());
    expect((onSignal.mock.calls.at(-1)![0] as ReadinessCSignal).missing).toContain("plant-photo");

    view.unmount();
    onSignal.mockClear();
    itemsRef.current = [diaryPhoto(recent, "other-plant")];
    renderUi(
      <PlantDetailAiDoctorLiveReview
        plantId={PLANT}
        plant={plant}
        growId="grow-1"
        tentId={TENT}
        onReadinessSignal={onSignal}
      />,
    );
    await waitFor(() => expect(onSignal).toHaveBeenCalled());
    expect((onSignal.mock.calls.at(-1)![0] as ReadinessCSignal).missing).toContain("plant-photo");
  });
});
