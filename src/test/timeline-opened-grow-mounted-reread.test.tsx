/**
 * The visit snapshot is read on each render. A memo that closes over the
 * first read keeps an older route mark after the grower chooses another
 * grow, and the bare-URL write-back then stores that older grow.
 */
import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import { TimelineOpenedGrow } from "@/lib/timelineOpenedGrow";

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

const timelineHarness = vi.hoisted(() => ({
  setActiveGrowId: vi.fn(),
  activeGrowId: "grow-a" as string | null,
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
    activeGrow:
      timelineHarness.grows.find((grow) => grow.id === timelineHarness.activeGrowId) ?? null,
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

describe("Timeline visit snapshot re-read", () => {
  beforeEach(() => {
    providerState.ownerId = "owner-a";
    timelineHarness.setActiveGrowId.mockReset();
    timelineHarness.activeGrowId = "grow-a";
    window.sessionStorage.clear();
  });

  it("does not write grow A after a newer choice B is recorded on the same mount", async () => {
    TimelineOpenedGrow.record({
      storage: window.sessionStorage,
      ownerId: "owner-a",
      growId: "grow-a",
      reason: "route",
      atMs: 10,
    });
    const view = render(
      <MemoryRouter initialEntries={["/timeline"]}>
        <Timeline />
      </MemoryRouter>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    timelineHarness.setActiveGrowId.mockClear();
    TimelineOpenedGrow.record({
      storage: window.sessionStorage,
      ownerId: "owner-a",
      growId: "grow-b",
      reason: "choice",
      atMs: 20,
    });
    timelineHarness.activeGrowId = "grow-b";
    view.rerender(
      <MemoryRouter initialEntries={["/timeline"]}>
        <Timeline />
      </MemoryRouter>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(timelineHarness.setActiveGrowId).not.toHaveBeenCalledWith("grow-a");
  });
});
