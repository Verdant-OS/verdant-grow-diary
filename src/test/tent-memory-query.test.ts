import { describe, expect, it } from "vitest";
import { TIMELINE_MEMORY_DEFAULT_LIMIT } from "@/hooks/useTimelineMemory";
import { TentMemoryQuery, type TentMemoryDiaryRow } from "@/lib/tentMemoryQueryRules";

const TENT_ID = "bf057c45-60ae-4c60-8ce9-833eb326886a";

function tentRow(index: number, overrides: Partial<TentMemoryDiaryRow> = {}): TentMemoryDiaryRow {
  const day = String(index + 1).padStart(2, "0");
  return {
    id: `tent-row-${index}`,
    tent_id: TENT_ID,
    plant_id: null,
    entry_at: `2024-06-${day}T12:00:00.000Z`,
    note: `Tent note ${index}`,
    photo_url: index % 2 === 0 ? `photos/${index}.jpg` : null,
    details: {},
    ...overrides,
  };
}

describe("TentMemoryQuery", () => {
  it("returns a fresh whole-tent Quick Log photo and raises the tent count by 1", () => {
    const limit = TIMELINE_MEMORY_DEFAULT_LIMIT;
    const existing = Array.from({ length: limit }, (_, index) => tentRow(index));
    const fresh = tentRow(limit, {
      id: "fresh-whole-tent-photo",
      entry_at: "2026-12-15T16:00:00.000Z",
      note: "Whole tent",
      photo_url: "photos/fresh-whole-tent.jpg",
      details: { event_type: "photo", source: "manual", linked_grow_event_id: "grow-event-fresh" },
    });

    const before = TentMemoryQuery.selectVisibleRows(existing, TENT_ID);
    const after = TentMemoryQuery.selectVisibleRows([...existing, fresh], TENT_ID);

    expect(after[0]?.id).toBe("fresh-whole-tent-photo");
    expect(after).toHaveLength(before.length + 1);
  });

  it("keeps older tent rows when a new whole-tent Quick Log row is added", () => {
    const limit = TIMELINE_MEMORY_DEFAULT_LIMIT;
    const existing = Array.from({ length: limit }, (_, index) => tentRow(index));
    const oldestId = existing[0]?.id;
    const fresh = tentRow(limit, {
      id: "fresh-whole-tent-note",
      entry_at: "2026-12-15T16:05:00.000Z",
      note: "Whole tent note",
      photo_url: null,
      details: {
        event_type: "observation",
        source: "manual",
        linked_grow_event_id: "grow-event-note",
      },
    });

    const after = TentMemoryQuery.selectVisibleRows([...existing, fresh], TENT_ID);

    expect(after.map((row) => row.id)).toContain(oldestId);
    expect(after.map((row) => row.id)).toContain("fresh-whole-tent-note");
    expect(after).toHaveLength(limit + 1);
  });
});
