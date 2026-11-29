/**
 * #3136: the sheet open effect must keep a restored draft note ahead of the
 * one-shot prefill note (QuickLogV2Sheet wiring of seededQuickLogV2Note).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { QUICK_LOG_OBSERVATION_DRAFT_FORM_ID } from "@/lib/quickLogObservationDraftRules";
import { writeBrowserSessionFormDraft } from "@/lib/sessionFormDraftStore";

const USER_ID = "user-draft-precedence";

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

function renderSheet(props: {
  seedNote?: string | null;
  seedWaterVolumeMl?: number | null;
  defaultAction?: "note" | "water";
}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet
        open
        onOpenChange={vi.fn()}
        defaultTargetKey="plant:plant-1"
        defaultAction={props.defaultAction ?? "note"}
        seedNote={props.seedNote}
        seedWaterVolumeMl={props.seedWaterVolumeMl}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
});

describe("QuickLogV2Sheet draft versus prefill (#3136)", () => {
  it("keeps the restored draft note when a prefill note is also present", () => {
    writeBrowserSessionFormDraft(USER_ID, QUICK_LOG_OBSERVATION_DRAFT_FORM_ID, {
      form: {
        selectedKey: "plant:plant-1",
        action: "note",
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

    renderSheet({ seedNote: "Prefill should lose." });

    expect(screen.getByTestId("qlv2-note")).toHaveValue("Draft kept this.");
  });

  it("uses the prefill note when there is no restored draft", () => {
    renderSheet({ seedNote: "Prefill should show." });
    expect(screen.getByTestId("qlv2-note")).toHaveValue("Prefill should show.");
  });

  it("seeds a starter water volume when the open is already Water", () => {
    renderSheet({ seedNote: null, seedWaterVolumeMl: 350, defaultAction: "water" });
    expect(screen.getByLabelText("Volume (ml)")).toHaveValue("350");
  });
});
