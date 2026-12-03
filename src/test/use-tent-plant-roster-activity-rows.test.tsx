/**
 * useTentPlantRosterActivity — the raw diary rows it fetched, exposed for the
 * tent page's plant-card photo fallback (#3141). Kept apart from the locked
 * use-tent-plant-roster-activity.test.tsx.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

import { useTentPlantRosterActivity } from "@/hooks/useTentPlantRosterActivity";

const mocks = vi.hoisted(() => ({
  diaryByPlant: new Map<string, unknown[]>(),
}));

vi.mock("@/integrations/supabase/client", () => {
  function from(_table: string) {
    let plantId = "";
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: (col: string, v: string) => {
        if (col === "plant_id") plantId = v;
        return builder;
      },
      is: () => builder,
      order: () => builder,
      limit: () => Promise.resolve({ data: mocks.diaryByPlant.get(plantId) ?? [], error: null }),
    };
    return builder;
  }
  return { supabase: { from } };
});

function wrap() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

function diaryRow(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "e",
    event_type: "quick_log",
    created_at: "2026-06-15T10:00:00.000Z",
    entry_at: "2026-06-15T10:00:00.000Z",
    note: "Trichome inspection",
    plant_id: "p1",
    tent_id: "t1",
    photo_url: null,
    ...over,
  };
}

beforeEach(() => {
  mocks.diaryByPlant.clear();
});

describe("useTentPlantRosterActivity rows", () => {
  it("exposes each plant's fetched diary rows for the card photo fallback", async () => {
    const p1Photo = diaryRow({ id: "a", plant_id: "p1", photo_url: "owner-1/diary/a.jpg" });
    const p2Note = diaryRow({ id: "b", plant_id: "p2" });
    mocks.diaryByPlant.set("p1", [p1Photo]);
    mocks.diaryByPlant.set("p2", [p2Note]);
    const { result } = renderHook(
      () =>
        useTentPlantRosterActivity([
          { id: "p1", name: "Alpha" },
          { id: "p2", name: "Beta" },
        ]),
      { wrapper: wrap() },
    );
    await waitFor(() => expect(result.current.rows).toHaveLength(2));
    expect(result.current.rows).toEqual(expect.arrayContaining([p1Photo, p2Note]));
  });

  it("returns an empty row list when no plants given", () => {
    const { result } = renderHook(() => useTentPlantRosterActivity([]), { wrapper: wrap() });
    expect(result.current.rows).toEqual([]);
  });
});
