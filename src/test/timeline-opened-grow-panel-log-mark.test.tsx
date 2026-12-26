/**
 * A tent- or grow-scoped All activities save has no plant to remember.
 * It still records an opened-grow log mark for the grow that was saved.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { TimelineOpenedGrow } from "@/lib/timelineOpenedGrow";

const rpcMock = vi.fn().mockResolvedValue({ data: { ok: true }, error: null });

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...a: unknown[]) => rpcMock(...a),
    from: () => ({
      insert: vi.fn(),
      update: () => ({ eq: () => Promise.resolve({ error: null }) }),
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: () => {
              const chain: Record<string, unknown> = {
                abortSignal: () => chain,
                then: (r: (v: unknown) => unknown, j?: (e: unknown) => unknown) =>
                  Promise.resolve({ data: [], error: null }).then(r, j),
              };
              return chain;
            },
          }),
        }),
      }),
    }),
    storage: { from: () => ({ upload: vi.fn(), remove: vi.fn() }) },
  },
}));

vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: "g1", name: "Tent 1", stage: "veg" }],
    activeGrow: { id: "g1", name: "Tent 1", stage: "veg" },
    activeGrowId: "g1",
    setActiveGrowId: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({ data: [{ id: "t1", name: "Tent 1", grow_id: "g1" }] }),
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [{ id: "p1", name: "Blue Dream", strain: "BD", tent_id: "t1", grow_id: "g1" }],
  }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() } }));
vi.mock("@/components/QuickLogSensorSnapshotStrip", () => ({ default: () => null }));

let successPayload: {
  activityId: string;
  target: { growId: string; tentId: string | null; plantId: string | null };
  growEventId: string | null;
};
vi.mock("@/components/QuickLogAllActivitiesSection", () => ({
  default: ({ onSaveSuccess }: { onSaveSuccess?: (r: unknown) => void }) => (
    <button
      type="button"
      data-testid="stub-all-activities-save"
      onClick={() => onSaveSuccess?.(successPayload)}
    >
      stub save
    </button>
  ),
}));

import QuickLog from "@/components/QuickLog";

function renderQL(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  rpcMock.mockClear();
  window.sessionStorage.clear();
  successPayload = {
    activityId: "environment_check",
    target: { growId: "g1", tentId: "t1", plantId: null },
    growEventId: "e-2",
  };
});
afterEach(() => cleanup());

describe("QuickLog panel save log mark", () => {
  it("records a log mark for a tent-scoped save that names no plant", () => {
    renderQL(<QuickLog open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByTestId("stub-all-activities-save"));
    expect(TimelineOpenedGrow.read(window.sessionStorage, "u1")).toEqual([
      expect.objectContaining({ growId: "g1", reason: "log" }),
    ]);
  });

  it("records a log mark for a grow-scoped save that names no tent or plant", () => {
    successPayload = {
      activityId: "environment_check",
      target: { growId: "g1", tentId: null, plantId: null },
      growEventId: "e-3",
    };
    renderQL(<QuickLog open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByTestId("stub-all-activities-save"));
    expect(TimelineOpenedGrow.read(window.sessionStorage, "u1")).toEqual([
      expect.objectContaining({ growId: "g1", reason: "log" }),
    ]);
  });
});
