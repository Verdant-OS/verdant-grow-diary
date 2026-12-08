/**
 * The Timeline header's plants-in-view read (#3155): owner-scoped, skipped
 * while a plant is picked, and empty for mixed stages or a failed read.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type QueryResult = {
  data: Array<Record<string, unknown>>;
  error: null | { message: string };
  count?: number | null;
};

const supabaseState = vi.hoisted(() => ({
  results: new Map<string, Promise<QueryResult>>(),
  calls: [] as Array<{
    table: string;
    columns: string;
    options: unknown;
    filters: Record<string, unknown>;
  }>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      select: (columns: string, options?: unknown) => {
        const filters: Record<string, unknown> = {};
        const builder = {
          eq(column: string, value: unknown) {
            filters[column] = value;
            return builder;
          },
          then(
            onFulfilled: (value: QueryResult) => unknown,
            onRejected?: (reason: unknown) => unknown,
          ) {
            supabaseState.calls.push({ table, columns, options, filters: { ...filters } });
            const pending =
              supabaseState.results.get(table) ??
              Promise.resolve({ data: [], error: null, count: 0 });
            return pending.then(onFulfilled, onRejected);
          },
        };
        return builder;
      },
    }),
  },
}));

import { useTimelineInViewPlantsStage } from "@/hooks/useTimelineInViewPlantsStage";

const USER = "owner-1";
const GROW_A = "grow-a";
const GROW_B = "grow-b";

type Props = {
  userId: string | null;
  growId: string | null;
  plantId: string | null;
  tentId: string | null;
};

function renderStage(initialProps: Props) {
  return renderHook(
    ({ userId, growId, plantId, tentId }: Props) =>
      useTimelineInViewPlantsStage(userId, growId, plantId, tentId),
    { initialProps },
  );
}

function setLists(
  plants: Array<Record<string, unknown>>,
  tentsError = false,
  plantsCount: number | null = plants.length,
) {
  supabaseState.results.set(
    "plants",
    Promise.resolve({ data: plants, error: null, count: plantsCount }),
  );
  supabaseState.results.set(
    "tents",
    Promise.resolve(
      tentsError
        ? { data: [], error: { message: "denied" } }
        : {
            data: [
              { id: "tent-a", grow_id: GROW_A },
              { id: "tent-a2", grow_id: GROW_A },
              { id: "tent-b", grow_id: GROW_B },
            ],
            error: null,
            count: 3,
          },
    ),
  );
}

describe("useTimelineInViewPlantsStage", () => {
  beforeEach(() => {
    supabaseState.results.clear();
    supabaseState.calls.length = 0;
  });

  it("returns the stage every active plant in the grow shares, owner-scoped", async () => {
    setLists([
      { stage: "flower", grow_id: GROW_A, tent_id: "tent-a", is_archived: false },
      { stage: "flower", grow_id: null, tent_id: "tent-a2", is_archived: false },
      { stage: "veg", grow_id: GROW_B, tent_id: "tent-b", is_archived: false },
    ]);
    const { result } = renderStage({ userId: USER, growId: GROW_A, plantId: null, tentId: null });
    await waitFor(() => expect(result.current).toEqual({ stage: "flower" }));
    expect(supabaseState.calls).toContainEqual({
      table: "plants",
      columns: "stage,grow_id,tent_id,is_archived",
      options: { count: "exact" },
      filters: { user_id: USER, is_archived: false },
    });
    expect(supabaseState.calls).toContainEqual({
      table: "tents",
      columns: "id,grow_id",
      options: { count: "exact" },
      filters: { user_id: USER },
    });
  });

  it("limits the view to the picked tent", async () => {
    setLists([
      { stage: "flower", grow_id: GROW_A, tent_id: "tent-a", is_archived: false },
      { stage: "veg", grow_id: GROW_A, tent_id: "tent-a2", is_archived: false },
    ]);
    const { result } = renderStage({
      userId: USER,
      growId: GROW_A,
      plantId: null,
      tentId: "tent-a2",
    });
    await waitFor(() => expect(result.current).toEqual({ stage: "veg" }));
  });

  it("returns null for mixed stages", async () => {
    setLists([
      { stage: "flower", grow_id: GROW_A, tent_id: "tent-a", is_archived: false },
      { stage: "veg", grow_id: GROW_A, tent_id: "tent-a", is_archived: false },
    ]);
    const { result } = renderStage({ userId: USER, growId: GROW_A, plantId: null, tentId: null });
    await waitFor(() => expect(supabaseState.calls).toHaveLength(2));
    await act(async () => {});
    expect(result.current).toBeNull();
  });

  it("returns null when there are no plants in view", async () => {
    setLists([]);
    const { result } = renderStage({ userId: USER, growId: GROW_A, plantId: null, tentId: null });
    await waitFor(() => expect(supabaseState.calls).toHaveLength(2));
    await act(async () => {});
    expect(result.current).toBeNull();
  });

  it("returns null when the tent list read fails", async () => {
    setLists([{ stage: "flower", grow_id: GROW_A, tent_id: "tent-a", is_archived: false }], true);
    const { result } = renderStage({ userId: USER, growId: GROW_A, plantId: null, tentId: null });
    await waitFor(() => expect(supabaseState.calls).toHaveLength(2));
    await act(async () => {});
    expect(result.current).toBeNull();
  });

  it("returns null when the plant list may be capped", async () => {
    const flowering = [{ stage: "flower", grow_id: GROW_A, tent_id: "tent-a", is_archived: false }];
    setLists(flowering, false, 2);
    const capped = renderStage({ userId: USER, growId: GROW_A, plantId: null, tentId: null });
    await waitFor(() => expect(supabaseState.calls).toHaveLength(2));
    await act(async () => {});
    expect(capped.result.current).toBeNull();
    capped.unmount();

    supabaseState.calls.length = 0;
    setLists(flowering, false, null);
    const uncounted = renderStage({ userId: USER, growId: GROW_A, plantId: null, tentId: null });
    await waitFor(() => expect(supabaseState.calls).toHaveLength(2));
    await act(async () => {});
    expect(uncounted.result.current).toBeNull();
  });

  it("reads nothing while a plant is picked or before grow ownership is proven", async () => {
    setLists([{ stage: "flower", grow_id: GROW_A, tent_id: "tent-a", is_archived: false }]);
    const { result, rerender } = renderStage({
      userId: USER,
      growId: GROW_A,
      plantId: "plant-a",
      tentId: null,
    });
    rerender({ userId: USER, growId: null, plantId: null, tentId: null });
    await act(async () => {});
    expect(result.current).toBeNull();
    expect(supabaseState.calls).toHaveLength(0);
  });
});
