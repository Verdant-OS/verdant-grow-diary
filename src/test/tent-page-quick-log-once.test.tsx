/**
 * One tent Quick Log save is one card on the tent page.
 *
 * Timeline memory renders that card. The chips count the same list they
 * filter. The grouped section drops its twin once memory has the row.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import QuickLogGroupedTimelineSection from "@/components/QuickLogGroupedTimelineSection";
import TimelineMemorySection from "@/components/TimelineMemorySection";

const TENT = "bf057c45-60ae-4c60-8ce9-833eb326886a";

const backend = vi.hoisted(() => ({
  growEvents: [] as Record<string, unknown>[],
  diaryRows: [] as Record<string, unknown>[],
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "owner-1" }, loading: false }),
}));

vi.mock("@/integrations/supabase/client", () => {
  function rowsFor(table: string) {
    if (table === "grow_events") return backend.growEvents;
    if (table === "diary_entries") return backend.diaryRows;
    return [];
  }
  function makeQuery(table: string) {
    const keep: Array<(row: Record<string, unknown>) => boolean> = [];
    const answer = () =>
      Promise.resolve({
        data: rowsFor(table).filter((row) => keep.every((test) => test(row))),
        error: null,
      });
    const q: Record<string, unknown> = {};
    for (const method of ["select", "neq", "not", "in", "or", "order", "eq"]) {
      q[method] = () => q;
    }
    q.is = (column: string, value: unknown) => {
      if (column === "retracted_at") keep.push((row) => (row.retracted_at ?? null) === value);
      if (column === "is_deleted") keep.push((row) => (row.is_deleted ?? false) === value);
      return q;
    };
    q.limit = () => answer();
    q.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      answer().then(resolve, reject);
    return q;
  }
  return {
    supabase: {
      from: (table: string) => makeQuery(table),
      rpc: async () => ({ data: null, error: null }),
      storage: {
        from: () => ({
          createSignedUrls: async () => ({ data: [], error: null }),
        }),
      },
    },
  };
});

function oct14() {
  return {
    id: "oct-14-photo",
    plant_id: null,
    tent_id: TENT,
    entry_at: "2026-10-14T18:00:00.000Z",
    note: "Oct 14 canopy",
    photo_url: "photos/oct-14.jpg",
    details: {},
    retracted_at: null,
  };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickLogGroupedTimelineSection scope="tent" tentId={TENT} />
      <TimelineMemorySection scope="tent" tentId={TENT} />
    </QueryClientProvider>,
  );
}

function chipCount(key: string): number {
  const chip = screen.queryByTestId(`timeline-filter-chip-${key}`);
  if (!chip) return 0;
  return Number(chip.getAttribute("data-count"));
}

describe("tent page Quick Log save", () => {
  beforeEach(() => {
    backend.growEvents = [];
    backend.diaryRows = [oct14()];
  });

  it("renders one card for the save and raises All, Photos, and Harvest evidence by 1", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText("Oct 14 canopy")).toBeInTheDocument());
    const before = {
      all: chipCount("all"),
      photos: chipCount("photos"),
      harvest: chipCount("harvest_evidence"),
    };
    cleanup();

    backend.growEvents = [
      {
        id: "grow-event-fresh",
        plant_id: null,
        tent_id: TENT,
        occurred_at: "2026-12-15T16:00:00.000Z",
        event_type: "observation",
        source: "manual",
        note: "trichomes cloudy",
        is_deleted: false,
      },
    ];
    backend.diaryRows = [
      oct14(),
      {
        id: "fresh-mirror",
        plant_id: null,
        tent_id: TENT,
        entry_at: "2026-12-15T16:00:00.000Z",
        note: "trichomes cloudy",
        photo_url: null,
        retracted_at: null,
        details: {
          linked_grow_event_id: "grow-event-fresh",
          photo_url: "owner-1/grow-1/fresh.jpg",
        },
      },
    ];
    renderPage();

    await waitFor(() => expect(screen.getAllByText("trichomes cloudy")).toHaveLength(1));
    expect(screen.queryAllByTestId("quick-log-grouped-card")).toHaveLength(0);
    expect(screen.getByText("Oct 14 canopy")).toBeInTheDocument();

    await waitFor(() => expect(chipCount("all")).toBe(before.all + 1));
    expect(chipCount("photos")).toBe(before.photos + 1);
    expect(chipCount("harvest_evidence")).toBe(before.harvest + 1);

    await expectChipEqualsRendered("all");
    expect(screen.getAllByText("trichomes cloudy")).toHaveLength(1);

    fireEvent.click(screen.getByTestId("timeline-filter-chip-photos"));
    await waitFor(() => expect(screen.getAllByText("trichomes cloudy")).toHaveLength(1));
    await expectChipEqualsRendered("photos");
    expect(screen.getByText("Oct 14 canopy")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("timeline-filter-chip-harvest_evidence"));
    await waitFor(() => expect(screen.getAllByText("trichomes cloudy")).toHaveLength(1));
    expect(screen.queryByText("Oct 14 canopy")).not.toBeInTheDocument();
    await expectChipEqualsRendered("harvest_evidence");
  });
});

function renderedCards(): number {
  return (
    screen.queryAllByTestId("timeline-memory-diary-item").length +
    screen.queryAllByTestId("quick-log-grouped-card").length +
    screen.queryAllByTestId("manual-snapshot-timeline-card").length +
    screen.queryAllByTestId("timeline-memory-ai-doctor-evidence-audit").length
  );
}

async function expectChipEqualsRendered(key: string): Promise<void> {
  fireEvent.click(screen.getByTestId(`timeline-filter-chip-${key}`));
  await waitFor(() => expect(chipCount(key)).toBe(renderedCards()));
  expect(chipCount(key)).toBeGreaterThan(0);
}
