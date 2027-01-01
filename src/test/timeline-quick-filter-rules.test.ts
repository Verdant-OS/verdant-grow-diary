import { describe, expect, it } from "vitest";
import {
  buildTimelinePlantPills,
  buildTimelineQuickFilterItem,
  matchTimelineQuickFilter,
  readTimelineActivePlants,
  timelineOlderLogsState,
  timelineQuickFilterCategory,
  timelineQuickLogKind,
  toTimelineQuickFilterRow,
  type TimelineActivePlant,
} from "@/lib/timelineQuickFilterRules";

const noPhoto = () => false;

function row(
  id: string,
  eventType: string,
  entryAt: string | null,
  extra: { plant_id?: string | null; tent_id?: string | null; details?: object } = {},
) {
  return toTimelineQuickFilterRow({
    id,
    note: null,
    plant_id: extra.plant_id ?? null,
    tent_id: extra.tent_id ?? null,
    entry_at: entryAt,
    details: { event_type: eventType, ...extra.details },
  });
}

function plant(id: string, name: string, extra: Partial<TimelineActivePlant> = {}) {
  return { id, name, growId: "g1", tentId: "t1", stage: "flower", startedAt: null, ...extra };
}

const pillInput = {
  growId: "g1",
  tentId: null,
  selectedPlantId: null,
  plantNamesById: null,
  plantTentIdsById: null,
  tentNamesById: null,
};

describe("timelineQuickLogKind", () => {
  it.each(["watering", "feeding", "water", "feed", "Feeding"])("maps %s to Water/Feed", (type) => {
    expect(timelineQuickLogKind({ details: { event_type: type } })).toBe("waterfeed");
  });

  it("reads the type of a Quick Log activity row from entry_type", () => {
    expect(timelineQuickLogKind({ entry_type: "feeding", details: null })).toBe("waterfeed");
  });

  it.each(["symptoms", "pest_disease", "diagnosis"])("maps %s to Issues", (type) => {
    expect(timelineQuickLogKind({ details: { event_type: type } })).toBe("issue");
  });

  it("maps a Quick Log issue to Issues, and a plain observation to neither", () => {
    expect(timelineQuickLogKind({ details: { event_type: "observation", subtype: "issue" } })).toBe(
      "issue",
    );
    expect(timelineQuickLogKind({ details: { event_type: "observation" } })).toBeNull();
  });

  it("maps notes, training and unreadable rows to neither", () => {
    expect(timelineQuickLogKind({ details: { event_type: "note" } })).toBeNull();
    expect(timelineQuickLogKind({ details: { event_type: "training" } })).toBeNull();
    expect(timelineQuickLogKind({ details: null })).toBeNull();
    expect(timelineQuickLogKind(null)).toBeNull();
  });
});

describe("timelineQuickFilterCategory", () => {
  it("knows its own filters and returns null for the other event chips", () => {
    expect(timelineQuickFilterCategory("all")).toBe("all");
    expect(timelineQuickFilterCategory("waterfeed")).toBe("waterfeed");
    expect(timelineQuickFilterCategory("note")).toBeNull();
  });
});

describe("matchTimelineQuickFilter", () => {
  const rows = [
    row("old-feed", "feeding", "2026-11-01T10:00:00Z", { plant_id: "p1", tent_id: "t1" }),
    row("new-water", "watering", "2026-11-10T10:00:00Z", { plant_id: "p1", tent_id: "t1" }),
    row("other-plant", "watering", "2026-11-12T10:00:00Z", { plant_id: "p2", tent_id: "t1" }),
    row("tent-feed", "feeding", "2026-11-17T10:00:00Z", { tent_id: "t1" }),
    row("other-tent-feed", "feeding", "2026-11-18T10:00:00Z", { tent_id: "t2" }),
    row("note", "note", "2026-11-20T10:00:00Z", { plant_id: "p1", tent_id: "t1" }),
    row("bad-time", "watering", null, { plant_id: "p1", tent_id: "t1" }),
  ];

  it("returns every Water/Feed row newest first, unreadable times last", () => {
    const result = matchTimelineQuickFilter({
      rows,
      category: "waterfeed",
      plantId: null,
      plantTentId: null,
      isPhoto: noPhoto,
    });
    expect(result.matches.map((r) => r.id)).toEqual([
      "other-tent-feed",
      "tent-feed",
      "other-plant",
      "new-water",
      "old-feed",
      "bad-time",
    ]);
    expect(result.latestWholeTent).toBeNull();
  });

  it("combines a category with one plant and reports the tent's own log apart", () => {
    const result = matchTimelineQuickFilter({
      rows,
      category: "waterfeed",
      plantId: "p1",
      plantTentId: "t1",
      isPhoto: noPhoto,
    });
    expect(result.matches.map((r) => r.id)).toEqual(["new-water", "old-feed", "bad-time"]);
    expect(result.latestWholeTent?.id).toBe("tent-feed");
  });

  it("shows every log of one plant, without a whole-tent line", () => {
    const result = matchTimelineQuickFilter({
      rows,
      category: "all",
      plantId: "p1",
      plantTentId: "t1",
      isPhoto: noPhoto,
    });
    expect(result.matches.map((r) => r.id)).toEqual(["note", "new-water", "old-feed", "bad-time"]);
    expect(result.latestWholeTent).toBeNull();
  });

  it("uses the caller's photo rule and never mutates its input", () => {
    const before = rows.map((r) => r.id);
    const result = matchTimelineQuickFilter({
      rows,
      category: "photo",
      plantId: null,
      plantTentId: null,
      isPhoto: (r) => r.id === "note",
    });
    expect(result.matches.map((r) => r.id)).toEqual(["note"]);
    expect(rows.map((r) => r.id)).toEqual(before);
  });

  it("returns nothing for an unknown plant", () => {
    const result = matchTimelineQuickFilter({
      rows,
      category: "issue",
      plantId: "missing",
      plantTentId: null,
      isPhoto: noPhoto,
    });
    expect(result).toEqual({ matches: [], latestWholeTent: null });
  });
});

describe("readTimelineActivePlants", () => {
  it("keeps only the owner's named, active plants", () => {
    const raw = [
      { id: "p1", name: " SG-1 ", user_id: "u1", grow_id: "g1", is_archived: false },
      { id: "p2", name: "Archived", user_id: "u1", grow_id: "g1", is_archived: true },
      { id: "p3", name: "Someone else's", user_id: "u2", grow_id: "g1", is_archived: false },
      { id: "p4", name: "  ", user_id: "u1", grow_id: "g1", is_archived: false },
      null,
    ];
    expect(readTimelineActivePlants(raw, "u1")).toEqual([
      { id: "p1", name: "SG-1", growId: "g1", tentId: null, stage: null, startedAt: null },
    ]);
  });

  it("tells an unavailable list from an empty one", () => {
    expect(readTimelineActivePlants(undefined, "u1")).toBeNull();
    expect(readTimelineActivePlants([], null)).toBeNull();
    expect(readTimelineActivePlants([], "u1")).toEqual([]);
  });
});

describe("buildTimelinePlantPills", () => {
  it("lists this grow's plants in natural name order", () => {
    const pills = buildTimelinePlantPills({
      ...pillInput,
      activePlants: [
        plant("a", "SG-10"),
        plant("b", "SG-2"),
        plant("c", "Other grow", { growId: "g2" }),
        plant("d", "Legacy", { growId: null, tentId: "t9" }),
      ],
      plantTentIdsById: new Map([["d", "t9"]]),
    });
    expect(pills.map((p) => p.label)).toEqual(["Legacy", "SG-2", "SG-10"]);
  });

  it("narrows to the picked tent but keeps the plant already picked", () => {
    const pills = buildTimelinePlantPills({
      ...pillInput,
      activePlants: [plant("a", "SG-1"), plant("b", "SG-2", { tentId: "t2" })],
      tentId: "t1",
      selectedPlantId: "archived",
      plantNamesById: new Map([["archived", "Old mother"]]),
    });
    expect(pills).toEqual([
      { id: "archived", label: "Old mother" },
      { id: "a", label: "SG-1" },
    ]);
  });

  it("adds the tent only when two plants share a name", () => {
    const pills = buildTimelinePlantPills({
      ...pillInput,
      activePlants: [
        plant("a", "Clone"),
        plant("b", "Clone", { tentId: "t2" }),
        plant("c", "SG-1"),
      ],
      tentNamesById: new Map([
        ["t1", "Veg"],
        ["t2", "Flower"],
      ]),
    });
    expect(pills.map((p) => p.label)).toEqual(["Clone (Flower)", "Clone (Veg)", "SG-1"]);
  });

  it("shows no plant pill when the plant list is unavailable", () => {
    expect(buildTimelinePlantPills({ ...pillInput, activePlants: null })).toEqual([]);
  });
});

describe("timelineOlderLogsState", () => {
  it("is honest about what is not loaded", () => {
    expect(timelineOlderLogsState([{ loaded: 3, total: 3 }])).toBe("none");
    expect(
      timelineOlderLogsState([
        { loaded: 3, total: null },
        { loaded: 100, total: 240 },
      ]),
    ).toBe("loadable");
    expect(timelineOlderLogsState([{ loaded: 3, total: null }])).toBe("unknown");
  });
});

describe("buildTimelineQuickFilterItem", () => {
  const names = {
    plantNamesById: new Map([["p1", "SG-1"]]),
    tentNamesById: new Map([["t1", "Flower Tent"]]),
  };

  it("names the plant, or the whole tent when there is no plant", () => {
    expect(
      buildTimelineQuickFilterItem(
        row("a", "feed", "2026-11-01T10:00:00Z", { plant_id: "p1", tent_id: "t1" }),
        names,
      ),
    ).toEqual({
      id: "a",
      typeLabel: "Feeding",
      entryAt: "2026-11-01T10:00:00Z",
      target: "SG-1",
      note: null,
    });
    expect(
      buildTimelineQuickFilterItem(row("b", "watering", null, { tent_id: "t1" }), names).target,
    ).toBe("Flower Tent, whole tent");
  });
});
