/**
 * Live review must build the packet through the guard. A direct call to the
 * unguarded builder would leave this count at zero.
 */
import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "@/lib/react-router-compat";

const guardCalls = vi.hoisted(() => ({ count: 0 }));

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
vi.mock("@/hooks/useTimelineMemory", () => ({
  useTimelineMemory: () => ({ items: [], isLoading: false }),
  TIMELINE_MEMORY_DEFAULT_LIMIT: 100,
}));
vi.mock("@/lib/aiDoctorReviewPacketGuard", async () => {
  const actual = await vi.importActual<typeof import("@/lib/aiDoctorReviewPacketGuard")>(
    "@/lib/aiDoctorReviewPacketGuard",
  );
  return {
    buildGuardedAiDoctorReviewRequestPacket: (input: never) => {
      guardCalls.count += 1;
      return actual.buildGuardedAiDoctorReviewRequestPacket(input);
    },
  };
});

import PlantDetailAiDoctorLiveReview from "@/components/PlantDetailAiDoctorLiveReview";

describe("live review packet guard wiring", () => {
  it("builds the candidate packet through the guard", async () => {
    guardCalls.count = 0;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <PlantDetailAiDoctorLiveReview
            plantId="plant-a"
            plant={{ strain: "Northern Lights Auto", stage: "flower", medium: "coco" }}
            invoke={vi.fn()}
          />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(guardCalls.count).toBeGreaterThan(0));
  });
});
