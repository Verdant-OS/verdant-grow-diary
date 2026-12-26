/**
 * Timeline (mounted) regression: a Quick Log V2 note saved with
 * details.sensor_context = { status: "no_recent_sensor_data", window_minutes: 60 }
 * must show the gray "No recent sensor data" badge after Timeline reloads.
 *
 * The earlier mounted fixture omitted linked_grow_event_id and returned no
 * grow_events. Production V2 notes always carry the RPC's linked id, and
 * Timeline then loads the observation spine plus any environment siblings.
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveTimelineNoSensorBadge } from "@/lib/timelineCardSensorPresenceRules";
import { TimelineDiaryDetailsReadback } from "@/lib/timelineDiaryDetailsReadback";
import { TimelineQuickLogEnvironmentSnapshotReadback } from "@/lib/timelineQuickLogEnvironmentSnapshotReadback";
import {
  projectTimelineDiaryPage,
  type TimelineQuickLogPlaceholderRow,
} from "@/lib/timelineQuickLogPlaceholderDedupeRules";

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
    const queryState = { orFilter: null as string | null };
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
      or(filter: string) {
        queryState.orFilter = filter;
        return query;
      },
      in() {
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
        return Promise.resolve(harness.executeQuery(table, { orFilter: queryState.orFilter })).then(
          onfulfilled,
          onrejected,
        );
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

const NOTE_AT = "2026-12-24T18:00:00.000Z";
const STALE_READING_AT = "2026-12-08T18:00:00.000Z";
const LINKED_GROW_EVENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const STALE_ENV_EVENT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const MARKER = { status: "no_recent_sensor_data", window_minutes: 60 } as const;

const V2_MARKER_DETAILS = {
  event_type: "observation",
  source: "manual",
  quick_log_activity: "note",
  linked_grow_event_id: LINKED_GROW_EVENT_ID,
  sensor_context: MARKER,
};

const V2_MARKER_ENTRY = {
  id: "entry-v2-no-recent",
  note: "Blue Dream QA note after a stale tent reading.",
  photo_url: null,
  stage: "veg",
  entry_at: NOTE_AT,
  plant_id: "plant-blue-dream",
  tent_id: "tent-a",
  details: V2_MARKER_DETAILS,
};

const OBSERVATION_SPINE = {
  id: LINKED_GROW_EVENT_ID,
  grow_id: GROW_A.id,
  plant_id: "plant-blue-dream",
  tent_id: "tent-a",
  event_type: "observation",
  source: "manual",
  occurred_at: NOTE_AT,
  created_at: NOTE_AT,
  note: "Blue Dream QA note after a stale tent reading.",
  is_deleted: false,
};

const STALE_ENVIRONMENT_EVENT = {
  id: STALE_ENV_EVENT_ID,
  grow_id: GROW_A.id,
  plant_id: "plant-blue-dream",
  tent_id: "tent-a",
  event_type: "environment",
  source: "manual",
  occurred_at: STALE_READING_AT,
  created_at: STALE_READING_AT,
  note: null,
  is_deleted: false,
  environment_events: { temperature_c: 24, humidity_pct: 55, vpd_kpa: 1.1 },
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

function mockTimelineReads(options: {
  diary: unknown[];
  growEvents?: unknown[];
  sensorEvents?: unknown[];
}) {
  harness.executeQuery.mockImplementation((table: string) => {
    if (table === "diary_entries") {
      return { data: options.diary, error: null, count: options.diary.length };
    }
    if (table === "grow_events") {
      const rows = [...(options.growEvents ?? []), ...(options.sensorEvents ?? [])];
      return { data: rows, error: null, count: rows.length };
    }
    return { data: [], error: null, count: 0 };
  });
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
});

describe("resolveTimelineNoSensorBadge — V2 marker object", () => {
  it("returns the gray badge for the saved 60-minute marker", () => {
    const badge = resolveTimelineNoSensorBadge({
      details: V2_MARKER_DETAILS,
      hasResolvedSensor: false,
    });
    expect(badge?.label).toBe("No recent sensor data");
    expect(badge?.detail).toBe(
      "No sensor reading from within 60 minutes of this log's time was saved with it.",
    );
  });
});

describe("TimelineDiaryDetailsReadback — marker readback", () => {
  it("reads the saved marker from JSON-string details", () => {
    const details = TimelineDiaryDetailsReadback.forCard(JSON.stringify(V2_MARKER_DETAILS));
    expect(
      resolveTimelineNoSensorBadge({
        details,
        hasResolvedSensor: false,
      })?.label,
    ).toBe("No recent sensor data");
  });

  it("reads a JSON-string sensor_context object and leaves a status string unread", () => {
    const parsed = TimelineDiaryDetailsReadback.forCard({
      ...V2_MARKER_DETAILS,
      sensor_context: JSON.stringify(MARKER),
    });
    expect(
      resolveTimelineNoSensorBadge({
        details: parsed,
        hasResolvedSensor: false,
      })?.label,
    ).toBe("No recent sensor data");
    expect(
      resolveTimelineNoSensorBadge({
        details: TimelineDiaryDetailsReadback.forCard({
          sensor_context: "no_recent_sensor_data",
        }),
        hasResolvedSensor: false,
      }),
    ).toBeNull();
  });
});

describe("Timeline (mounted) — V2 note saved with a stale tent reading", () => {
  it("shows the gray badge after reload when the diary companion carries the marker", async () => {
    mockTimelineReads({
      diary: [V2_MARKER_ENTRY],
      growEvents: [OBSERVATION_SPINE],
      sensorEvents: [STALE_ENVIRONMENT_EVENT],
    });
    renderTimeline();
    const entry = await entryFor("Blue Dream QA note after a stale tent reading.");
    const badge = within(entry).getByTestId("timeline-no-sensor-data");
    expect(badge).toHaveTextContent("No recent sensor data");
    expect(badge).toHaveTextContent(
      "No sensor reading from within 60 minutes of this log's time was saved with it.",
    );
    expect(within(entry).queryByTestId("timeline-manual-snapshot")).toBeNull();
  });

  it("shows the gray badge when diary details arrive as a JSON string", async () => {
    mockTimelineReads({
      diary: [{ ...V2_MARKER_ENTRY, details: JSON.stringify(V2_MARKER_DETAILS) }],
      growEvents: [OBSERVATION_SPINE],
      sensorEvents: [STALE_ENVIRONMENT_EVENT],
    });
    renderTimeline();
    const entry = await entryFor("Blue Dream QA note after a stale tent reading.");
    const badge = within(entry).getByTestId("timeline-no-sensor-data");
    expect(badge).toHaveTextContent("No recent sensor data");
  });

  it("shows the gray badge when sensor_context itself is a JSON string", async () => {
    mockTimelineReads({
      diary: [
        {
          ...V2_MARKER_ENTRY,
          details: { ...V2_MARKER_DETAILS, sensor_context: JSON.stringify(MARKER) },
        },
      ],
      growEvents: [OBSERVATION_SPINE],
      sensorEvents: [STALE_ENVIRONMENT_EVENT],
    });
    renderTimeline();
    const entry = await entryFor("Blue Dream QA note after a stale tent reading.");
    const badge = within(entry).getByTestId("timeline-no-sensor-data");
    expect(badge).toHaveTextContent("No recent sensor data");
  });

  it("shows nothing for an older note with no marker", async () => {
    mockTimelineReads({
      diary: [
        {
          id: "entry-older-unmarked",
          note: "Older note without a marker.",
          photo_url: null,
          stage: "veg",
          entry_at: "2026-12-01T18:00:00.000Z",
          plant_id: "plant-blue-dream",
          tent_id: "tent-a",
          details: { event_type: "observation", source: "manual" },
        },
      ],
    });
    renderTimeline();
    const entry = await entryFor("Older note without a marker.");
    expect(within(entry).queryByTestId("timeline-no-sensor-data")).toBeNull();
    expect(within(entry).queryByTestId("timeline-manual-snapshot")).toBeNull();
  });

  it("keeps a saved live reading as Reading at save and hides the no-sensor badge", async () => {
    mockTimelineReads({
      diary: [
        {
          id: "entry-reading-at-save",
          note: "Saved the tent reading with this note.",
          photo_url: null,
          stage: "veg",
          entry_at: NOTE_AT,
          plant_id: "plant-blue-dream",
          tent_id: "tent-a",
          details: {
            event_type: "observation",
            source: "manual",
            quick_log_activity: "note",
            linked_grow_event_id: LINKED_GROW_EVENT_ID,
            sensor: {
              source: "live",
              captured_at: "2026-12-24T17:40:00.000Z",
              metrics: { temp_f: 76, humidity_pct: 55, vpd_kpa: 1.1 },
            },
          },
        },
      ],
      growEvents: [OBSERVATION_SPINE],
      sensorEvents: [STALE_ENVIRONMENT_EVENT],
    });
    renderTimeline();
    const entry = await entryFor("Saved the tent reading with this note.");
    expect(within(entry).queryByTestId("timeline-no-sensor-data")).toBeNull();
    expect(within(entry).getByTestId("timeline-reading-at-save-badge")).toHaveTextContent(
      "Reading at save",
    );
    expect(within(entry).getByTestId("timeline-manual-snapshot")).toHaveTextContent(
      "Sensor reading",
    );
  });

  it("shows Manual snapshot and hides the no-sensor badge when JSON-string details share a same-save sibling", async () => {
    mockTimelineReads({
      diary: [{ ...V2_MARKER_ENTRY, details: JSON.stringify(V2_MARKER_DETAILS) }],
      growEvents: [OBSERVATION_SPINE],
      sensorEvents: [
        {
          id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          grow_id: GROW_A.id,
          plant_id: "plant-blue-dream",
          tent_id: "tent-a",
          event_type: "environment",
          source: "manual",
          occurred_at: NOTE_AT,
          created_at: NOTE_AT,
          note: null,
          is_deleted: false,
          environment_events: { temperature_c: 24, humidity_pct: 55, vpd_kpa: 1.1 },
        },
      ],
    });
    renderTimeline();
    const entry = await entryFor("Blue Dream QA note after a stale tent reading.");
    const snapshot = within(entry).getByTestId("timeline-manual-snapshot");
    expect(snapshot).toHaveTextContent("Manual snapshot");
    expect(snapshot).toHaveTextContent("55% RH");
    expect(within(entry).queryByTestId("timeline-no-sensor-data")).toBeNull();
  });

  it("does not treat a 16-day-old environment row as a reading saved with the note", () => {
    const attached = TimelineQuickLogEnvironmentSnapshotReadback.attach(
      [V2_MARKER_ENTRY],
      [OBSERVATION_SPINE, STALE_ENVIRONMENT_EVENT],
    );
    expect(attached[0]?.details).toEqual(V2_MARKER_DETAILS);
    expect(
      resolveTimelineNoSensorBadge({
        details: attached[0]?.details ?? null,
        hasResolvedSensor: false,
      })?.label,
    ).toBe("No recent sensor data");
  });
});

type MirrorDiaryRow = {
  id: string;
  note: string;
  photo_url: string | null;
  stage: string;
  entry_at: string;
  plant_id: string;
  tent_id: string;
  details: Record<string, unknown> | string;
};

function photoMirrorPair(
  key: string,
  photoAt: string,
  mirrorAt: string,
  detailsAsJsonString: boolean,
): [MirrorDiaryRow, MirrorDiaryRow] {
  const photoDetails = {
    event_type: "quicklog_photo_attachment",
    source: "manual",
    linked_grow_event_id: `event-${key}`,
  };
  const mirrorDetails = {
    event_type: "observation",
    source: "manual",
    linked_grow_event_id: `event-${key}`,
  };
  return [
    {
      id: `photo-${key}`,
      note: `Photo ${key} from Quick Log.`,
      photo_url: `https://example.test/${key}.jpg`,
      stage: "veg",
      entry_at: photoAt,
      plant_id: "plant-blue-dream",
      tent_id: "tent-a",
      details: detailsAsJsonString ? JSON.stringify(photoDetails) : photoDetails,
    },
    {
      id: `mirror-${key}`,
      note: "(quick log)",
      photo_url: null,
      stage: "veg",
      entry_at: mirrorAt,
      plant_id: "plant-blue-dream",
      tent_id: "tent-a",
      details: detailsAsJsonString ? JSON.stringify(mirrorDetails) : mirrorDetails,
    },
  ];
}

function normalizedPlaceholderRows(rows: MirrorDiaryRow[]): TimelineQuickLogPlaceholderRow[] {
  return rows.map((row) => {
    const normalized = TimelineDiaryDetailsReadback.withCardDetails(row);
    return {
      ...normalized,
      details: TimelineDiaryDetailsReadback.forCard(normalized.details),
    };
  });
}

function serveMirrorPages(
  total: number,
  firstPage: MirrorDiaryRow[],
  olderPages: Record<string, MirrorDiaryRow[]>,
) {
  harness.executeQuery.mockImplementation((table: string, query?: { orFilter: string | null }) => {
    if (table !== "diary_entries") return { data: [], error: null, count: 0 };
    const match = query?.orFilter ? /^entry_at\.lt\."([^"]+)"/.exec(query.orFilter) : null;
    if (!match) return { data: firstPage, error: null, count: total };
    return { data: olderPages[match[1]] ?? [], error: null };
  });
}

describe("Timeline (mounted) — JSON-string Quick Log mirror counts", () => {
  it("counts a JSON-string photo and mirror the same as object details on initial load", async () => {
    const objectPair = photoMirrorPair(
      "a",
      "2026-10-14T14:47:05.000Z",
      "2026-10-14T14:47:00.000Z",
      false,
    );
    const jsonPair = photoMirrorPair(
      "a",
      "2026-10-14T14:47:05.000Z",
      "2026-10-14T14:47:00.000Z",
      true,
    );
    const objectPage = projectTimelineDiaryPage(normalizedPlaceholderRows(objectPair));
    const jsonPage = projectTimelineDiaryPage(normalizedPlaceholderRows(jsonPair));
    expect(jsonPage.hiddenCount).toBe(objectPage.hiddenCount);
    expect(jsonPage.hiddenCount).toBe(1);

    serveMirrorPages(2, jsonPair, {});
    renderTimeline();
    expect(await screen.findByText("Photo a from Quick Log.")).toBeInTheDocument();
    expect(screen.queryByText("(quick log)")).not.toBeInTheDocument();
    expect(screen.getByTestId("timeline-results-count")).toHaveTextContent(
      "Detailed diary: showing 1 of 1 entry",
    );
    expect(screen.queryByTestId("timeline-load-older")).not.toBeInTheDocument();
  });

  it("counts a JSON-string photo and mirror the same as object details after loadOlder", async () => {
    const firstJson = photoMirrorPair(
      "a",
      "2026-10-14T14:47:05.000Z",
      "2026-10-14T14:47:00.000Z",
      true,
    );
    const olderJson = photoMirrorPair(
      "b",
      "2026-10-13T10:00:05.000Z",
      "2026-10-13T10:00:00.000Z",
      true,
    );
    const olderObject = photoMirrorPair(
      "b",
      "2026-10-13T10:00:05.000Z",
      "2026-10-13T10:00:00.000Z",
      false,
    );
    expect(projectTimelineDiaryPage(normalizedPlaceholderRows(olderJson)).hiddenCount).toBe(
      projectTimelineDiaryPage(normalizedPlaceholderRows(olderObject)).hiddenCount,
    );

    serveMirrorPages(4, firstJson, { [firstJson[1].entry_at]: olderJson });
    renderTimeline();
    const older = await screen.findByTestId("timeline-load-older");
    fireEvent.click(older);
    expect(await screen.findByText("Photo b from Quick Log.")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByTestId("timeline-load-older")).not.toBeInTheDocument(),
    );
    expect(screen.queryByText("(quick log)")).not.toBeInTheDocument();
    expect(screen.getByTestId("timeline-results-count")).toHaveTextContent(
      "Detailed diary: showing 2 of 2 entries",
    );
  });
});
