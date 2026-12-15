/**
 * In-app navigation from another plant must show the saved timeline card.
 *
 * Auth is already authenticated, so the shell does not swap in a loading
 * gate (the #3225 remount). The destination mounts while the committed
 * location is still plant B, whose tent id must not stick.
 */
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { useNavigate } from "@/lib/react-router-compat";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import TimelineGrowVisitRecorder from "@/components/TimelineGrowVisitRecorder";

const GROW_A = "grow-a";
const GROW_B = "grow-b";
const PLANT_A = "plant-a";
const PLANT_B = "plant-b";
const TENT_A = "tent-a";
const TENT_B = "tent-b";
const ENTRY_ID = "event-x";
const NOTE = "Just saved on plant A";

const harness = vi.hoisted(() => ({
  grows: [
    {
      id: "grow-a",
      name: "Grow A",
      created_at: "2024-01-01T00:00:00.000Z",
      stage: "vegetative",
      started_at: "2026-07-01T00:00:00.000Z",
    },
    {
      id: "grow-b",
      name: "Grow B",
      created_at: "2025-06-01T00:00:00.000Z",
      stage: "flowering",
      started_at: "2026-07-10T00:00:00.000Z",
    },
  ],
}));

vi.mock("@/hooks/useRequireAuth", () => ({
  useRequireAuth: () => ({ status: "authenticated" as const, retry: vi.fn() }),
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({
    user: { id: "owner-1" },
    session: null,
    loading: false,
    signOut: vi.fn(),
  }),
}));

vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    activeGrowId: "grow-b",
    activeGrow: harness.grows[1],
    grows: harness.grows,
    archivedGrows: [],
    loading: false,
    error: null,
    refresh: vi.fn(),
    setActiveGrowId: vi.fn(),
  }),
  GrowsProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => ({
    entitlement: null,
    loading: false,
    lookupFailed: false,
    refetch: vi.fn(),
  }),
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

vi.mock("@/integrations/supabase/client", () => {
  function queryFor(table: string) {
    const filters: { column: string; value: unknown }[] = [];
    const query = {
      select() {
        return query;
      },
      eq(column: string, value: unknown) {
        filters.push({ column, value });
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
      or() {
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
      then(
        onfulfilled?: ((value: { data: unknown; error: null; count: number }) => unknown) | null,
      ) {
        const growId = filters.find((filter) => filter.column === "grow_id")?.value;
        const saved =
          table === "diary_entries" && growId === GROW_A
            ? [
                {
                  id: "diary-x",
                  note: NOTE,
                  photo_url: null,
                  stage: "vegetative",
                  details: {
                    event_type: "feeding",
                    source: "manual",
                    linked_grow_event_id: ENTRY_ID,
                  },
                  entry_at: "2026-08-01T12:00:00.000Z",
                  plant_id: PLANT_A,
                  tent_id: TENT_A,
                  grow_id: GROW_A,
                },
              ]
            : [];
        return Promise.resolve({ data: saved, error: null, count: saved.length }).then(onfulfilled);
      },
    };
    return query;
  }

  return {
    supabase: {
      from: (table: string) => queryFor(table),
      storage: { from: () => ({ createSignedUrls: async () => ({ data: [], error: null }) }) },
    },
  };
});

import Timeline from "@/pages/Timeline";

function AuthenticatedShell() {
  const auth = useRequireAuth("/login");
  if (auth.status !== "authenticated") return <div data-testid="auth-loading" />;
  return <Outlet />;
}

function PlantBPage() {
  const navigate = useNavigate();
  return (
    <>
      <TimelineGrowVisitRecorder growId={GROW_B} plantId={PLANT_B} reason="route" />
      <button
        type="button"
        onClick={() =>
          navigate(
            `/timeline?growId=${GROW_A}&tentId=${TENT_A}&plantId=${PLANT_A}#timeline-entry-${ENTRY_ID}`,
          )
        }
      >
        View diary
      </button>
    </>
  );
}

function buildRouter() {
  const rootRoute = createRootRoute({ component: AuthenticatedShell });
  const plantRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/plants/$id",
    component: PlantBPage,
  });
  const timelineRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/timeline",
    component: Timeline,
  });
  return createRouter({
    routeTree: rootRoute.addChildren([plantRoute, timelineRoute]),
    history: createMemoryHistory({
      initialEntries: [`/plants/${PLANT_B}?tentId=${TENT_B}`],
    }),
  });
}

describe("timeline entry after in-app navigation from another plant", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("renders the saved card when View diary leaves plant B", async () => {
    const user = userEvent.setup();
    const router = buildRouter();
    render(<RouterProvider router={router as never} />);

    expect(screen.queryByTestId("auth-loading")).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "View diary" }));

    await waitFor(() => {
      expect(document.getElementById(`timeline-entry-${ENTRY_ID}`)).not.toBeNull();
    });
    expect(document.getElementById(`timeline-entry-${ENTRY_ID}`)?.closest("li")).toHaveTextContent(
      NOTE,
    );
  });
});
