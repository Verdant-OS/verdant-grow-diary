/**
 * A plant pill keeps the tent-stage fallback the URL plant scope already shows
 * when the plant itself has no stage.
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
import { PLANTS_QUERY_KEY } from "@/hooks/use-plants";
import { TENTS_QUERY_KEY } from "@/hooks/use-tents";

const GROW = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Current Run",
  stage: "vegetative",
  started_at: "2026-07-01T00:00:00.000Z",
};
const TENT = "22222222-2222-4222-8222-222222222222";
const SG1 = "33333333-3333-4333-8333-333333333331";

const PLANT = {
  id: SG1,
  name: "SG-1",
  user_id: "owner-1",
  grow_id: GROW.id,
  tent_id: TENT,
  stage: null,
  started_at: null,
  is_archived: false,
};

const DIARY = [
  {
    id: "d-note",
    note: "Canopy looks even",
    photo_url: null,
    stage: "vegetative",
    details: { event_type: "note", source: "manual" },
    entry_at: "2026-07-20T12:00:00.000Z",
    plant_id: SG1,
    tent_id: TENT,
  },
];

function answer(spec: QuerySpec): QueryResult {
  const older = spec.filters.some((filter) => filter.op === "lt" || filter.op === "lte");
  if (spec.table === "diary_entries") {
    return { data: older ? [] : DIARY, error: null, count: DIARY.length };
  }
  if (spec.table === "grow_events") {
    return { data: [], error: null, count: 0 };
  }
  if (spec.table === "tents") {
    const id = spec.filters.find((filter) => filter.op === "eq" && filter.column === "id")?.value;
    const row = { id: TENT, name: "Flower Tent", grow_id: GROW.id, stage: "flower" };
    return { data: !id || id === TENT ? [row] : [], error: null, count: 1 };
  }
  if (spec.table === "plants") {
    const id = spec.filters.find((filter) => filter.op === "eq" && filter.column === "id")?.value;
    return { data: !id || id === SG1 ? [PLANT] : [], error: null, count: 1 };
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

describe("Timeline plant pill tent-stage fallback", () => {
  beforeEach(() => {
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

  it("keeps the Flowering tent stage after the SG-1 pill is tapped", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(PLANTS_QUERY_KEY, [PLANT]);
    client.setQueryData(TENTS_QUERY_KEY, [
      { id: TENT, name: "Flower Tent", grow_id: GROW.id, stage: "flower", is_archived: false },
    ]);
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/timeline"]}>
          <Timeline />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByTestId("timeline-quick-filter-bar");
    await settle();

    await act(async () => {
      fireEvent.click(
        within(screen.getByTestId("timeline-quick-filter-bar")).getByRole("button", {
          name: "Show SG-1",
        }),
      );
    });
    await settle();

    expect(screen.getByTestId("timeline-grow-day")).toHaveTextContent("Flowering");
    expect(screen.getByTestId("timeline-grow-day")).toHaveAttribute("data-stage-source", "tent");
    expect(screen.getByTestId("timeline-grow-day")).not.toHaveTextContent("Vegetative");
  });
});
