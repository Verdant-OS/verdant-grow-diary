/**
 * Timeline quick filter pills, mounted on the real page with a counted, mocked
 * Supabase client. jsdom has no layout, so the phone checks here pin the
 * classes that give a 44px pill and a row that scrolls inside itself.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "@/lib/react-router-compat";
import { beforeEach, describe, expect, it, vi } from "vitest";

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

interface QueryFilter {
  op: "eq" | "is" | "not" | "gte" | "lte" | "lt";
  column: string;
  value: unknown;
}

interface QuerySpec {
  table: string;
  columns: string | null;
  count: string | null;
  filters: QueryFilter[];
}

interface QueryResult {
  data: unknown[] | null;
  error: unknown | null;
  count?: number | null;
}

vi.mock("@/integrations/supabase/client", () => {
  function queryFor(table: string) {
    const spec: QuerySpec = { table, columns: null, count: null, filters: [] };
    const query = {
      select(columns: string, options?: { count?: string }) {
        spec.columns = columns;
        spec.count = options?.count ?? null;
        return query;
      },
      eq(column: string, value: unknown) {
        spec.filters.push({ op: "eq", column, value });
        return query;
      },
      is(column: string, value: unknown) {
        spec.filters.push({ op: "is", column, value });
        return query;
      },
      not(column: string, operator: string, value: unknown) {
        spec.filters.push({ op: "not", column, value: { operator, value } });
        return query;
      },
      gte(column: string, value: unknown) {
        spec.filters.push({ op: "gte", column, value });
        return query;
      },
      lte(column: string, value: unknown) {
        spec.filters.push({ op: "lte", column, value });
        return query;
      },
      lt(column: string, value: unknown) {
        spec.filters.push({ op: "lt", column, value });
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
        const snapshot: QuerySpec = {
          ...spec,
          filters: spec.filters.map((filter) => ({ ...filter })),
        };
        return Promise.resolve(harness.executeQuery(snapshot)).then(onfulfilled, onrejected);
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
  default: () => <div data-testid="timeline-one-tent-loop-next-step-card">Continue</div>,
}));
vi.mock("@/components/GrowBreadcrumbs", () => ({ default: () => null }));
vi.mock("@/components/EntryEditDialog", () => ({ default: () => null }));
vi.mock("@/components/QuickLogEntryIntegrityControls", () => ({ default: () => null }));
vi.mock("@/components/ScopedGrowBanner", () => ({ default: () => null }));
vi.mock("@/components/DiaryEntryBadges", () => ({
  default: ({ item }: { item: { eventType: string; tags: string[] } }) => (
    <span data-testid="diary-badge-model">{`${item.eventType}|${item.tags.join(",")}`}</span>
  ),
}));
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
import { PLANTS_QUERY_KEY } from "@/hooks/use-plants";

const GROW = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Current Run",
  stage: "vegetative",
  started_at: "2026-07-01T00:00:00.000Z",
};
const TENT = "22222222-2222-4222-8222-222222222222";
const SG1 = "33333333-3333-4333-8333-333333333331";
const SG2 = "33333333-3333-4333-8333-333333333332";

function plantRow(id: string, name: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    name,
    user_id: "owner-1",
    grow_id: GROW.id,
    tent_id: TENT,
    stage: "flower",
    started_at: null,
    is_archived: false,
    ...extra,
  };
}

const SHARED_PLANTS = [
  plantRow(SG2, "SG-2"),
  plantRow(SG1, "SG-1"),
  plantRow("33333333-3333-4333-8333-333333333339", "Archived plant", { is_archived: true }),
];

function diaryRow(id: string, note: string, entryAt: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    note,
    photo_url: null,
    stage: "vegetative",
    details: { event_type: "note", source: "manual" },
    entry_at: entryAt,
    plant_id: SG1,
    tent_id: TENT,
    ...extra,
  };
}

function growEvent(id: string, type: string, note: string, at: string, plantId: string | null) {
  return {
    id,
    grow_id: GROW.id,
    plant_id: plantId,
    tent_id: TENT,
    event_type: type,
    source: "manual",
    note,
    occurred_at: at,
    created_at: at,
    is_deleted: false,
    watering_events: null,
    feeding_events: null,
  };
}

const DIARY = [
  diaryRow("d-note", "Canopy looks even", "2026-07-20T12:00:00.000Z"),
  diaryRow("d-photo", "Leaf photo", "2026-07-19T12:00:00.000Z", {
    photo_url: "https://cdn.example/leaf.jpg",
  }),
  diaryRow("d-water", "Two litres", "2026-07-10T12:00:00.000Z", {
    details: { event_type: "watering", source: "manual" },
  }),
];
// Saved by Quick Log with no diary companion: only the activity lane has them.
const EVENTS = [
  growEvent("e-feed-tent", "feeding", "Whole tent feed", "2026-07-18T12:00:00.000Z", null),
  growEvent("e-feed-sg1", "feeding", "Bloom week one", "2026-07-15T12:00:00.000Z", SG1),
  growEvent("e-feed-sg2", "feeding", "Half strength", "2026-07-16T12:00:00.000Z", SG2),
];

let diaryRows: unknown[] = DIARY;
let diaryTotal = DIARY.length;

function answer(spec: QuerySpec): QueryResult {
  const older = spec.filters.some((filter) => filter.op === "lt" || filter.op === "lte");
  if (spec.table === "diary_entries") {
    return { data: older ? [] : diaryRows, error: null, count: diaryTotal };
  }
  if (spec.table === "grow_events") {
    const environmentOnly = spec.filters.some(
      (filter) => filter.column === "event_type" && filter.value === "environment",
    );
    return environmentOnly
      ? { data: [], error: null, count: 0 }
      : { data: EVENTS, error: null, count: EVENTS.length };
  }
  if (spec.table === "tents") {
    return {
      data: [{ id: TENT, name: "Flower Tent", grow_id: GROW.id, stage: "flower" }],
      error: null,
      count: 1,
    };
  }
  if (spec.table === "plants") {
    return { data: SHARED_PLANTS.slice(0, 2), error: null, count: 2 };
  }
  return { data: [], error: null, count: 0 };
}

async function settle() {
  let calls = -1;
  await waitFor(() => {
    const now = harness.executeQuery.mock.calls.length;
    const same = now === calls;
    calls = now;
    expect(same).toBe(true);
  });
}

async function renderTimeline(options: { sharedPlants?: unknown[] | null; url?: string } = {}) {
  const { sharedPlants = SHARED_PLANTS, url = "/timeline" } = options;
  const page = (
    <MemoryRouter initialEntries={[url]}>
      <Timeline />
    </MemoryRouter>
  );
  if (sharedPlants === null) {
    render(page);
  } else {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(PLANTS_QUERY_KEY, sharedPlants);
    render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
  }
  await screen.findByTestId("timeline-quick-filter-bar");
  await settle();
}

const bar = () => screen.getByTestId("timeline-quick-filter-bar");
const pill = (name: string) => within(bar()).getByRole("button", { name: `Show ${name}` });
const items = () =>
  screen.queryAllByTestId("timeline-quick-filter-item").map((node) => node.textContent ?? "");
const tables = () =>
  harness.executeQuery.mock.calls.map(([spec]) => (spec as QuerySpec).table).sort();

async function tap(name: string) {
  await act(async () => {
    fireEvent.click(pill(name));
  });
}

describe("Timeline quick filter pills", () => {
  beforeEach(() => {
    diaryRows = DIARY;
    diaryTotal = DIARY.length;
    harness.executeQuery.mockReset();
    harness.executeQuery.mockImplementation(answer);
    harness.createSignedUrls.mockReset();
    harness.createSignedUrls.mockResolvedValue({ data: [], error: null });
    Object.assign(harness.growsState, {
      activeGrow: GROW,
      activeGrowId: GROW.id,
      grows: [GROW],
      loading: false,
      error: null,
    });
  });

  it("shows one row: All, Photos, Water/Feed, Issues, then this grow's active plants", async () => {
    await renderTimeline();
    expect(
      within(bar())
        .getAllByRole("button")
        .map((node) => node.textContent),
    ).toEqual(["All", "Photos", "Water/Feed", "Issues", "SG-1", "SG-2"]);
    expect(pill("All")).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByTestId("timeline-quick-filter-results")).toBeNull();
  });

  it("sits right under the page header, before every other Timeline section", async () => {
    await renderTimeline();
    const stages = screen.getByTestId("timeline-stage-progression-scroll");
    const title = screen.getByRole("heading", { name: GROW.name });
    expect(title.compareDocumentPosition(bar()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bar().compareDocumentPosition(stages) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps every pill at least 44px tall and scrolls inside its own row", async () => {
    await renderTimeline();
    expect(bar()).toHaveClass("overflow-x-auto", "min-w-0", "max-w-full");
    expect(bar()).not.toHaveClass("flex-wrap");
    for (const button of within(bar()).getAllByRole("button")) {
      expect(button).toHaveClass("min-h-11", "shrink-0");
    }
  });

  it("answers Water/Feed from diary rows and Quick Log activity, newest first", async () => {
    await renderTimeline();
    await tap("Water/Feed");
    expect(pill("Water/Feed")).toHaveAttribute("aria-pressed", "true");
    expect(pill("All")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("timeline-quick-filter-count")).toHaveTextContent(
      "4 matching logs, newest first",
    );
    expect(items()).toHaveLength(3);
    expect(items()[0]).toMatch(/^Feeding · Jul 18, 2026.*Flower Tent, whole tent.*Whole tent feed/);

    await act(async () => {
      fireEvent.click(screen.getByTestId("timeline-quick-filter-toggle"));
    });
    expect(items()).toHaveLength(4);
    expect(items()[3]).toMatch(/^Watering · Jul 10, 2026.*SG-1/);
    expect(items().join()).not.toContain("Canopy looks even");
  });

  it("combines Water/Feed with one plant and names the tent's own log apart", async () => {
    await renderTimeline();
    await tap("SG-1");
    await tap("Water/Feed");
    await settle();
    expect(pill("SG-1")).toHaveAttribute("aria-pressed", "true");
    expect(pill("Water/Feed")).toHaveAttribute("aria-pressed", "true");
    expect(items()).toHaveLength(2);
    expect(items()[0]).toMatch(/^Feeding · Jul 15, 2026.*SG-1.*Bloom week one/);
    expect(screen.getByTestId("timeline-quick-filter-whole-tent")).toHaveTextContent(
      /aren't counted for one plant.*Feeding, Jul 18, 2026/,
    );
  });

  it("filters without any Supabase read, for categories and for plants", async () => {
    await renderTimeline();
    const before = tables();
    for (const name of ["Water/Feed", "Photos", "Issues", "SG-1", "SG-2", "SG-2", "All"]) {
      await tap(name);
      await settle();
    }
    expect(tables()).toEqual(before);
  });

  it("takes the header stage of a tapped plant from the plant list already in memory", async () => {
    harness.growsState.activeGrow = GROW;
    await renderTimeline({
      sharedPlants: [plantRow(SG1, "SG-1", { stage: "harvest" }), plantRow(SG2, "SG-2")],
    });
    await tap("SG-1");
    await waitFor(() =>
      expect(screen.getByTestId("timeline-grow-day")).toHaveAttribute("data-stage-source", "plant"),
    );
  });

  it("opens Photos on entries that carry a photo", async () => {
    await renderTimeline();
    await tap("Photos");
    expect(items()).toHaveLength(1);
    expect(items()[0]).toContain("Leaf photo");
    expect(
      within(screen.getByTestId("timeline-quick-filter-results")).getByRole("button", {
        name: /^View photo/,
      }),
    ).toBeInTheDocument();
  });

  it("says so when nothing matches, and Clear filter returns to All in one tap", async () => {
    await renderTimeline();
    await tap("SG-2");
    await tap("Issues");
    const results = screen.getByTestId("timeline-quick-filter-results");
    expect(within(results).getByText("No matching logs yet")).toBeInTheDocument();
    expect(items()).toHaveLength(0);

    await act(async () => {
      fireEvent.click(within(results).getByRole("button", { name: "Clear filter" }));
    });
    await waitFor(() => expect(pill("All")).toHaveAttribute("aria-pressed", "true"));
    expect(pill("SG-2")).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("timeline-quick-filter-results")).toBeNull();
    expect(screen.getByText("Canopy looks even")).toBeInTheDocument();
  });

  it("does not claim a full search while older logs are not loaded", async () => {
    diaryTotal = 240;
    await renderTimeline();
    await tap("Issues");
    const results = screen.getByTestId("timeline-quick-filter-results");
    expect(results).toHaveTextContent("Nothing in the logs loaded so far matches these filters.");
    expect(results).toHaveTextContent("Older logs aren't loaded yet");
    expect(within(results).getByRole("button", { name: "Load older logs" })).toBeEnabled();
  });

  it("tapping the active pill again turns only that filter off", async () => {
    await renderTimeline();
    await tap("SG-1");
    await tap("Water/Feed");
    await tap("Water/Feed");
    expect(pill("Water/Feed")).toHaveAttribute("aria-pressed", "false");
    expect(pill("SG-1")).toHaveAttribute("aria-pressed", "true");
  });

  it("does not say 'No matches' below when the pills list Quick Log activity", async () => {
    diaryRows = [DIARY[0]];
    diaryTotal = 1;
    await renderTimeline();
    await tap("Water/Feed");
    expect(items()).toHaveLength(3);
    expect(screen.getByTestId("timeline-quick-filter-listed-above")).toBeInTheDocument();
    expect(screen.queryByText("No matches")).toBeNull();
  });

  it("still offers the category pills when the shared plant list is not available", async () => {
    await renderTimeline({ sharedPlants: null });
    expect(
      within(bar())
        .getAllByRole("button")
        .map((node) => node.textContent),
    ).toEqual(["All", "Photos", "Water/Feed", "Issues"]);
  });
});
