/**
 * Timeline (mounted): the "N days unlogged" line between two diary entries.
 *
 * Renders the real Timeline page over a mocked Supabase client. Every row is
 * synthetic. Times sit at noon UTC and whole days apart, so the counts hold in
 * whatever time zone the test runs.
 */
import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  /** The page's own counted read, not a sensor or by-id lookup. */
  counted: boolean;
  /** An older page, asked for with a cursor. */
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
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";

const GROW_A = {
  id: "99999999-9999-4999-8999-999999999999",
  name: "Current Run A",
  stage: "vegetative",
  started_at: "2026-07-01T00:00:00.000Z",
};
const TENT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OTHER_TENT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02";
const PLANT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddd01";
const OTHER_PLANT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddd02";
// The reading rules refuse a row whose owner is not a UUID.
const SENSOR_USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function noonOct(day: number): string {
  return `2026-10-${String(day).padStart(2, "0")}T12:00:00.000Z`;
}

interface Place {
  plant_id?: string | null;
  tent_id?: string | null;
}

function note(day: number, stage = "vegetative", photoUrl: string | null = null) {
  return {
    id: `oct-${day}`,
    note: `Synthetic note Oct ${day}.`,
    photo_url: photoUrl,
    plant_id: PLANT_ID,
    tent_id: TENT_ID,
    entry_at: noonOct(day),
    stage,
    details: { event_type: "observation", source: "manual" },
  };
}

function watering(day: number, place: Place = {}) {
  return {
    id: `water-${day}`,
    grow_id: GROW_A.id,
    plant_id: PLANT_ID as string | null,
    tent_id: TENT_ID as string | null,
    ...place,
    event_type: "watering",
    occurred_at: noonOct(day),
    source: "manual",
    notes: null,
    payload: {},
    is_deleted: false,
  };
}

function typedReading(day: number, tentId = TENT_ID) {
  return {
    id: `cccccccc-cccc-4ccc-8ccc-cccccccccc${String(day).padStart(2, "0")}`,
    user_id: SENSOR_USER_ID,
    tent_id: tentId,
    metric: "temperature_c",
    value: 24,
    source: "manual",
    quality: "ok",
    ts: noonOct(day),
    captured_at: noonOct(day),
    created_at: noonOct(day),
    device_id: null,
    raw_payload: null,
    correction_valid: true,
    corrected_at: null,
  };
}

interface Server {
  diary: ReturnType<typeof note>[];
  diaryTotal?: number;
  olderDiary?: ReturnType<typeof note>[];
  activity?: ReturnType<typeof watering>[];
  activityTotal?: number;
  typedReadings?: ReturnType<typeof typedReading>[];
  typedReadingsFail?: boolean;
}

function serve(server: Server) {
  harness.executeQuery.mockImplementation((spec: QuerySpec): QueryResult => {
    if (spec.table === "diary_entries") {
      if (spec.older) return { data: server.olderDiary ?? [], error: null };
      return {
        data: server.diary,
        error: null,
        count: server.diaryTotal ?? server.diary.length,
      };
    }
    if (spec.table === "grow_events" && spec.counted) {
      const rows = server.activity ?? [];
      return { data: rows, error: null, count: server.activityTotal ?? rows.length };
    }
    if (spec.table === "tents") {
      return {
        data: [
          { id: TENT_ID, name: "Synthetic tent 1", grow_id: GROW_A.id },
          { id: OTHER_TENT_ID, name: "Synthetic tent 2", grow_id: GROW_A.id },
        ],
        error: null,
      };
    }
    if (spec.table === "plants") {
      return {
        data: [
          { id: PLANT_ID, name: "Synthetic plant 1", tent_id: TENT_ID, grow_id: GROW_A.id },
          { id: OTHER_PLANT_ID, name: "Synthetic plant 2", tent_id: TENT_ID, grow_id: GROW_A.id },
        ],
        error: null,
      };
    }
    if (spec.table === "sensor_readings_effective") {
      return server.typedReadingsFail
        ? { data: null, error: { message: "read failed" } }
        : { data: server.typedReadings ?? [], error: null };
    }
    return { data: [], error: null };
  });
}

function renderTimeline() {
  render(createElement(MemoryRouter, { initialEntries: ["/timeline"] }, createElement(Timeline)));
}

/** The list as the grower reads it: entry ids and gap lines, top to bottom. */
function listed(): string[] {
  return [
    ...document.querySelectorAll(
      '[data-testid="timeline-entry"], [data-testid="timeline-unlogged-gap"]',
    ),
  ].map((node) =>
    node.getAttribute("data-testid") === "timeline-entry"
      ? node.id.replace("timeline-entry-", "")
      : (node.querySelector('[data-testid="timeline-unlogged-gap-label"]')?.textContent ?? ""),
  );
}

function choosePlant(plantId: string) {
  fireEvent.change(screen.getByTestId("timeline-plant-filter"), { target: { value: plantId } });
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

describe("Timeline unlogged-gap line", () => {
  it("sits between two entries that are days apart, and nowhere else", async () => {
    serve({ diary: [note(15), note(10), note(9)] });
    renderTimeline();

    const line = await screen.findByText("4 days unlogged");
    expect(listed()).toEqual(["oct-15", "4 days unlogged", "oct-10", "oct-9"]);
    // One list item with one thing to press.
    const item = line.closest("li");
    expect(item?.parentElement?.tagName).toBe("UL");
    expect(item?.querySelectorAll("a, button, input, [tabindex]")).toHaveLength(1);
  });

  it("still shows when the stage changed during the gap", async () => {
    serve({ diary: [note(15, "flowering"), note(10)] });
    renderTimeline();

    expect(await screen.findByText("4 days unlogged")).toBeInTheDocument();
    expect(listed()).toEqual(["oct-15", "4 days unlogged", "oct-10"]);
  });

  it("stays out of a gap the grower watered in", async () => {
    // The Oct 5 gap is the control: it shows once every source has been read.
    serve({ diary: [note(15), note(10), note(5)], activity: [watering(12)] });
    renderTimeline();

    await waitFor(() => expect(listed()).toEqual(["oct-15", "oct-10", "4 days unlogged", "oct-5"]));
  });

  it("counts around a reading the grower typed in", async () => {
    serve({ diary: [note(15), note(10)], typedReadings: [typedReading(12)] });
    renderTimeline();

    expect(await screen.findByText("2 days unlogged")).toBeInTheDocument();
    expect(screen.queryByText("4 days unlogged")).not.toBeInTheDocument();
    expect(listed()).toHaveLength(4);
    expect(listed().slice(0, 2)).toEqual(["oct-15", "2 days unlogged"]);
  });

  it("says nothing when the typed readings could not be read, and the diary still shows", async () => {
    serve({ diary: [note(15), note(10)], typedReadingsFail: true });
    renderTimeline();

    expect(await screen.findByTestId("timeline-partial-read-warning")).toBeInTheDocument();
    await sensorReadSettled();
    expect(listed()).toEqual(["oct-15", "oct-10"]);
  });

  it("says nothing about days whose activity has not been loaded", async () => {
    // The loaded activity reaches Oct 8, so only the newer gap is known.
    serve({
      diary: [note(15), note(10), note(5)],
      activity: [watering(15), watering(8)],
      activityTotal: 40,
    });
    renderTimeline();

    await waitFor(() => expect(listed()).toEqual(["oct-15", "4 days unlogged", "oct-10", "oct-5"]));
  });

  it("fills in once an older page brings the next entry", async () => {
    serve({ diary: [note(15)], diaryTotal: 2, olderDiary: [note(10)] });
    renderTimeline();

    const loadOlder = await screen.findByTestId("timeline-load-older");
    await sensorReadSettled();
    expect(listed()).toEqual(["oct-15"]);

    fireEvent.click(loadOlder);
    expect(await screen.findByText("4 days unlogged")).toBeInTheDocument();
    expect(listed()).toEqual(["oct-15", "4 days unlogged", "oct-10"]);
  });

  it("goes away while a search is on and comes back when it is cleared", async () => {
    serve({ diary: [note(15), note(10)] });
    renderTimeline();
    expect(await screen.findByText("4 days unlogged")).toBeInTheDocument();

    const search = screen.getByTestId("timeline-search-input");
    fireEvent.change(search, { target: { value: "Synthetic note" } });
    await waitFor(() => expect(listed()).toEqual(["oct-15", "oct-10"]));

    fireEvent.change(search, { target: { value: "" } });
    await waitFor(() => expect(listed()).toEqual(["oct-15", "4 days unlogged", "oct-10"]));
  });

  it.each([
    ["the Photos chip", () => fireEvent.click(screen.getByRole("button", { name: /^Photos/ }))],
    [
      "one log type",
      () =>
        fireEvent.change(screen.getByTestId("timeline-event-type-filter"), {
          target: { value: "observation" },
        }),
    ],
  ])("goes away under %s, even though both entries still show", async (_name, choose) => {
    const photo = (day: number) =>
      note(day, "vegetative", `https://images.example.test/oct-${day}.jpg`);
    serve({ diary: [photo(15), photo(10)] });
    renderTimeline();
    expect(await screen.findByText("4 days unlogged")).toBeInTheDocument();

    choose();
    await waitFor(() => expect(listed()).toEqual(["oct-15", "oct-10"]));
  });
});

describe("Timeline unlogged-gap line for one plant", () => {
  // Every case keeps a second, quiet gap (Oct 10 to Oct 5) as the control: it
  // shows once every source has been read, so a missing first line is a choice.
  const diary = [note(15), note(10), note(5)];
  const bothLines = ["oct-15", "4 days unlogged", "oct-10", "4 days unlogged", "oct-5"];
  const olderLineOnly = ["oct-15", "oct-10", "4 days unlogged", "oct-5"];

  it("shows between that plant's own entries", async () => {
    serve({ diary });
    renderTimeline();
    await waitFor(() => expect(listed()).toEqual(bothLines));

    choosePlant(PLANT_ID);
    await waitFor(() => expect(listed()).toEqual(bothLines));
  });

  it("shows when only another plant was logged on the days between", async () => {
    serve({ diary, activity: [watering(12, { plant_id: OTHER_PLANT_ID })] });
    renderTimeline();
    await waitFor(() => expect(listed()).toEqual(olderLineOnly));

    choosePlant(PLANT_ID);
    await waitFor(() => expect(listed()).toEqual(bothLines));
  });

  it("stays out of days its whole tent was watered, which its own list does not show", async () => {
    serve({ diary, activity: [watering(12, { plant_id: null })] });
    renderTimeline();
    await waitFor(() => expect(listed()).toEqual(olderLineOnly));

    choosePlant(PLANT_ID);
    await waitFor(() => expect(screen.getByTestId("timeline-plant-filter")).toHaveValue(PLANT_ID));
    expect(listed()).toEqual(olderLineOnly);
  });

  it("stays out of days with a reading typed in for its tent, but not another tent's", async () => {
    serve({ diary, typedReadings: [typedReading(12), typedReading(7, OTHER_TENT_ID)] });
    renderTimeline();
    // The whole diary draws both readings, and counts only the days around them.
    await waitFor(() =>
      expect(listed().filter((row) => row === "2 days unlogged")).toHaveLength(2),
    );

    choosePlant(PLANT_ID);
    await waitFor(() => expect(listed()).toEqual(olderLineOnly));
  });

  it("says nothing when the typed readings could not be read", async () => {
    serve({ diary, typedReadingsFail: true });
    renderTimeline();
    expect(await screen.findByTestId("timeline-partial-read-warning")).toBeInTheDocument();

    choosePlant(PLANT_ID);
    await waitFor(() => expect(screen.getByTestId("timeline-plant-filter")).toHaveValue(PLANT_ID));
    expect(listed()).toEqual(["oct-15", "oct-10", "oct-5"]);
  });
});

describe("Add note on the unlogged-gap line", () => {
  it("asks for the existing Quick Log, with no text or date of its own", async () => {
    const opened: unknown[] = [];
    const onOpen = (event: Event) => opened.push((event as CustomEvent<unknown>).detail);
    window.addEventListener(PLANT_QUICKLOG_PREFILL_EVENT, onOpen);
    try {
      serve({ diary: [note(15), note(10)] });
      renderTimeline();
      const addNote = await screen.findByRole("button", { name: "Add note, 4 days unlogged" });

      fireEvent.click(addNote);
      expect(opened).toEqual([{ eventType: "observation", source: "timeline-unlogged-gap" }]);

      choosePlant(PLANT_ID);
      await waitFor(() =>
        expect(screen.getByTestId("timeline-plant-filter")).toHaveValue(PLANT_ID),
      );
      fireEvent.click(screen.getByRole("button", { name: "Add note, 4 days unlogged" }));
      expect(opened[1]).toEqual({
        eventType: "observation",
        source: "timeline-unlogged-gap",
        plantId: PLANT_ID,
      });
      expect(opened).toHaveLength(2);
    } finally {
      window.removeEventListener(PLANT_QUICKLOG_PREFILL_EVENT, onOpen);
    }
  });
});
