import { beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({
  filters: [] as Array<[string, unknown]>,
  limit: 0,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const q = {
        select: () => q,
        eq: (column: string, value: unknown) => {
          harness.filters.push([column, value]);
          return q;
        },
        gte: (column: string, value: unknown) => {
          harness.filters.push([column, value]);
          return q;
        },
        is: () => q,
        order: () => q,
        limit: (value: number) => {
          harness.limit = value;
          return Promise.resolve({ data: [], error: null });
        },
      };
      return q;
    },
  },
}));

import { fetchPlantReadinessDiaryWindow } from "@/hooks/usePlantReadinessDiaryWindow";
import { READINESS_DIARY_WINDOW_LIMIT } from "@/hooks/usePlantReadinessDiaryWindow";

describe("plant readiness diary window query", () => {
  beforeEach(() => {
    harness.filters = [];
    harness.limit = 0;
  });

  it("filters by entry time and uses the timeline page size, not the recap cap of 10", async () => {
    await fetchPlantReadinessDiaryWindow("plant-a", "2026-06-08T12:00:00.000Z");
    expect(harness.filters).toContainEqual(["plant_id", "plant-a"]);
    expect(harness.filters).toContainEqual(["entry_at", "2026-06-08T12:00:00.000Z"]);
    expect(harness.limit).toBe(READINESS_DIARY_WINDOW_LIMIT);
    expect(harness.limit).toBe(100);
  });
});
