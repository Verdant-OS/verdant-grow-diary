/**
 * A restored Water draft keeps its blank volume. The starter amount applies
 * only when this open restored nothing.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { QUICK_LOG_OBSERVATION_DRAFT_FORM_ID } from "@/lib/quickLogObservationDraftRules";
import { writeBrowserSessionFormDraft } from "@/lib/sessionFormDraftStore";

vi.mock("@/store/auth", () => ({
  useAuth: () => ({
    user: { id: "user-draft-precedence", email: "grower@example.com" },
    loading: false,
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn(),
    storage: { from: () => ({ upload: vi.fn(), remove: vi.fn() }) },
    from: () => ({ insert: vi.fn() }),
  },
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [{ id: "plant-1", name: "Plant 1", tent_id: "tent-1", grow_id: "grow-1" }],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({
    data: [{ id: "tent-1", name: "Tent 1", grow_id: "grow-1" }],
  }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({ grows: [{ id: "grow-1", name: "Grow 1" }], archivedGrows: [] }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));
vi.mock("@/hooks/useRecentFeedingsForDefaults", () => ({
  useRecentFeedingsForDefaults: () => ({ data: [] }),
}));
vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", () => ({
  useRecentWateringsForVolumeDefaults: () => ({ data: [] }),
}));

beforeEach(() => {
  window.sessionStorage.clear();
});

describe("restored water draft versus starter volume", () => {
  it("leaves a restored blank volume blank", () => {
    writeBrowserSessionFormDraft("user-draft-precedence", QUICK_LOG_OBSERVATION_DRAFT_FORM_ID, {
      form: {
        selectedKey: "plant:plant-1",
        action: "water",
        volumeMl: "",
        note: "Draft kept this.",
        temperatureC: "",
        humidityPct: "",
        vpdKpa: "",
      },
      saveFailed: false,
      idempotencyKey: null,
      tempEntryUnit: null,
      chipStatus: null,
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    render(
      <QueryClientProvider client={client}>
        <QuickLogV2Sheet
          open
          onOpenChange={vi.fn()}
          defaultTargetKey="plant:plant-1"
          defaultAction="water"
          seedWaterVolumeMl={350}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByTestId("qlv2-note")).toHaveValue("Draft kept this.");
    expect(screen.getByLabelText("Volume (ml)")).toHaveValue("");
  });
});
