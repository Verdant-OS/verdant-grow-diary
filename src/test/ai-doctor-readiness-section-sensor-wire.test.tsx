/**
 * The detail card receives the live-review sensor through the section.
 * Unwiring requestSensor leaves this assertion empty.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import type { ReadinessCSignal } from "@/lib/aiDoctorReadinessSummaryRules";
import type { AiDoctorReadinessEffectiveSensor } from "@/lib/aiDoctorReadinessEffectiveSensorRules";

const sensor: AiDoctorReadinessEffectiveSensor = {
  source: "manual",
  capturedAt: "2026-12-13T10:00:00.000Z",
  stale: false,
  severity: "ok",
  trust: "high",
};

vi.mock("@/components/PlantDetailAiDoctorLiveReview", () => ({
  default: ({ onReadinessSignal }: { onReadinessSignal?: (signal: ReadinessCSignal) => void }) => {
    const React = require("react") as typeof import("react");
    const sent = React.useRef(false);
    React.useEffect(() => {
      if (sent.current) return;
      sent.current = true;
      onReadinessSignal?.({
        hold: "none",
        gate: "standard",
        ctx: "partial",
        missing: [],
        sensor,
      });
    }, [onReadinessSignal]);
    return null;
  },
}));

vi.mock("@/components/PlantDetailAiDoctorReadiness", () => ({
  default: ({ requestSensor }: { requestSensor?: AiDoctorReadinessEffectiveSensor | null }) => (
    <div data-testid="wired-request-sensor">{requestSensor?.source ?? "unwired"}</div>
  ),
}));

vi.mock("@/components/PlantDetailAiDoctorContextReadinessMount", () => ({ default: () => null }));
vi.mock("@/components/PlantDetailTimelineEvidenceReadinessLaunch", () => ({ default: () => null }));
vi.mock("@/components/PlantDetailAiDoctorContextPanel", () => ({ default: () => null }));
vi.mock("@/components/AiDoctorReadinessSummary", () => ({ default: () => null }));

import PlantDetailAiDoctorReadinessSection from "@/components/PlantDetailAiDoctorReadinessSection";

describe("readiness section sensor wire", () => {
  it("passes the live-review sensor into the detail card", () => {
    render(
      <MemoryRouter>
        <PlantDetailAiDoctorReadinessSection
          plantId="6b2d7f10-3c4e-4d5f-9012-2b3c4d5e6f88"
          growId="grow-1"
          tentId="5a1c6e0f-2b3d-4c5e-8f90-1a2b3c4d5e77"
          tentName="Flower"
          plantName="Alpha"
          strain="Northern Lights Auto"
          stage="flower"
          medium="coco"
          potSize="5 gal"
          plantType="auto"
          hasPlantPhoto={false}
          plant={{
            id: "6b2d7f10-3c4e-4d5f-9012-2b3c4d5e6f88",
            name: "Alpha",
            strain: "Northern Lights Auto",
            stage: "flower",
            medium: "coco",
          }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("wired-request-sensor")).toHaveTextContent("manual");
  });
});
