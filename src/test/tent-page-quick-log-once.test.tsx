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
import { TimelineMemoryFilterProvider } from "@/lib/timelineMemoryFilterContext";
import { TentMemoryQuery } from "@/lib/tentMemoryQueryRules";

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
    let orderColumn = "";
    let ascending = false;
    let cap = Number.POSITIVE_INFINITY;
    const linkedId = (row: Record<string, unknown>) => {
      const details = row.details;
      if (!details || typeof details !== "object") return null;
      const value = (details as { linked_grow_event_id?: unknown }).linked_grow_event_id;
      return typeof value === "string" && value.length > 0 ? value : null;
    };
    const answer = () => {
      const rows = rowsFor(table)
        .filter((row) => keep.every((test) => test(row)))
        .sort((a, b) => {
          const left = String(a[orderColumn] ?? "");
          const right = String(b[orderColumn] ?? "");
          return ascending ? left.localeCompare(right) : right.localeCompare(left);
        })
        .slice(0, cap);
      return Promise.resolve({ data: rows, error: null });
    };
    const q: Record<string, unknown> = {};
    for (const method of ["select", "neq", "in", "or"]) {
      q[method] = () => q;
    }
    q.eq = (column: string, value: unknown) => {
      if (column === "tent_id" || column === "plant_id") {
        keep.push((row) => row[column] === value);
      }
      return q;
    };
    q.is = (column: string, value: unknown) => {
      if (column === "retracted_at") keep.push((row) => (row.retracted_at ?? null) === value);
      if (column === "is_deleted") keep.push((row) => (row.is_deleted ?? false) === value);
      if (String(column).includes("linked_grow_event_id")) {
        keep.push((row) => linkedId(row) === null);
      }
      return q;
    };
    q.not = (column: string) => {
      if (String(column).includes("linked_grow_event_id")) {
        keep.push((row) => linkedId(row) !== null);
      }
      return q;
    };
    q.order = (column: string, options?: { ascending?: boolean }) => {
      orderColumn = column;
      ascending = options?.ascending === true;
      return q;
    };
    q.limit = (count: number) => {
      cap = count;
      return answer();
    };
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
          createSignedUrls: async (paths: string[]) => ({
            data: paths.map((path) => ({
              path,
              signedUrl: `https://signed.example/${path}`,
            })),
            error: null,
          }),
        }),
      },
    },
  };
});

function plainNote() {
  return {
    id: "plain-note",
    plant_id: null,
    tent_id: TENT,
    entry_at: "2026-10-01T12:00:00.000Z",
    note: "plain tent note",
    photo_url: null,
    details: {},
    retracted_at: null,
  };
}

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
      <TimelineMemoryFilterProvider>
        <QuickLogGroupedTimelineSection scope="tent" tentId={TENT} />
        <TimelineMemorySection scope="tent" tentId={TENT} />
      </TimelineMemoryFilterProvider>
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
    backend.diaryRows = [oct14(), plainNote()];
  });

  it("renders one card for the save and raises All, Photos, and Harvest evidence by 1", async () => {
    backend.growEvents = [
      {
        id: "grow-event-water",
        plant_id: null,
        tent_id: TENT,
        occurred_at: "2026-12-15T15:00:00.000Z",
        event_type: "watering",
        source: "manual",
        note: "watered the tent",
        is_deleted: false,
        watering_events: { volume_ml: 100, method: "top_dress" },
      },
    ];
    renderPage();
    await waitFor(() => expect(screen.getByText("Oct 14 canopy")).toBeInTheDocument());
    const before = {
      all: chipCount("all"),
      photos: chipCount("photos"),
      harvest: chipCount("harvest_evidence"),
    };
    cleanup();

    backend.growEvents = [
      ...backend.growEvents,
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
    const newerMirrors = Array.from({ length: 100 }, (_, index) => ({
      id: `mirror-${index}`,
      plant_id: null,
      tent_id: TENT,
      entry_at: `2026-12-14T${String(index % 24).padStart(2, "0")}:00:00.000Z`,
      note: `mirror ${index}`,
      photo_url: null,
      retracted_at: null,
      details: { linked_grow_event_id: `other-event-${index}` },
    }));
    backend.diaryRows = [
      oct14(),
      plainNote(),
      ...newerMirrors,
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
    expect(screen.getAllByTestId("quick-log-grouped-card")).toHaveLength(2);
    expect(screen.getByText("Oct 14 canopy")).toBeInTheDocument();
    await waitFor(() =>
      expect(document.querySelector("img[src^='https://signed.example/']")).not.toBeNull(),
    );

    await waitFor(() => expect(chipCount("all")).toBe(before.all + 1));
    expect(chipCount("photos")).toBe(before.photos + 1);
    expect(chipCount("harvest_evidence")).toBe(before.harvest + 1);

    await expectChipEqualsRendered("all");
    expect(screen.getAllByText("trichomes cloudy")).toHaveLength(1);

    fireEvent.click(screen.getByTestId("timeline-filter-chip-watering"));
    await waitFor(() => expect(screen.queryByText("trichomes cloudy")).not.toBeInTheDocument());
    expect(screen.getAllByTestId("quick-log-grouped-card")).toHaveLength(1);
    expect(screen.queryByText("plain tent note")).not.toBeInTheDocument();
    expect(screen.getByText("watered the tent")).toBeInTheDocument();
    await expectChipEqualsRendered("watering");

    fireEvent.click(screen.getByTestId("timeline-filter-chip-photos"));
    await waitFor(() => expect(screen.getAllByText("trichomes cloudy")).toHaveLength(1));
    await expectChipEqualsRendered("photos");
    expect(screen.getByText("Oct 14 canopy")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("timeline-filter-chip-harvest_evidence"));
    await waitFor(() => expect(screen.getAllByText("trichomes cloudy")).toHaveLength(1));
    expect(screen.queryByText("Oct 14 canopy")).not.toBeInTheDocument();
    await expectChipEqualsRendered("harvest_evidence");
  });

  it("local Water then Photos keeps the count equal to the list, and Show all resets", async () => {
    backend.growEvents = [
      {
        id: "grow-event-water",
        plant_id: null,
        tent_id: TENT,
        occurred_at: "2026-12-15T15:00:00.000Z",
        event_type: "watering",
        source: "manual",
        note: "watered the tent",
        is_deleted: false,
        watering_events: [{ volume_ml: 250 }],
      },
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
      ...backend.diaryRows,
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
    await waitFor(() => expect(screen.getByText("250 ml")).toBeInTheDocument());
    fireEvent.click(screen.getByTestId("quick-log-grouped-timeline-filter-water"));
    await waitFor(() => expect(screen.queryByText("trichomes cloudy")).not.toBeInTheDocument());
    expect(screen.getByText("250 ml")).toBeInTheDocument();
    expect(screen.getByTestId("quick-log-grouped-timeline-filter-water")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByTestId("timeline-filter-chip-watering")).toHaveAttribute(
      "data-selected",
      "true",
    );
    expect(chipCount("watering")).toBe(renderedCards());

    fireEvent.click(screen.getByTestId("timeline-filter-chip-photos"));
    await waitFor(() => expect(screen.getAllByText("trichomes cloudy")).toHaveLength(1));
    expect(screen.queryByText("250 ml")).not.toBeInTheDocument();
    expect(chipCount("photos")).toBe(renderedCards());

    fireEvent.click(screen.getByTestId("timeline-filter-reset"));
    await waitFor(() => expect(screen.getByText("250 ml")).toBeInTheDocument());
    expect(screen.getByText("trichomes cloudy")).toBeInTheDocument();
    expect(screen.getByTestId("quick-log-grouped-timeline-filter-all")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByTestId("timeline-filter-reset")).not.toBeInTheDocument();
    expect(chipCount("all")).toBe(renderedCards());
  });

  it("keeps a Note that has a photo under the Note button", async () => {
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
      ...backend.diaryRows,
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
    await waitFor(() => expect(screen.getByText("trichomes cloudy")).toBeInTheDocument());
    fireEvent.click(screen.getByTestId("quick-log-grouped-timeline-filter-note"));
    await waitFor(() => expect(screen.getByText("trichomes cloudy")).toBeInTheDocument());
    expect(screen.queryByText("Oct 14 canopy")).not.toBeInTheDocument();
    expect(screen.getByTestId("quick-log-grouped-timeline-filter-note")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByTestId("timeline-filter-chip-notes")).toHaveAttribute(
      "data-selected",
      "true",
    );
    expect(chipCount("notes")).toBe(renderedCards());
  });

  it("counts a water save that has a photo on Watering and Photos", async () => {
    backend.growEvents = [
      {
        id: "grow-event-water-photo",
        plant_id: null,
        tent_id: TENT,
        occurred_at: "2026-12-15T16:00:00.000Z",
        event_type: "watering",
        source: "manual",
        note: "watered with a photo",
        is_deleted: false,
        watering_events: [{ volume_ml: 100 }],
      },
    ];
    backend.diaryRows = [
      ...backend.diaryRows,
      {
        id: "water-photo",
        plant_id: null,
        tent_id: TENT,
        entry_at: "2026-12-15T16:00:00.000Z",
        note: "watered with a photo",
        photo_url: null,
        retracted_at: null,
        details: {
          linked_grow_event_id: "grow-event-water-photo",
          photo_url: "owner-1/grow-1/water.jpg",
        },
      },
    ];
    renderPage();
    await waitFor(() => expect(screen.getByText("watered with a photo")).toBeInTheDocument());
    expect(chipCount("all")).toBe(renderedCards());
    fireEvent.click(screen.getByTestId("quick-log-grouped-timeline-filter-water"));
    await waitFor(() => expect(screen.getByText("watered with a photo")).toBeInTheDocument());
    expect(screen.queryByText("Oct 14 canopy")).not.toBeInTheDocument();
    expect(chipCount("watering")).toBe(renderedCards());
    fireEvent.click(screen.getByTestId("timeline-filter-chip-photos"));
    await waitFor(() => expect(screen.getByText("watered with a photo")).toBeInTheDocument());
    expect(chipCount("photos")).toBe(renderedCards());
  });

  it("shows a standalone Environment entry at All and under the Environment button", async () => {
    backend.growEvents = [
      {
        id: "env-1",
        plant_id: null,
        tent_id: TENT,
        occurred_at: "2026-12-15T12:00:00.000Z",
        event_type: "environment",
        source: "manual",
        note: null,
        is_deleted: false,
        environment_events: { temperature_c: 24, humidity_pct: 55, vpd_kpa: null },
      },
      {
        id: "grow-event-water-snap",
        plant_id: null,
        tent_id: TENT,
        occurred_at: "2026-12-15T13:00:00.000Z",
        event_type: "watering",
        source: "manual",
        note: "watered with a snapshot",
        is_deleted: false,
        watering_events: [{ volume_ml: 100 }],
      },
    ];
    backend.diaryRows = [
      ...backend.diaryRows,
      {
        id: "water-snapshot",
        plant_id: null,
        tent_id: TENT,
        entry_at: "2026-12-15T13:00:00.000Z",
        note: null,
        photo_url: null,
        retracted_at: null,
        details: {
          linked_grow_event_id: "grow-event-water-snap",
          sensor_snapshot: {
            source: "manual",
            captured_at: "2026-12-15T13:00:00.000Z",
            metrics: { temperature_c: 24, humidity_pct: 55, vpd_kpa: 1.1 },
          },
        },
      },
      {
        id: "memory-room-reading",
        plant_id: null,
        tent_id: TENT,
        entry_at: "2026-12-15T11:00:00.000Z",
        note: "tent room reading",
        photo_url: null,
        retracted_at: null,
        details: {
          manual_sensor_snapshot: {
            source: "manual",
            temp_f: 75,
            humidity_percent: 50,
          },
        },
      },
    ];
    renderPage();
    await waitFor(() =>
      expect(screen.getAllByTestId("manual-snapshot-timeline-card").length).toBeGreaterThan(0),
    );
    expect(screen.getByText("plain tent note")).toBeInTheDocument();
    expect(chipCount("all")).toBe(renderedCards());
    expect(screen.queryByTestId("quick-log-grouped-timeline-filter-ai-doctor-evidence")).toBeNull();

    fireEvent.click(screen.getByTestId("quick-log-grouped-timeline-filter-environment"));
    await waitFor(() => expect(screen.queryByText("plain tent note")).not.toBeInTheDocument());
    expect(screen.queryByText("watered with a snapshot")).not.toBeInTheDocument();
    expect(screen.getByText("tent room reading")).toBeInTheDocument();
    expect(screen.getAllByTestId("manual-snapshot-timeline-card").length).toBeGreaterThan(0);
    expect(screen.getByTestId("quick-log-grouped-timeline-filter-environment")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByTestId("timeline-filter-chip-manual_sensor_snapshot")).toHaveAttribute(
      "data-selected",
      "true",
    );
    expect(chipCount("manual_sensor_snapshot")).toBe(renderedCards());

    fireEvent.click(screen.getByTestId("timeline-filter-reset"));
    await waitFor(() => expect(screen.getByText("plain tent note")).toBeInTheDocument());
    expect(screen.getAllByTestId("manual-snapshot-timeline-card").length).toBeGreaterThan(0);
    expect(screen.getByTestId("quick-log-grouped-timeline-filter-all")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(chipCount("all")).toBe(renderedCards());
  });

  it("shows the filter-empty state when a chip hides every card", async () => {
    backend.growEvents = [
      {
        id: "grow-event-plain-water",
        plant_id: null,
        tent_id: TENT,
        occurred_at: "2026-12-15T15:00:00.000Z",
        event_type: "watering",
        source: "manual",
        note: "plain water with no snapshot",
        is_deleted: false,
        watering_events: [{ volume_ml: 50 }],
      },
    ];
    renderPage();
    await waitFor(() =>
      expect(screen.getByText("plain water with no snapshot")).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByTestId("quick-log-grouped-timeline-filter-environment"));
    const empty = await screen.findByTestId("quick-log-grouped-timeline-empty-filtered");
    expect(empty).toHaveTextContent("No QuickLog entries match this filter.");
    expect(screen.queryByTestId("quick-log-grouped-timeline-empty-title")).toBeNull();
    expect(screen.queryByTestId("quick-log-grouped-timeline-create-button")).toBeNull();
    fireEvent.click(screen.getByTestId("quick-log-grouped-timeline-show-all"));
    await waitFor(() =>
      expect(screen.getByText("plain water with no snapshot")).toBeInTheDocument(),
    );
  });

  it("counts a grouped out-of-range snapshot on Warnings and Manual sensor snapshots", async () => {
    backend.growEvents = [
      {
        id: "grow-event-hot",
        plant_id: null,
        tent_id: TENT,
        occurred_at: "2026-12-15T14:00:00.000Z",
        event_type: "watering",
        source: "manual",
        note: "watered while the room was out of range",
        is_deleted: false,
        watering_events: [{ volume_ml: 100 }],
      },
    ];
    backend.diaryRows = [
      ...backend.diaryRows,
      {
        id: "hot-snapshot",
        plant_id: null,
        tent_id: TENT,
        entry_at: "2026-12-15T14:00:00.000Z",
        note: null,
        photo_url: null,
        retracted_at: null,
        details: {
          linked_grow_event_id: "grow-event-hot",
          sensor_snapshot: {
            source: "manual",
            captured_at: "2026-12-15T14:00:00.000Z",
            metrics: { temperature_c: 24, humidity_pct: 150, vpd_kpa: null },
          },
        },
      },
    ];
    renderPage();
    await waitFor(() =>
      expect(screen.getByText("watered while the room was out of range")).toBeInTheDocument(),
    );
    expect(chipCount("all")).toBe(renderedCards());
    fireEvent.click(screen.getByTestId("timeline-filter-chip-watering"));
    await waitFor(() =>
      expect(screen.getByText("watered while the room was out of range")).toBeInTheDocument(),
    );
    expect(chipCount("watering")).toBe(renderedCards());
    fireEvent.click(screen.getByTestId("timeline-filter-chip-warnings"));
    await waitFor(() =>
      expect(screen.getByText("watered while the room was out of range")).toBeInTheDocument(),
    );
    expect(screen.queryByText("plain tent note")).not.toBeInTheDocument();
    expect(chipCount("warnings")).toBe(renderedCards());
    fireEvent.click(screen.getByTestId("timeline-filter-chip-manual_sensor_snapshot"));
    await waitFor(() =>
      expect(screen.getByText("watered while the room was out of range")).toBeInTheDocument(),
    );
    expect(chipCount("manual_sensor_snapshot")).toBe(renderedCards());
  });

  it("keeps a water save's volume on the grouped card", async () => {
    backend.growEvents = [
      {
        id: "grow-event-water",
        plant_id: null,
        tent_id: TENT,
        occurred_at: "2026-12-15T16:00:00.000Z",
        event_type: "watering",
        source: "manual",
        note: "watered the tent",
        is_deleted: false,
        watering_events: [{ volume_ml: 250 }],
      },
    ];
    backend.diaryRows = [oct14()];
    renderPage();
    await waitFor(() => expect(screen.getByText("250 ml")).toBeInTheDocument());
    expect(screen.getAllByText("250 ml")).toHaveLength(1);
    expect(screen.getAllByTestId("quick-log-grouped-card")).toHaveLength(1);
  });

  it("does not replace the timeline memory fetcher from the grouped section", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const key = TentMemoryQuery.memoryListQueryKey(TENT);
    const cached = { displayItems: [{ key: "oct-14-photo" }] };
    client.setQueryData(key, cached);
    const view = render(
      <QueryClientProvider client={client}>
        <QuickLogGroupedTimelineSection scope="tent" tentId={TENT} />
      </QueryClientProvider>,
    );
    view.rerender(
      <QueryClientProvider client={client}>
        <QuickLogGroupedTimelineSection scope="tent" tentId={TENT} />
      </QueryClientProvider>,
    );
    await client.invalidateQueries({ queryKey: [...key] });
    expect(client.getQueryData(key)).toEqual(cached);
  });
});

function renderedCards(): number {
  const nestedInGrouped = (element: Element) =>
    element.closest("[data-testid='quick-log-grouped-card']") !== null;
  return (
    screen.queryAllByTestId("timeline-memory-diary-item").length +
    screen.queryAllByTestId("quick-log-grouped-card").length +
    screen
      .queryAllByTestId("manual-snapshot-timeline-card")
      .filter((element) => !nestedInGrouped(element)).length +
    screen.queryAllByTestId("timeline-memory-ai-doctor-evidence-audit").length
  );
}

async function expectChipEqualsRendered(key: string): Promise<void> {
  fireEvent.click(screen.getByTestId(`timeline-filter-chip-${key}`));
  await waitFor(() => expect(chipCount(key)).toBe(renderedCards()));
  expect(chipCount(key)).toBeGreaterThan(0);
}
