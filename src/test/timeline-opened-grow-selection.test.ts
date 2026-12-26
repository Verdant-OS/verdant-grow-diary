import { describe, expect, it } from "vitest";
import {
  TimelineOpenedGrow,
  type TimelineVisitStorage,
} from "@/lib/timelineOpenedGrow";

class MemoryStorage implements TimelineVisitStorage {
  private readonly values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

const grows = [
  { id: "toad-venom", createdAt: "2024-01-01T00:00:00.000Z" },
  { id: "skunk-gas", createdAt: "2025-06-01T00:00:00.000Z" },
  { id: "tied-b", createdAt: "2025-06-01T00:00:00.000Z" },
];

describe("TimelineOpenedGrow", () => {
  it("opens on the grow the grower was viewing instead of the stored active grow", () => {
    const choice = TimelineOpenedGrow.resolve({
      urlGrowId: null,
      visits: [{ growId: "skunk-gas", atMs: 20, reason: "route" }],
      storeGrowId: "toad-venom",
      grows,
      growsSettled: true,
    });
    expect(choice).toEqual({ growId: "skunk-gas", source: "visit" });
  });

  it("prefers the grow a confirmed log named when that log is newer than the viewed grow", () => {
    const choice = TimelineOpenedGrow.resolve({
      urlGrowId: null,
      visits: [
        { growId: "toad-venom", atMs: 10, reason: "route" },
        { growId: "skunk-gas", atMs: 30, reason: "log" },
      ],
      storeGrowId: "toad-venom",
      grows,
      growsSettled: true,
    });
    expect(choice).toEqual({ growId: "skunk-gas", source: "visit" });
  });

  it("keeps an explicit URL grow and does not fall through when that grow is not in the list", () => {
    const missing = TimelineOpenedGrow.resolve({
      urlGrowId: "missing",
      visits: [{ growId: "skunk-gas", atMs: 30, reason: "log" }],
      storeGrowId: "toad-venom",
      grows,
      growsSettled: true,
    });
    expect(missing).toEqual({ growId: null, source: "none" });

    const named = TimelineOpenedGrow.resolve({
      urlGrowId: "toad-venom",
      visits: [{ growId: "skunk-gas", atMs: 30, reason: "log" }],
      storeGrowId: "skunk-gas",
      grows,
      growsSettled: true,
    });
    expect(named).toEqual({ growId: "toad-venom", source: "url" });
  });

  it("falls back to the newest created grow, then the smaller id, when nothing was visited", () => {
    const choice = TimelineOpenedGrow.resolve({
      urlGrowId: "  ",
      visits: [],
      storeGrowId: null,
      grows,
      growsSettled: true,
    });
    expect(choice).toEqual({ growId: "skunk-gas", source: "fallback" });
  });

  it("ignores a visited grow that is not in the settled list and uses the stored grow", () => {
    const choice = TimelineOpenedGrow.resolve({
      urlGrowId: null,
      visits: [{ growId: "gone", atMs: 50, reason: "route" }],
      storeGrowId: "toad-venom",
      grows,
      growsSettled: true,
    });
    expect(choice).toEqual({ growId: "toad-venom", source: "store" });
  });

  it("records the route visit and the log visit for the signed-in owner only", () => {
    const storage = new MemoryStorage();
    TimelineOpenedGrow.record({
      storage,
      ownerId: "owner-1",
      growId: " skunk-gas ",
      reason: "route",
      atMs: 10,
    });
    TimelineOpenedGrow.record({
      storage,
      ownerId: "owner-1",
      growId: "toad-venom",
      reason: "log",
      atMs: 11,
    });
    TimelineOpenedGrow.record({
      storage,
      ownerId: null,
      growId: "other",
      reason: "route",
      atMs: 12,
    });
    expect(TimelineOpenedGrow.read(storage, "owner-1")).toEqual([
      { growId: "skunk-gas", atMs: 10, reason: "route" },
      { growId: "toad-venom", atMs: 11, reason: "log" },
    ]);
    expect(TimelineOpenedGrow.read(storage, "owner-2")).toEqual([]);
  });
});
