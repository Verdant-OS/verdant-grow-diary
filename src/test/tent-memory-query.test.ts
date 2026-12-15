import { describe, expect, it } from "vitest";
import {
  MANUAL_SNAPSHOT_CARD_TITLE,
  MANUAL_SNAPSHOT_SOURCE_LABEL,
} from "@/lib/manualSensorSnapshotViewModel";
import { TentMemoryQuery, type TentMemoryDiaryRow } from "@/lib/tentMemoryQueryRules";
import type { QuickLogTimelineEntry } from "@/lib/quickLogTimelineGroupingViewModel";

const TENT_ID = "bf057c45-60ae-4c60-8ce9-833eb326886a";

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

function environmentEntry(id: string): QuickLogTimelineEntry {
  return {
    kind: "environment",
    occurredAt: "2026-12-15T12:00:00.000Z",
    environmentSourceLabel: "Manual",
    environment: {
      id,
      plant_id: null,
      tent_id: TENT_ID,
      occurred_at: "2026-12-15T12:00:00.000Z",
      event_type: "environment",
      source: "manual",
      environment: { temperature_c: 24 },
    },
    environmentCard: {
      id,
      title: MANUAL_SNAPSHOT_CARD_TITLE,
      capturedAt: "2026-12-15T12:00:00.000Z",
      sourceLabel: MANUAL_SNAPSHOT_SOURCE_LABEL,
      source: "manual",
      tentId: TENT_ID,
      plantId: null,
      isTentLevel: true,
      notes: null,
      readings: [],
      severity: "ok",
      warnings: [],
      errors: [],
    },
  };
}

describe("TentMemoryQuery", () => {
  it("keeps a standalone environment entry at All and drops a chipless entry off All", () => {
    const environment = environmentEntry("env-1");
    const chipless = environmentEntry("");
    expect(TentMemoryQuery.entriesForFilter([environment, chipless], "all")).toHaveLength(2);
    expect(TentMemoryQuery.entriesForFilter([environment, chipless], "photos")).toHaveLength(0);
    expect(TentMemoryQuery.chipItems([environment])[0]?.kind).toBe("manual_sensor_snapshot");
    expect(TentMemoryQuery.chipItem(chipless)).toBeNull();
  });

  it("counts a photo action under photos and not watering", () => {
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
    expect(chips[0]?.kind).toBe("diary");
    if (chips[0]?.kind === "diary") expect(chips[0].hasPhoto).toBe(true);
    expect(TentMemoryQuery.entriesForFilter([actionEntry], "photos")).toHaveLength(1);
    expect(TentMemoryQuery.entriesForFilter([actionEntry], "watering")).toHaveLength(0);
  });

  it("reads details.photo_url on a tent and ignores it on a plant", () => {
    const fresh = row({
      id: "fresh-whole-tent-photo",
      entry_at: "2026-12-15T16:00:00.000Z",
      details: { photo_url: "photos/fresh-whole-tent.jpg" },
    });
    expect(TentMemoryQuery.scopePhotoUrl(fresh, "tent")).toBe("photos/fresh-whole-tent.jpg");
    expect(TentMemoryQuery.scopePhotoUrl(fresh, "plant")).toBeNull();
    expect(
      TentMemoryQuery.scopePhotoUrl({ ...fresh, photo_url: "photos/column.jpg" }, "plant"),
    ).toBe("photos/column.jpg");
  });
});
