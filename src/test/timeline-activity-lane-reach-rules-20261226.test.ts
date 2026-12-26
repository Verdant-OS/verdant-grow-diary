/**
 * Activity-lane reach for the Timeline unlogged-day line.
 * Synthetic counts only.
 */
import { describe, expect, it } from "vitest";
import { TimelineActivityLaneReachRules } from "@/lib/timelineActivityLaneReachRules";

describe("TimelineActivityLaneReachRules.hasMore", () => {
  it("treats a short page as complete when the exact count is missing", () => {
    expect(TimelineActivityLaneReachRules.hasMore(0, null)).toBe(false);
    expect(TimelineActivityLaneReachRules.hasMore(40, null)).toBe(false);
  });

  it("leaves a full page unread when the exact count is missing", () => {
    expect(TimelineActivityLaneReachRules.hasMore(100, null)).toBeNull();
    expect(TimelineActivityLaneReachRules.hasMore(140, null)).toBeNull();
  });

  it("uses a finite count when the read returned one", () => {
    expect(TimelineActivityLaneReachRules.hasMore(0, 0)).toBe(false);
    expect(TimelineActivityLaneReachRules.hasMore(100, 140)).toBe(true);
    expect(TimelineActivityLaneReachRules.hasMore(100, 100)).toBe(false);
  });
});
