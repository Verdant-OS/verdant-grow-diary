/**
 * Timeline (mounted): a Quick Log note saved with the tent's sensor reading.
 *
 * Both Quick Log save paths persist the buildSensorSnapshotSavePayload
 * envelope under details.sensor, with metrics nested under `metrics`. This
 * renders the real Timeline page and checks what the grower sees: the saved
 * numbers as chips, labelled "Reading at save", never Live and never
 * "Source: invalid". A flat persisted live claim keeps the fenced badge.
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
vi.mock("@/components/SensorSourceLegendTooltip", () => ({ default: () => null }));
vi.mock("@/components/DiaryEntryRemoveButton", () => ({ default: () => null }));
vi.mock("@/components/CopyTraceLinkButton", () => ({ default: () => null }));
vi.mock("@/components/ActionResponseMemoryCard", () => ({ default: () => null }));

import Timeline from "@/pages/Timeline";

/** The envelope shape both Quick Log save paths write under details.sensor. */
const SAVED_ENVELOPE = {
  sensor_snapshot_id: null,
  tent_id: "tent-a",
  captured_at: "2026-07-25T12:58:00.000Z",
  age_minutes: 2,
  source: "live",
  confidence: 1,
  freshness: "fresh",
  status: "fresh_live",
  badge_label: "Live",
  metrics: {
    temp_f: 75.2,
    humidity_pct: 61,
    vpd_kpa: 1.18,
    soil_moisture_pct: null,
    co2_ppm: null,
  },
  warnings: [],
};

const SAVED_READING_ENTRY = {
  id: "entry-reading-at-save",
  note: "Leaves praying after lights on.",
  photo_url: null,
  stage: "flower",
  entry_at: "2026-07-25T13:00:00.000Z",
  plant_id: null,
  tent_id: "tent-a",
  details: { event_type: "observation", source: "manual", sensor: SAVED_ENVELOPE },
};

const FLAT_LIVE_CLAIM_ENTRY = {
  id: "entry-flat-live-claim",
  note: "Flat legacy live claim.",
  photo_url: null,
  stage: "flower",
  entry_at: "2026-07-25T12:00:00.000Z",
  plant_id: null,
  tent_id: "tent-a",
  details: {
    event_type: "observation",
    source: "manual",
    sensor: { source: "live", captured_at: "2026-07-25T11:58:00.000Z", temp_f: 74, rh: 58 },
  },
};

function renderTimeline() {
  return render(
    <MemoryRouter initialEntries={["/timeline"]}>
      <Timeline />
    </MemoryRouter>,
  );
}

async function snapshotFor(note: string) {
  renderTimeline();
  const entry = (await screen.findByText(note)).closest('[data-testid="timeline-entry"]');
  expect(entry).not.toBeNull();
  return within(entry as HTMLElement).getByTestId("timeline-manual-snapshot");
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
      return { data: [SAVED_READING_ENTRY, FLAT_LIVE_CLAIM_ENTRY], error: null, count: 2 };
    }
    return { data: [], error: null, count: 0 };
  });
});

describe("Timeline (mounted) — reading saved with a Quick Log note", () => {
  it("shows the saved humidity and VPD and labels it Reading at save", async () => {
    const snapshot = await snapshotFor("Leaves praying after lights on.");
    expect(snapshot).toHaveTextContent("61% RH");
    expect(snapshot).toHaveTextContent("VPD 1.18");
    expect(snapshot).toHaveTextContent("Sensor reading");
    expect(within(snapshot).getByTestId("timeline-reading-at-save-badge")).toHaveTextContent(
      "Reading at save",
    );
    expect(within(snapshot).getByTestId("timeline-reading-at-save-caption")).toHaveTextContent(
      "Taken 2 min before this note",
    );
  });

  it("never calls the saved reading Live or invalid", async () => {
    const snapshot = await snapshotFor("Leaves praying after lights on.");
    expect(snapshot.textContent ?? "").not.toMatch(/\bLive\b/);
    expect(snapshot).not.toHaveTextContent("Source: invalid");
    expect(within(snapshot).queryByTestId("timeline-sensor-source-badge-invalid")).toBeNull();
  });

  it("keeps the fenced badge on a flat persisted live claim", async () => {
    const snapshot = await snapshotFor("Flat legacy live claim.");
    expect(within(snapshot).queryByTestId("timeline-reading-at-save-badge")).toBeNull();
    expect(within(snapshot).getByTestId("timeline-sensor-source-badge-invalid")).toBeTruthy();
  });
});
