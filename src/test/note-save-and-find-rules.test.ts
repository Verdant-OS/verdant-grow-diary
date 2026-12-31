/**
 * Saving a note from "Add note" and finding it again (VFA-20261230-N01/T01).
 * Pure rules only; the mounted path is in note-save-and-find-daily-check.test.tsx.
 */
import { describe, expect, it } from "vitest";
import {
  buildDailyCheckTimelineHref,
  dailyCheckMethodToActivityId,
  resolveDailyCheckInlineActivityId,
} from "@/lib/dailyCheckPostSubmitRules";
import { buildLinkedGrowEventTimelineAnchorId } from "@/lib/timelineEntryAnchorRules";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";

describe("buildDailyCheckTimelineHref with a saved entry", () => {
  it("names the saved entry after the existing filters", () => {
    expect(
      buildDailyCheckTimelineHref({
        growId: "g1",
        plantId: "p1",
        tentId: "t1",
        growEventId: EVENT_ID,
      }),
    ).toBe(`/timeline?growId=g1&plantId=p1&tentId=t1#timeline-entry-${EVENT_ID}`);
  });

  it("uses the anchor the Timeline gives the saved note's diary row", () => {
    const href = buildDailyCheckTimelineHref({ growId: "g1", growEventId: EVENT_ID });
    expect(href.slice(href.indexOf("#") + 1)).toBe(
      buildLinkedGrowEventTimelineAnchorId({ linked_grow_event_id: EVENT_ID }),
    );
  });

  it.each([undefined, null, "", "   ", 'x" onclick="', "a/b", "a#b"])(
    "keeps the plain link when the saved id is missing or unsafe (%j)",
    (growEventId) => {
      expect(buildDailyCheckTimelineHref({ growId: "g1", plantId: "p1", growEventId })).toBe(
        "/timeline?growId=g1&plantId=p1",
      );
    },
  );
});

describe("resolveDailyCheckInlineActivityId", () => {
  it("opens the Note editor for a note link on its own plant", () => {
    expect(
      resolveDailyCheckInlineActivityId({
        methodHint: "note",
        routePlantId: "p1",
        selectedPlantId: "p1",
      }),
    ).toBe("note");
  });

  it.each([
    ["no resolved plant", "", ""],
    ["missing ids", null, undefined],
    ["a different plant was picked", "p1", "p2"],
    ["the picked plant was cleared", "p1", null],
  ])("keeps the chooser when %s", (_label, routePlantId, selectedPlantId) => {
    expect(
      resolveDailyCheckInlineActivityId({ methodHint: "note", routePlantId, selectedPlantId }),
    ).toBeNull();
  });

  it.each(["watering", "photo", "sensor", null] as const)(
    "leaves method=%s as it was",
    (methodHint) => {
      expect(
        resolveDailyCheckInlineActivityId({ methodHint, routePlantId: "", selectedPlantId: "" }),
      ).toBe(dailyCheckMethodToActivityId(methodHint));
    },
  );

  it("does not add note to the Quick Log dialog prefill", () => {
    expect(dailyCheckMethodToActivityId("note")).toBeNull();
  });
});
