import { describe, expect, it } from "vitest";
import { TIMELINE_MEMORY_DEFAULT_LIMIT } from "@/hooks/useTimelineMemory";
import { TentMemoryQuery, type TentMemoryDiaryRow } from "@/lib/tentMemoryQueryRules";
import type { QuickLogTimelineEntry } from "@/lib/quickLogTimelineGroupingViewModel";

const TENT_ID = "bf057c45-60ae-4c60-8ce9-833eb326886a";
const OTHER_TENT = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

function row(
  overrides: Partial<TentMemoryDiaryRow> & Pick<TentMemoryDiaryRow, "id" | "entry_at">,
): TentMemoryDiaryRow {
  return {
    tent_id: TENT_ID,
    plant_id: null,
    note: null,
    photo_url: null,
    details: {},
    ...overrides,
  };
}

/**
 * The old tent read: newest `pageSize` rows for this tent, then drop
 * companion mirrors. Mirrors still occupy the page. Other tents never
 * enter, because the query filters `tent_id` before the cap.
 */
function cappedThenSkipped(
  rows: readonly TentMemoryDiaryRow[],
  pageSize: number,
): TentMemoryDiaryRow[] {
  return rows
    .filter((entry) => entry.tent_id === TENT_ID)
    .sort(TentMemoryQuery.compareNewest)
    .slice(0, pageSize)
    .filter((entry) => !TentMemoryQuery.isCompanion(entry));
}

describe("TentMemoryQuery", () => {
  it("shows a new whole-tent Quick Log photo and keeps the Oct 14 card when mirrors fill the page", () => {
    const pageSize = TIMELINE_MEMORY_DEFAULT_LIMIT;
    const mirrors = Array.from({ length: pageSize - 9 }, (_, index) =>
      row({
        id: `mirror-${index}`,
        entry_at: `2026-11-${String((index % 28) + 1).padStart(2, "0")}T12:00:00.000Z`,
        note: "older quick log",
        details: { linked_grow_event_id: `event-${index}` },
      }),
    );
    const visible = Array.from({ length: 8 }, (_, index) =>
      row({
        id: `visible-${index}`,
        entry_at: `2026-12-0${index + 1}T12:00:00.000Z`,
        note: `Visible ${index}`,
        photo_url: index < 6 ? `photos/visible-${index}.jpg` : null,
      }),
    );
    const oct14 = row({
      id: "oct-14-photo",
      entry_at: "2026-10-14T18:00:00.000Z",
      note: "Oct 14 canopy",
      photo_url: "photos/oct-14.jpg",
    });
    const otherTent = row({
      id: "other-tent-newer",
      tent_id: OTHER_TENT,
      entry_at: "2026-12-15T18:00:00.000Z",
      note: "someone else",
      photo_url: "photos/other.jpg",
    });
    const existing = [...mirrors, ...visible, oct14, otherTent];
    const fresh = row({
      id: "fresh-whole-tent-photo",
      entry_at: "2026-12-15T16:00:00.000Z",
      note: "Whole tent",
      photo_url: null,
      details: {
        event_type: "observation",
        source: "manual",
        linked_grow_event_id: "grow-event-fresh",
        photo_url: "photos/fresh-whole-tent.jpg",
      },
    });

    const buggyBefore = cappedThenSkipped(existing, pageSize);
    const buggyAfter = cappedThenSkipped([...existing, fresh], pageSize);
    expect(buggyBefore.map((entry) => entry.id)).toContain("oct-14-photo");
    expect(buggyBefore).toHaveLength(9);
    expect(buggyAfter.map((entry) => entry.id)).not.toContain("oct-14-photo");
    expect(buggyAfter.map((entry) => entry.id)).not.toContain("fresh-whole-tent-photo");
    expect(buggyAfter).toHaveLength(8);

    const primary = TentMemoryQuery.primaryPage([...existing, fresh], TENT_ID, pageSize);
    expect(primary.map((entry) => entry.id)).toContain("oct-14-photo");
    expect(primary.some((entry) => TentMemoryQuery.isCompanion(entry))).toBe(false);
    expect(TentMemoryQuery.companionPage([...existing, fresh], TENT_ID, pageSize)[0]?.id).toBe(
      "fresh-whole-tent-photo",
    );

    const before = TentMemoryQuery.selectVisibleRows(existing, TENT_ID, pageSize);
    const after = TentMemoryQuery.selectVisibleRows([...existing, fresh], TENT_ID, pageSize);

    expect(before.map((entry) => entry.id)).toContain("oct-14-photo");
    expect(before.map((entry) => entry.id)).not.toContain("other-tent-newer");
    expect(after.map((entry) => entry.id)).not.toContain("fresh-whole-tent-photo");
    expect(after.map((entry) => entry.id)).toContain("oct-14-photo");
    expect(after.map((entry) => entry.id)).not.toContain("other-tent-newer");
    expect(after).toHaveLength(before.length);
    const actionEntry: QuickLogTimelineEntry = {
      kind: "action",
      occurredAt: "2026-12-15T16:00:00.000Z",
      actionSourceLabel: "Manual",
      action: {
        id: "grow-event-fresh",
        kind: "note",
        source: "manual",
        plantId: null,
        tentId: TENT_ID,
        occurredAt: "2026-12-15T16:00:00.000Z",
        noteText: "trichome check",
        photo: {
          diaryEntryId: "fresh-whole-tent-photo",
          entryAt: "2026-12-15T16:00:00.000Z",
          photoUrl: "photos/fresh-whole-tent.jpg",
          detailsPhotoUrl: "photos/fresh-whole-tent.jpg",
        },
      },
    };
    const chips = TentMemoryQuery.chipItems([actionEntry]);
    expect(chips).toHaveLength(1);
    expect(chips[0]?.hasPhoto).toBe(true);
    expect(TentMemoryQuery.entriesForFilter([actionEntry], "photos")).toHaveLength(1);
    expect(TentMemoryQuery.entriesForFilter([actionEntry], "watering")).toHaveLength(0);
    expect(TentMemoryQuery.photoUrl(fresh)).toBe("photos/fresh-whole-tent.jpg");
  });

  it("returns one card when two rows share a linked grow event", () => {
    const mirror = row({
      id: "diary-mirror",
      entry_at: "2026-12-15T16:00:00.000Z",
      note: "Whole tent",
      details: { linked_grow_event_id: "grow-event-1", photo_url: "photos/note.jpg" },
    });
    const duplicate = row({
      id: "diary-mirror-copy",
      entry_at: "2026-12-15T16:00:01.000Z",
      note: "Whole tent",
      details: { linked_grow_event_id: "grow-event-1" },
    });

    const cards = TentMemoryQuery.projectCards([mirror], [duplicate], TENT_ID);

    expect(cards).toHaveLength(1);
    expect(cards[0]?.id).toBe("diary-mirror-copy");
  });
});
