// The one-line "last seen" status on each Tent page plant row. Every line must
// come from a real loaded entry; nothing is guessed when there is none.
import { describe, expect, it } from "vitest";

import { buildTentPlantLastSeen, type TentPlantLogReadState } from "@/lib/tentPlantLastSeenRules";

const NOW = Date.parse("2026-12-25T15:00:00Z");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function row(
  id: string,
  plantId: string | null,
  ageMs: number,
  over: Record<string, unknown> = {},
) {
  const at = new Date(NOW - ageMs).toISOString();
  return { id, plant_id: plantId, tent_id: "tent-1", entry_at: at, created_at: at, ...over };
}
const action = (eventType: string) => ({ details: { event_type: eventType } });

function statusFor(diaryRows: unknown[] | null, readState?: TentPlantLogReadState) {
  return buildTentPlantLastSeen({
    plantIds: ["p1"],
    diaryRows,
    readStateByPlantId: readState ? { p1: readState } : undefined,
    nowMs: NOW,
  }).get("p1");
}

describe("buildTentPlantLastSeen", () => {
  it.each([
    ["watering", 2 * DAY, "Watered 2d ago"],
    ["feeding", 3 * HOUR, "Fed 3h ago"],
    ["observation", 5 * HOUR, "Observation · 5h ago"],
    ["training", 12 * MINUTE, "Training · 12m ago"],
    ["photo", DAY, "Photo · 1d ago"],
  ])("words a %s entry from its own type and time", (type, age, text) => {
    expect(statusFor([row("a", "p1", age, action(type))], "ready")).toEqual({
      kind: "entry",
      text,
    });
  });

  it("calls a plain note a Note", () => {
    expect(statusFor([row("a", "p1", 5 * HOUR, { note: "Leaves look good" })], "ready")?.text).toBe(
      "Note · 5h ago",
    );
  });

  it("uses the newest entry whatever order the rows arrive in", () => {
    const rows = [
      row("old", "p1", 6 * DAY, action("feeding")),
      row("new", "p1", 2 * DAY, action("watering")),
      row("mid", "p1", 4 * DAY, action("training")),
    ];
    expect(statusFor(rows, "ready")?.text).toBe("Watered 2d ago");
    expect(statusFor([...rows].reverse(), "ready")?.text).toBe("Watered 2d ago");
  });

  it("names the logged action, not the photo saved along with it", () => {
    const photo = action("quicklog_photo_attachment");
    expect(
      statusFor(
        [
          row("photo", "p1", 2 * HOUR - 4_000, photo),
          row("water", "p1", 2 * HOUR, action("watering")),
        ],
        "ready",
      )?.text,
    ).toBe("Watered 2h ago");
    // A photo added later stands on its own.
    expect(
      statusFor(
        [row("photo", "p1", HOUR, photo), row("water", "p1", 2 * DAY, action("watering"))],
        "ready",
      )?.text,
    ).toBe("Photo · 1h ago");
  });

  it("says No logs yet only after that plant's read finished empty", () => {
    expect(statusFor([], "ready")).toEqual({ kind: "none", text: "No logs yet" });
    expect(statusFor([], "loading")).toEqual({ kind: "loading", text: "Loading last log…" });
    expect(statusFor([], "error")).toEqual({ kind: "unavailable", text: "Last log unavailable" });
    expect(statusFor(null)).toEqual({ kind: "unavailable", text: "Last log unavailable" });
  });

  it("does not say No logs yet when a row came back but cannot be read", () => {
    expect(statusFor([{ plant_id: "p1", note: "no id" }], "ready")?.kind).toBe("unavailable");
  });

  it("keeps showing the last loaded entry when a refresh fails", () => {
    expect(statusFor([row("a", "p1", DAY, action("watering"))], "error")?.text).toBe(
      "Watered 1d ago",
    );
  });

  it("never credits a whole-tent or another plant's entry to a plant", () => {
    const rows = [
      row("tent", null, HOUR, action("watering")),
      row("other", "p2", HOUR, action("watering")),
    ];
    expect(statusFor(rows, "ready")?.text).toBe("No logs yet");
  });

  it("never turns a missing, invalid or future date into an age", () => {
    const undated = { kind: "undated", text: "Logged, date unknown" };
    expect(statusFor([{ id: "a", plant_id: "p1" }], "ready")).toEqual(undated);
    expect(statusFor([{ id: "a", plant_id: "p1", entry_at: "soon" }], "ready")).toEqual(undated);
    expect(statusFor([row("a", "p1", -DAY, action("watering"))], "ready")).toEqual(undated);
    // A future-dated entry does not hide the real last one.
    expect(
      statusFor(
        [row("future", "p1", -DAY, action("feeding")), row("real", "p1", DAY, action("watering"))],
        "ready",
      )?.text,
    ).toBe("Watered 1d ago");
  });

  it("reads a just-saved log as just now, allowing for a small clock difference", () => {
    expect(statusFor([row("a", "p1", 20_000, action("watering"))], "ready")?.text).toBe(
      "Watered just now",
    );
    expect(statusFor([row("a", "p1", -30_000, action("watering"))], "ready")?.text).toBe(
      "Watered just now",
    );
  });

  it("answers every plant asked about from one shared row list", () => {
    const seen = buildTentPlantLastSeen({
      plantIds: ["p1", "p2", "p3"],
      diaryRows: [
        row("a", "p1", 2 * DAY, action("watering")),
        row("b", "p2", HOUR, action("feeding")),
      ],
      readStateByPlantId: { p1: "ready", p2: "ready", p3: "ready" },
      nowMs: NOW,
    });
    expect([...seen.values()].map((status) => status.text)).toEqual([
      "Watered 2d ago",
      "Fed 1h ago",
      "No logs yet",
    ]);
  });
});
