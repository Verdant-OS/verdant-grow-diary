/**
 * Timeline (mounted): unfiltered /timeline with 100 of 144 diary rows loaded.
 *
 * Production repro, 2026-12-26: a plant watering and a tent-only note more
 * than 48 hours apart sat next to each other with no "N days unlogged" line.
 * The header on that page was "Detailed diary: showing 100 of 144 entries
 * (100 loaded)", so no sensor receipt was listed and no Quick Log row was
 * loaded. Every row here is synthetic. Times are UTC, matching this runner.
 */
import { createElement } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";

const harness = vi.hoisted(() => ({
  executeQuery: vi.fn(),
  refreshGrows: vi.fn(),
  setActiveGrowId: vi.fn(),
  reloadActionResponseMemory: vi.fn(),
  createSignedUrls: vi.fn(),
  growsState: {
    activeGrow: null as Record<string, unknown> | null,
    activeGrowId: null as string | null,
    grows: [] as Array<Record<string, unknown>>,
    loading: false,
    error: null as string | null,
  },
  scopedGrowState: {
    urlGrowId: null as string | null,
    scopedGrow: null as Record<string, unknown> | null,
    scopedGrowName: null as string | null,
    isValidScopedGrow: false,
    backHref: undefined as string | undefined,
  },
}));

interface QuerySpec {
  table: string;
  counted: boolean;
  older: boolean;
}

interface QueryResult {
  data: unknown[] | null;
  error: unknown | null;
  count?: number | null;
}

vi.mock("@/integrations/supabase/client", () => {
  function queryFor(table: string) {
    const spec: QuerySpec = { table, counted: false, older: false };
    const query = {
      select(_columns: string, options?: { count?: string }) {
        spec.counted = options?.count === "exact";
        return query;
      },
      eq: () => query,
      is: () => query,
      not: () => query,
      gte: () => query,
      lte: () => query,
      lt: () => query,
      in: () => query,
      order: () => query,
      limit: () => query,
      or() {
        spec.older = true;
        return query;
      },
      then<TResult1 = QueryResult, TResult2 = never>(
        onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
      ): Promise<TResult1 | TResult2> {
        return Promise.resolve(harness.executeQuery({ ...spec })).then(onfulfilled, onrejected);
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

vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    ...harness.growsState,
    refresh: harness.refreshGrows,
    setActiveGrowId: harness.setActiveGrowId,
  }),
}));

vi.mock("@/hooks/useScopedGrow", () => ({
  useScopedGrow: () => harness.scopedGrowState,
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

vi.mock("@/components/OneTentLoopNextStepCard", () => ({
  default: ({ testId }: { testId: string }) =>
    createElement("div", { "data-testid": testId }, "Continue to Sensors"),
}));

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

const GROW_A = {
  id: "grow-a",
  name: "Current Run A",
  stage: "vegetative",
  started_at: "2026-07-01T00:00:00.000Z",
};
const TENT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PLANT_ID = "plant-qa";

const WATERING_AT = "2026-12-24T07:42:00.000Z";
const NOTE_AT = "2026-12-15T10:03:00.000Z";
const HEADER = "Detailed diary: showing 100 of 144 entries (100 loaded)";

function diaryRow(input: {
  id: string;
  entry_at: string;
  plant_id: string | null;
  note: string;
  event_type: string;
  details?: Record<string, unknown>;
}) {
  return {
    id: input.id,
    note: input.note,
    photo_url: null,
    plant_id: input.plant_id,
    tent_id: TENT_ID,
    entry_at: input.entry_at,
    stage: "vegetative",
    details: { event_type: input.event_type, source: "manual", ...(input.details ?? {}) },
  };
}

/** Newest first. The two production rows, then 98 older diary rows an hour apart. */
function loadedDiaryPage() {
  const watering = diaryRow({
    id: "qa-watering",
    entry_at: WATERING_AT,
    plant_id: PLANT_ID,
    note: "Watering · 0.5 L",
    event_type: "watering",
    details: { watering_amount_ml: 500 },
  });
  const note = diaryRow({
    id: "qa-note",
    entry_at: NOTE_AT,
    plant_id: null,
    note: "Tent note",
    event_type: "observation",
  });
  const older = Array.from({ length: 98 }, (_, index) => {
    const at = new Date(Date.parse(NOTE_AT) - (index + 1) * 60 * 60 * 1000).toISOString();
    return diaryRow({
      id: `qa-older-${index}`,
      entry_at: at,
      plant_id: PLANT_ID,
      note: `Older note ${index}`,
      event_type: "observation",
    });
  });
  return [watering, note, ...older];
}

function activityRow(id: string, occurred_at: string) {
  return {
    id,
    grow_id: GROW_A.id,
    plant_id: PLANT_ID,
    tent_id: TENT_ID,
    event_type: "watering",
    occurred_at,
    source: "manual",
    notes: null,
    payload: {},
    is_deleted: false,
  };
}

interface Server {
  diary: ReturnType<typeof diaryRow>[];
  diaryTotal: number;
  activity?: ReturnType<typeof activityRow>[];
  activityTotal?: number;
  /** `null` is a successful activity read whose exact count did not come back. */
  activityCount?: number | null;
}

function serve(server: Server) {
  harness.executeQuery.mockImplementation((spec: QuerySpec): QueryResult => {
    if (spec.table === "diary_entries") {
      if (spec.older) return { data: [], error: null };
      return { data: server.diary, error: null, count: server.diaryTotal };
    }
    if (spec.table === "grow_events" && spec.counted) {
      const rows = server.activity ?? [];
      const count =
        server.activityCount === undefined
          ? (server.activityTotal ?? rows.length)
          : server.activityCount;
      return { data: rows, error: null, count };
    }
    if (spec.table === "tents") return { data: [{ id: TENT_ID }], error: null };
    if (spec.table === "sensor_readings_effective") return { data: [], error: null };
    return { data: [], error: null };
  });
}

function renderTimeline() {
  render(createElement(MemoryRouter, { initialEntries: ["/timeline"] }, createElement(Timeline)));
}

function listed(): string[] {
  return [
    ...document.querySelectorAll(
      '[data-testid="timeline-entry"], [data-testid="timeline-unlogged-gap"]',
    ),
  ].map((node) =>
    node.getAttribute("data-testid") === "timeline-entry"
      ? node.id.replace("timeline-entry-", "")
      : (node.textContent ?? ""),
  );
}

async function sensorReadSettled() {
  await waitFor(() =>
    expect(
      harness.executeQuery.mock.calls.some(
        ([spec]) => (spec as QuerySpec).table === "sensor_readings_effective",
      ),
    ).toBe(true),
  );
}

describe("Timeline unlogged gap on the unfiltered 100-of-144 page", () => {
  beforeEach(() => {
    harness.executeQuery.mockReset();
    harness.createSignedUrls.mockReset();
    harness.createSignedUrls.mockResolvedValue({ data: [], error: null });
    Object.assign(harness.growsState, {
      activeGrow: GROW_A,
      activeGrowId: GROW_A.id,
      grows: [GROW_A],
      loading: false,
      error: null,
    });
    Object.assign(harness.scopedGrowState, {
      urlGrowId: null,
      scopedGrow: null,
      scopedGrowName: null,
      isValidScopedGrow: false,
      backHref: undefined,
    });
  });

  it("shows the skipped days when the activity read returned no rows and no count", async () => {
    serve({ diary: loadedDiaryPage(), diaryTotal: 144, activityCount: null });
    renderTimeline();

    expect(await screen.findByText(HEADER)).toBeInTheDocument();
    expect(screen.getByTestId("timeline-search-input")).toHaveValue("");
    expect(screen.queryByTestId("timeline-activity-truncation-notice")).not.toBeInTheDocument();
    expect(screen.queryByTestId("timeline-partial-read-warning")).not.toBeInTheDocument();

    await sensorReadSettled();
    await waitFor(() => {
      expect(listed().slice(0, 3)).toEqual(["qa-watering", "8 days unlogged", "qa-note"]);
    });
  });

  it("shows the skipped days when the activity count says the empty read is complete", async () => {
    serve({ diary: loadedDiaryPage(), diaryTotal: 144, activityTotal: 0 });
    renderTimeline();

    expect(await screen.findByText(HEADER)).toBeInTheDocument();
    await sensorReadSettled();
    await waitFor(() => {
      expect(listed().slice(0, 3)).toEqual(["qa-watering", "8 days unlogged", "qa-note"]);
    });
  });

  it("says nothing when a full activity page has no count and stops short of the older entry", async () => {
    const activity = Array.from({ length: 100 }, (_, index) =>
      activityRow(
        `qa-activity-${index}`,
        new Date(Date.parse(WATERING_AT) - index * 60 * 60 * 1000).toISOString(),
      ),
    );
    serve({ diary: loadedDiaryPage(), diaryTotal: 144, activity, activityCount: null });
    renderTimeline();

    expect(
      await screen.findByText(/Detailed diary: showing 100 of 144 entries \(100 loaded\)/),
    ).toBeInTheDocument();
    await sensorReadSettled();
    await waitFor(() => {
      expect(listed().slice(0, 3)).toEqual(["qa-watering", "qa-note", "qa-older-0"]);
    });
  });

  it("says nothing when the activity count says older Quick Log events are still unread", async () => {
    const activity = Array.from({ length: 100 }, (_, index) =>
      activityRow(
        `qa-activity-${index}`,
        new Date(Date.parse(WATERING_AT) - index * 60 * 60 * 1000).toISOString(),
      ),
    );
    serve({
      diary: loadedDiaryPage(),
      diaryTotal: 144,
      activity,
      activityTotal: 140,
    });
    renderTimeline();

    expect(await screen.findByTestId("timeline-activity-truncation-notice")).toBeInTheDocument();
    await sensorReadSettled();
    await waitFor(() => {
      expect(listed().slice(0, 3)).toEqual(["qa-watering", "qa-note", "qa-older-0"]);
    });
  });
});
