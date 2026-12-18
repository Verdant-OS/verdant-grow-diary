/**
 * The detail card and the launch card must opt into the diary window.
 * Mocking the hook whole would stay green if that argument disappeared.
 */
import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { MemoryRouter } from "@/lib/react-router-compat";

const harness = vi.hoisted(() => ({
  gte: 0,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      const chain = () => q;
      q.select = chain;
      q.eq = chain;
      q.is = chain;
      q.in = chain;
      q.order = chain;
      q.gte = () => {
        harness.gte += 1;
        return q;
      };
      q.limit = () => Promise.resolve({ data: [], error: null });
      return q;
    },
  },
}));

vi.mock("@/hooks/useSensorBridgeHealth", () => ({
  useSensorBridgeHealth: () => ({ data: null }),
}));

vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadingsByTents: () => ({
    byTent: {},
    statusByTent: {},
    refetch: () => undefined,
  }),
}));

vi.mock("@/hooks/usePlantManualSensorHistory", () => ({
  usePlantManualSensorLogs: () => ({ data: [], isLoading: false }),
}));

import PlantDetailAiDoctorReadiness from "@/components/PlantDetailAiDoctorReadiness";
import PlantDetailTimelineEvidenceReadinessLaunch from "@/components/PlantDetailTimelineEvidenceReadinessLaunch";

function renderWithQuery(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("readiness cards opt into the photo window", () => {
  it("issues the entry_at window read from the detail card and the launch card", async () => {
    harness.gte = 0;
    renderWithQuery(<PlantDetailAiDoctorReadiness plantId="plant-a" growId="grow-a" />);
    await waitFor(() => expect(harness.gte).toBeGreaterThan(0));

    const afterDetail = harness.gte;
    renderWithQuery(<PlantDetailTimelineEvidenceReadinessLaunch plantId="plant-a" growId="grow-a" tentId={null} />);
    await waitFor(() => expect(harness.gte).toBeGreaterThan(afterDetail));
  });
});
