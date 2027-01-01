import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildTypedSubstrateReadingRowsQueryKey,
  useTypedSubstrateReadingRows,
} from "@/hooks/useTypedSubstrateReadingRows";

const db = vi.hoisted(() => ({
  calls: [] as unknown[][],
  result: { data: [] as unknown, error: null as unknown },
  user: { id: "user-1" } as { id: string } | null,
}));

vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: db.user }) }));
vi.mock("@/integrations/supabase/client", () => {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "not", "is", "order"]) {
    builder[method] = (...args: unknown[]) => {
      db.calls.push([method, ...args]);
      return builder;
    };
  }
  builder.limit = async (...args: unknown[]) => {
    db.calls.push(["limit", ...args]);
    return db.result;
  };
  return {
    supabase: {
      from: (table: string) => {
        db.calls.push(["from", table]);
        return builder;
      },
    },
  };
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => {
  db.calls = [];
  db.result = { data: [{ id: "d1" }], error: null };
  db.user = { id: "user-1" };
});

describe("useTypedSubstrateReadingRows", () => {
  it("reads only this grow's rows that were not retracted, newest first", async () => {
    const { result } = renderHook(() => useTypedSubstrateReadingRows("grow-1"), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([{ id: "d1" }]));
    expect(db.calls).toEqual(
      expect.arrayContaining([
        ["from", "diary_entries"],
        ["eq", "grow_id", "grow-1"],
        ["not", "details->manual_sensor_snapshot", "is", null],
        ["is", "retracted_at", null],
        ["order", "entry_at", { ascending: false }],
      ]),
    );
  });

  it("is refreshed by a Quick Log save, through the diary_entries prefix", () => {
    expect(buildTypedSubstrateReadingRowsQueryKey("grow-1", "user-1")[0]).toBe("diary_entries");
  });

  it("reports a failed read instead of an empty one", async () => {
    db.result = { data: null, error: { message: "offline" } };
    const { result } = renderHook(() => useTypedSubstrateReadingRows("grow-1"), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });

  it("reads nothing with no grow or no signed-in grower", () => {
    renderHook(() => useTypedSubstrateReadingRows(null), { wrapper });
    db.user = null;
    renderHook(() => useTypedSubstrateReadingRows("grow-1"), { wrapper });
    expect(db.calls).toEqual([]);
  });
});
