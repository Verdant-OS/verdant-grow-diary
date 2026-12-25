// What the Tent page plant rows read: the roster hook's one diary read per
// plant (no extra read for the rows), where each read stands, and the refresh
// after a save so a row does not keep an old "last seen".
import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useTentPlantRosterActivity } from "@/hooks/useTentPlantRosterActivity";
import { buildQuickLogV2RefreshQueryKeys } from "@/lib/quickLogV2RefreshRules";

const db = vi.hoisted(() => ({
  reads: [] as string[],
  answer: new Map<string, () => Promise<{ data: unknown[] | null; error: unknown }>>(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      let plantId = "";
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: (_column: string, value: string) => {
          plantId = value;
          return builder;
        },
        is: () => builder,
        order: () => builder,
        limit: () => {
          db.reads.push(`${table}:${plantId}`);
          return db.answer.get(plantId)?.() ?? Promise.resolve({ data: [], error: null });
        },
      };
      return builder;
    },
  },
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createElement(QueryClientProvider, { client }, children);
}

const PLANTS = [{ id: "p1" }, { id: "p2" }, { id: "p3" }];

beforeEach(() => {
  db.reads = [];
  db.answer.clear();
});

describe("diary reads behind the Tent plant rows", () => {
  it("tells an empty plant from one still loading and one that failed", async () => {
    db.answer.set("p2", () => new Promise(() => undefined));
    db.answer.set("p3", () => Promise.resolve({ data: null, error: { message: "offline" } }));
    const { result } = renderHook(() => useTentPlantRosterActivity(PLANTS), { wrapper });
    expect(result.current.readStateByPlantId).toEqual({
      p1: "loading",
      p2: "loading",
      p3: "loading",
    });
    await waitFor(() =>
      expect(result.current.readStateByPlantId).toEqual({
        p1: "ready",
        p2: "loading",
        p3: "error",
      }),
    );
  });

  it("adds no read: still one diary read per plant", async () => {
    const { result } = renderHook(() => useTentPlantRosterActivity(PLANTS), { wrapper });
    await waitFor(() =>
      expect(Object.values(result.current.readStateByPlantId)).toEqual(["ready", "ready", "ready"]),
    );
    expect([...db.reads].sort()).toEqual([
      "diary_entries:p1",
      "diary_entries:p2",
      "diary_entries:p3",
    ]);
  });
});

describe("refresh after a Quick Log save", () => {
  const keysFor = (targetType: "plant" | "tent", targetId: string) =>
    buildQuickLogV2RefreshQueryKeys({ targetType, targetId, tentId: "tent-1" }).map((key) =>
      JSON.stringify(key),
    );

  it("refreshes the saved plant's row, and only that plant's", () => {
    const keys = keysFor("plant", "p1").filter((key) => key.includes("tent_plant_roster_activity"));
    expect(keys).toEqual([JSON.stringify(["tent_plant_roster_activity", "p1"])]);
  });

  it("leaves the plant rows alone after a whole-tent save", () => {
    expect(keysFor("tent", "tent-1").join()).not.toContain("tent_plant_roster_activity");
  });
});
