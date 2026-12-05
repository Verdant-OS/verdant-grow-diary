import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import {
  TimelineOpenedGrow,
  type TimelineVisitStorage,
} from "@/lib/timelineOpenedGrow";
import TimelineGrowVisitRecorder from "@/components/TimelineGrowVisitRecorder";

class MemoryStorage implements TimelineVisitStorage {
  readonly values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

class ThrowingStorage implements TimelineVisitStorage {
  getItem(): string | null {
    throw new Error("session get blocked");
  }
  setItem(): void {
    throw new Error("session set blocked");
  }
}

const grows = [
  { id: "grow-a", createdAt: "2024-01-01T00:00:00.000Z" },
  { id: "grow-b", createdAt: "2025-06-01T00:00:00.000Z" },
];

describe("TimelineOpenedGrow explicit choice", () => {
  it("lets a newer Set active choice beat an older viewed grow", () => {
    const choice = TimelineOpenedGrow.resolve({
      urlGrowId: null,
      visits: [
        { growId: "grow-a", atMs: 10, reason: "route" },
        { growId: "grow-b", atMs: 20, reason: "choice" },
      ],
      storeGrowId: "grow-b",
      grows,
      growsSettled: true,
    });
    expect(choice).toEqual({ growId: "grow-b", source: "visit" });
  });

  it("keeps a newer viewed grow ahead of an older explicit choice", () => {
    const choice = TimelineOpenedGrow.resolve({
      urlGrowId: null,
      visits: [
        { growId: "grow-b", atMs: 10, reason: "choice" },
        { growId: "grow-a", atMs: 30, reason: "route" },
      ],
      storeGrowId: "grow-b",
      grows,
      growsSettled: true,
    });
    expect(choice).toEqual({ growId: "grow-a", source: "visit" });
  });

  it("ignores an archived grow id and uses the stored active grow", () => {
    const choice = TimelineOpenedGrow.resolve({
      urlGrowId: null,
      visits: [{ growId: "archived-grow", atMs: 50, reason: "route" }],
      storeGrowId: "grow-b",
      grows,
      growsSettled: true,
    });
    expect(choice).toEqual({ growId: "grow-b", source: "store" });
  });

  it("survives a storage get and set that throw", () => {
    const storage = new ThrowingStorage();
    expect(() =>
      TimelineOpenedGrow.record({
        storage,
        ownerId: "owner-a",
        growId: "grow-a",
        reason: "route",
        atMs: 1,
      }),
    ).not.toThrow();
    expect(TimelineOpenedGrow.read(storage, "owner-a")).toEqual([]);
  });

  it("does not leak one owner's marks to another signed-in user", () => {
    const storage = new MemoryStorage();
    TimelineOpenedGrow.record({
      storage,
      ownerId: "owner-a",
      growId: "grow-a",
      reason: "route",
      atMs: 5,
    });
    expect(TimelineOpenedGrow.read(storage, "owner-b")).toEqual([]);
    expect(TimelineOpenedGrow.read(storage, "owner-a")).toEqual([
      { growId: "grow-a", atMs: 5, reason: "route" },
    ]);
  });
});

const providerState = vi.hoisted(() => ({
  ownerId: "owner-a" as string | null,
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({
    user: providerState.ownerId ? { id: providerState.ownerId } : null,
    session: null,
    loading: false,
    signOut: vi.fn(),
  }),
}));

describe("TimelineGrowVisitRecorder", () => {
  beforeEach(() => {
    providerState.ownerId = "owner-a";
    window.sessionStorage.clear();
  });

  it("records the viewed grow for the signed-in owner only", async () => {
    const view = render(<TimelineGrowVisitRecorder growId="grow-a" reason="route" />);
    await waitFor(() =>
      expect(TimelineOpenedGrow.read(window.sessionStorage, "owner-a")).toEqual([
        expect.objectContaining({ growId: "grow-a", reason: "route" }),
      ]),
    );
    providerState.ownerId = "owner-b";
    view.rerender(<TimelineGrowVisitRecorder growId="grow-b" reason="route" />);
    await waitFor(() =>
      expect(TimelineOpenedGrow.read(window.sessionStorage, "owner-b")).toEqual([
        expect.objectContaining({ growId: "grow-b", reason: "route" }),
      ]),
    );
    expect(TimelineOpenedGrow.read(window.sessionStorage, "owner-a")[0]?.growId).toBe("grow-a");
  });
});

const timelineHarness = vi.hoisted(() => ({
  setActiveGrowId: vi.fn(),
  activeGrowId: "grow-b" as string | null,
  grows: [
    {
      id: "grow-a",
      name: "Grow A",
      created_at: "2024-01-01T00:00:00.000Z",
      stage: "vegetative",
    },
    {
      id: "grow-b",
      name: "Grow B",
      created_at: "2025-06-01T00:00:00.000Z",
      stage: "flowering",
    },
  ],
}));

vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    activeGrowId: timelineHarness.activeGrowId,
    activeGrow: timelineHarness.grows.find((grow) => grow.id === timelineHarness.activeGrowId) ?? null,
    grows: timelineHarness.grows,
    archivedGrows: [],
    loading: false,
    error: null,
    refresh: vi.fn(),
    setActiveGrowId: timelineHarness.setActiveGrowId,
  }),
  GrowsProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@/hooks/useScopedGrow", () => ({
  useScopedGrow: () => ({
    urlGrowId: null,
    scopedGrow: null,
    scopedGrowName: null,
    isValidScopedGrow: false,
    backHref: "/grows",
  }),
}));

vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => ({ entitlement: null }),
}));

vi.mock("@/lib/featureEntitlements", () => ({
  canUseFeature: () => false,
}));

vi.mock("@/hooks/useActionResponseMemory", () => ({
  useActionResponseMemory: () => ({
    state: { status: "ok", memories: [] },
    reload: vi.fn(),
  }),
}));

vi.mock("@/lib/useTimelineHighlightAutoScroll", () => ({
  useTimelineHighlightAutoScroll: () => undefined,
}));
vi.mock("@/hooks/useTimelineHashAnchorHandoff", () => ({
  useTimelineHashAnchorHandoff: () => undefined,
}));

vi.mock("@/components/OneTentLoopNextStepCard", () => ({ default: () => null }));
vi.mock("@/components/GrowBreadcrumbs", () => ({ default: () => null }));
vi.mock("@/components/EntryEditDialog", () => ({ default: () => null }));
vi.mock("@/components/QuickLogEntryIntegrityControls", () => ({ default: () => null }));
vi.mock("@/components/ScopedGrowBanner", () => ({ default: () => null }));
vi.mock("@/components/DiaryEntryBadges", () => ({ default: () => null }));
vi.mock("@/components/EnvironmentCheckSnapshotLinkButton", () => ({ default: () => null }));
vi.mock("@/components/AiDoctorCheckInTimelineBadge", () => ({ default: () => null }));
vi.mock("@/components/AiDoctorReadinessTimelineBadge", () => ({ default: () => null }));
vi.mock("@/components/WateringHistoryPanel", () => ({ default: () => null }));
vi.mock("@/components/FeedingHistoryPanel", () => ({ default: () => null }));
vi.mock("@/components/PhotoHistoryPanel", () => ({ default: () => null }));
vi.mock("@/components/QuickLogHistoryPanels", () => ({
  RecentQuickLogActivityPanel: () => null,
  PestDiseaseHistoryPanel: () => null,
  TrainingHistoryPanel: () => null,
  MeasurementHistoryPanel: () => null,
}));
vi.mock("@/components/DiaryCalendarSection", () => ({ default: () => null }));
vi.mock("@/components/TimelineCsvContextPanel", () => ({ default: () => null }));
vi.mock("@/components/PhenoHuntTimelineSection", () => ({ default: () => null }));
vi.mock("@/components/TimelinePhotoLightbox", () => ({ default: () => null }));
vi.mock("@/components/TimelineEvidenceDetailDrawer", () => ({ default: () => null }));
vi.mock("@/components/SensorSourceLegendTooltip", () => ({ default: () => null }));
vi.mock("@/components/DiaryEntryRemoveButton", () => ({ default: () => null }));
vi.mock("@/components/CopyTraceLinkButton", () => ({ default: () => null }));
vi.mock("@/components/ActionResponseMemoryCard", () => ({ default: () => null }));

import Timeline from "@/pages/Timeline";

describe("Timeline write-back", () => {
  beforeEach(() => {
    providerState.ownerId = "owner-a";
    timelineHarness.setActiveGrowId.mockReset();
    timelineHarness.activeGrowId = "grow-b";
    window.sessionStorage.clear();
  });

  it("writes the viewed grow back when it is newer than the stored active grow", async () => {
    TimelineOpenedGrow.record({
      storage: window.sessionStorage,
      ownerId: "owner-a",
      growId: "grow-a",
      reason: "route",
      atMs: 50,
    });
    render(
      <MemoryRouter initialEntries={["/timeline"]}>
        <Timeline />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(timelineHarness.setActiveGrowId).toHaveBeenCalledWith("grow-a"),
    );
    expect(timelineHarness.setActiveGrowId).not.toHaveBeenCalledWith("grow-b");
  });

  it("does not write the older viewed grow over an explicit active choice", async () => {
    TimelineOpenedGrow.record({
      storage: window.sessionStorage,
      ownerId: "owner-a",
      growId: "grow-a",
      reason: "route",
      atMs: 10,
    });
    TimelineOpenedGrow.record({
      storage: window.sessionStorage,
      ownerId: "owner-a",
      growId: "grow-b",
      reason: "choice",
      atMs: 20,
    });
    render(
      <MemoryRouter initialEntries={["/timeline"]}>
        <Timeline />
      </MemoryRouter>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(timelineHarness.setActiveGrowId).not.toHaveBeenCalled();
  });
});
