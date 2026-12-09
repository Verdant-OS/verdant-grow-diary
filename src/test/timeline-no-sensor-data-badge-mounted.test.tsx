/**
 * Timeline (mounted): "No recent sensor data" on a Quick Log note.
 *
 * #3233's save step writes details.sensor_context =
 * { status: "no_recent_sensor_data", window_minutes } when no reading fell
 * inside its attach window. This renders the real Timeline page and checks
 * what the grower sees for that marker, for a note with a saved reading, and
 * for an older note with no marker.
 */
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({
  executeQuery: vi.fn(),
  refreshGrows: vi.fn(),
  setActiveGrowId: vi.fn(),
  reloadActionResponseMemory: vi.fn(),
  createSignedUrls: vi.fn(),
}));

interface QueryResult {
  data: unknown[] | null;
  error: unknown | null;
  count?: number | null;
}

vi.mock("@/integrations/supabase/client", () => {
  function queryFor(table: string) {
    const query = {
      select() {
        return query;
      },
      eq() {
        return query;
      },
      is() {
        return query;
      },
      not() {
        return query;
      },
      gte() {
        return query;
      },
      lte() {
        return query;
      },
      lt() {
        return query;
      },
      order() {
        return query;
      },
      limit() {
        return query;
      },
      then<TResult1 = QueryResult, TResult2 = never>(
        onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
      ): Promise<TResult1 | TResult2> {
        return Promise.resolve(harness.executeQuery(table)).then(onfulfilled, onrejected);
      },
    };
    return query;
  }

  return {
    supabase: {
      from: (table: string) => queryFor(table),
      storage: {
        from: () => ({
          createSignedUrls: (paths: string[]) => harness.createSignedUrls(paths),
        }),
      },
    },
  };
});

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "owner-1" }, session: null, loading: false }),
}));

const GROW_A = {
  id: "grow-a",
  name: "Current Run A",
  stage: "vegetative",
  started_at: "2026-07-01T00:00:00.000Z",
};

vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    activeGrow: GROW_A,
    activeGrowId: GROW_A.id,
    grows: [GROW_A],
    loading: false,
    error: null,
    refresh: harness.refreshGrows,
    setActiveGrowId: harness.setActiveGrowId,
  }),
}));

vi.mock("@/hooks/useScopedGrow", () => ({
  useScopedGrow: () => ({
    urlGrowId: null,
    scopedGrow: null,
    scopedGrowName: null,
    isValidScopedGrow: false,
    backHref: undefined,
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
    reload: harness.reloadActionResponseMemory,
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
vi.mock("@/components/EnvironmentCheckTimelineBadge", () => ({ default: () => null }));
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
vi.mock("@/components/TimelineSensorSourceBadge", () => ({ default: () => null }));
vi.mock("@/components/SensorSourceLegendTooltip", () => ({ default: () => null }));
vi.mock("@/components/DiaryEntryRemoveButton", () => ({ default: () => null }));
vi.mock("@/components/CopyTraceLinkButton", () => ({ default: () => null }));
vi.mock("@/components/ActionResponseMemoryCard", () => ({ default: () => null }));

import Timeline from "@/pages/Timeline";

const MARKER_ENTRY = {
  id: "entry-no-recent",
  note: "Topped the tallest cola.",
  photo_url: null,
  stage: "veg",
  entry_at: "2026-07-25T13:00:00.000Z",
  plant_id: null,
  tent_id: "tent-a",
  details: {
    event_type: "observation",
    source: "manual",
    sensor_context: { status: "no_recent_sensor_data", window_minutes: 60 },
  },
};

const SNAPSHOT_ENTRY = {
  id: "entry-with-snapshot",
  note: "Checked the room by hand.",
  photo_url: null,
  stage: "veg",
  entry_at: "2026-07-25T12:00:00.000Z",
  plant_id: null,
  tent_id: "tent-a",
  details: {
    event_type: "observation",
    source: "manual",
    sensor_context: { status: "no_recent_sensor_data", window_minutes: 60 },
    sensor: { source: "manual", captured_at: "2026-07-25T11:58:00.000Z", temp_f: 74, rh: 58 },
  },
};

const CSV_ENTRY = {
  id: "entry-csv",
  note: "Imported the overnight export.",
  photo_url: null,
  stage: "veg",
  entry_at: "2026-07-25T10:00:00.000Z",
  plant_id: null,
  tent_id: "tent-a",
  details: {
    event_type: "observation",
    sensor: { source: "csv", captured_at: "2026-07-25T09:58:00.000Z", temp_f: 72, rh: 61 },
  },
};

// A saved live reading. The persisted-snapshot rule fences it to "invalid",
// so it must not read as manual or imported.
const LIVE_ENTRY = {
  id: "entry-live",
  note: "Checked after the fan swap.",
  photo_url: null,
  stage: "veg",
  entry_at: "2026-07-25T09:00:00.000Z",
  plant_id: null,
  tent_id: "tent-a",
  details: {
    event_type: "observation",
    sensor: { source: "live", captured_at: "2026-07-25T08:58:00.000Z", temp_f: 76, rh: 55 },
  },
};

const OLDER_ENTRY = {
  id: "entry-older",
  note: "Older note without a marker.",
  photo_url: null,
  stage: "veg",
  entry_at: "2026-07-25T11:00:00.000Z",
  plant_id: null,
  tent_id: "tent-a",
  details: { event_type: "observation", source: "manual" },
};

function renderTimeline() {
  return render(
    <MemoryRouter initialEntries={["/timeline"]}>
      <Timeline />
    </MemoryRouter>,
  );
}

async function entryFor(note: string) {
  const entry = (await screen.findByText(note)).closest('[data-testid="timeline-entry"]');
  expect(entry).not.toBeNull();
  return entry as HTMLElement;
}

beforeEach(() => {
  harness.executeQuery.mockReset();
  harness.refreshGrows.mockReset();
  harness.setActiveGrowId.mockReset();
  harness.reloadActionResponseMemory.mockReset();
  harness.createSignedUrls.mockReset();
  harness.createSignedUrls.mockImplementation((paths: string[]) =>
    Promise.resolve({
      data: paths.map((path) => ({ path, signedUrl: `https://signed.test/${path}` })),
      error: null,
    }),
  );
  harness.executeQuery.mockImplementation((table: string) => {
    if (table === "diary_entries") {
      return {
        data: [MARKER_ENTRY, SNAPSHOT_ENTRY, OLDER_ENTRY, CSV_ENTRY, LIVE_ENTRY],
        error: null,
        count: 5,
      };
    }
    return { data: [], error: null, count: 0 };
  });
});

describe("Timeline (mounted) — No recent sensor data", () => {
  it("shows the gray badge and the saved window for the marker", async () => {
    renderTimeline();
    const entry = await entryFor("Topped the tallest cola.");
    const badge = within(entry).getByTestId("timeline-no-sensor-data");
    expect(badge).toHaveTextContent("No recent sensor data");
    expect(badge).toHaveTextContent(
      "No sensor reading from within 60 minutes of this log's time was saved with it.",
    );
  });

  it("shows the reading instead of the badge when the note has one", async () => {
    renderTimeline();
    const entry = await entryFor("Checked the room by hand.");
    expect(within(entry).queryByTestId("timeline-no-sensor-data")).toBeNull();
    expect(within(entry).getByTestId("timeline-manual-snapshot")).toHaveTextContent("58% RH");
  });

  it("shows nothing for an older note with no marker", async () => {
    renderTimeline();
    const entry = await entryFor("Older note without a marker.");
    expect(within(entry).queryByTestId("timeline-no-sensor-data")).toBeNull();
    expect(within(entry).queryByTestId("timeline-manual-snapshot")).toBeNull();
  });
});

describe("Timeline (mounted) — snapshot pill label by source", () => {
  function pillText(entry: HTMLElement): string {
    const snapshot = within(entry).getByTestId("timeline-manual-snapshot");
    const pill = snapshot.querySelector("span");
    expect(pill).not.toBeNull();
    return (pill as HTMLElement).textContent?.trim() ?? "";
  }

  it("labels a manual reading 'Manual snapshot'", async () => {
    renderTimeline();
    expect(pillText(await entryFor("Checked the room by hand."))).toBe("Manual snapshot");
  });

  it("labels a CSV reading 'Imported snapshot', not manual", async () => {
    renderTimeline();
    expect(pillText(await entryFor("Imported the overnight export."))).toBe("Imported snapshot");
  });

  it("labels a saved live reading 'Sensor snapshot', not manual or imported", async () => {
    renderTimeline();
    expect(pillText(await entryFor("Checked after the fan swap."))).toBe("Sensor snapshot");
  });

  it("shows no 'No recent sensor data' badge on a note that saved a reading", async () => {
    renderTimeline();
    for (const note of ["Imported the overnight export.", "Checked after the fan swap."]) {
      const entry = await entryFor(note);
      expect(within(entry).queryByTestId("timeline-no-sensor-data")).toBeNull();
    }
  });
});
