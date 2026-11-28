/**
 * useGrowDetailData tent list across a grow switch.
 *
 * The grow page lists its tents right under the grow name (Cheek, 2026-11-28).
 * When the route moves to another grow, the new grow's header is released
 * before its tent reads settle, so the previous grow's tent links must not stay
 * on screen under the new grow's name while those reads are pending.
 */
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({
  growId: "grow-1" as string | undefined,
  // One stable object, as the real auth store returns: a new object on each
  // render would re-run load() on every render and never settle.
  user: { id: "user-1" },
  from: vi.fn(),
}));

vi.mock("@/lib/react-router-compat", () => ({
  useParams: () => ({ growId: harness.growId }),
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: harness.user }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => harness.from(table),
  },
}));

import { useGrowDetailData } from "@/hooks/useGrowDetailData";

type QueryResult = { data: unknown; error: unknown };

const GROW_ONE = {
  id: "grow-1",
  name: "Grow one",
  stage: "vegetative",
  grow_type: "indoor",
  is_archived: false,
  started_at: "2026-11-01T00:00:00.000Z",
  created_at: "2026-11-01T00:00:00.000Z",
  updated_at: "2026-11-02T00:00:00.000Z",
  notes: null,
};
const GROW_TWO = { ...GROW_ONE, id: "grow-2", name: "Grow two" };

const never = () => new Promise<QueryResult>(() => {});

/** A chainable read whose result is chosen once its columns and grow are known. */
function query(resolve: (cols: string, growId: string, head: boolean) => Promise<QueryResult>) {
  let cols = "";
  let growId = "";
  let head = false;
  const chain = {
    select: (c: string, opts?: { head?: boolean }) => {
      cols = c;
      head = opts?.head === true;
      return chain;
    },
    eq: (column: string, value: string) => {
      if (column === "grow_id" || column === "id") growId = value;
      return chain;
    },
    is: () => chain,
    or: () => chain,
    order: () => chain,
    limit: () => chain,
    in: () => chain,
    abortSignal: () => chain,
    maybeSingle: () => resolve(cols, growId, head),
    then: (ok: (r: QueryResult) => unknown, fail?: (e: unknown) => unknown) =>
      resolve(cols, growId, head).then(ok, fail),
  };
  return chain;
}

beforeEach(() => {
  harness.growId = "grow-1";
  harness.from.mockReset();
  harness.from.mockImplementation((table: string) => {
    if (table === "grows") {
      return query((_c, growId) =>
        Promise.resolve({ data: growId === "grow-2" ? GROW_TWO : GROW_ONE, error: null }),
      );
    }
    if (table === "tents") {
      return query((cols, growId, head) => {
        // Grow two's tent reads stay pending, like a slow network.
        if (head || growId !== "grow-1") return never();
        if (cols === "id") return Promise.resolve({ data: [{ id: "tent-1" }], error: null });
        return Promise.resolve({ data: [{ id: "tent-1", name: "Grow one tent" }], error: null });
      });
    }
    return query(() => never());
  });
});

describe("useGrowDetailData tent list across a grow switch", () => {
  it("does not keep the previous grow's tents while the new grow's tent reads are pending", async () => {
    const { result, rerender } = renderHook(() => useGrowDetailData());
    await waitFor(() =>
      expect(result.current.tentList).toEqual({
        status: "ok",
        tents: [{ id: "tent-1", name: "Grow one tent" }],
      }),
    );

    harness.growId = "grow-2";
    rerender();
    await waitFor(() => expect(result.current.grow?.id).toBe("grow-2"));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.tentList).toEqual({ status: "loading" });
  });
});
