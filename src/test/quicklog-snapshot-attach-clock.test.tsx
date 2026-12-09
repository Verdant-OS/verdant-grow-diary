/**
 * The attach window is the save instant, and the copy follows a 30s tick.
 * A clock frozen at dialog open fails both directions below.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const rpcMock = vi.hoisted(() => vi.fn());
const snapState = vi.hoisted(() => ({
  snapshot: null as unknown,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...a: unknown[]) => rpcMock(...a),
    from: () => ({ update: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
  },
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: "g1", name: "Grow #1", stage: "veg" }],
    activeGrow: { id: "g1", name: "Grow #1", stage: "veg" },
    activeGrowId: "g1",
    setActiveGrowId: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [{ id: "p2", name: "505 Headbanger", strain: "HB", tent_id: "t1", grow_id: "g1" }],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({ data: [{ id: "t1", name: "Tent 1", grow_id: "g1" }] }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));
vi.mock("@/lib/sensor", async (orig) => {
  const real = await orig<typeof import("@/lib/sensor")>();
  return {
    ...real,
    useLatestTentSensorSnapshot: () => ({
      status: "ready" as const,
      snapshot: snapState.snapshot,
      lastUpdatedAt: 0,
    }),
  };
});

import QuickLog from "@/components/QuickLog";
import { EMPTY_SENSOR_SNAPSHOT, type SensorSnapshot } from "@/lib/latestSensorSnapshotRules";
import {
  QUICK_LOG_NO_RECENT_READING_COPY,
  QUICK_LOG_NO_RECENT_SENSOR_CONTEXT,
} from "@/lib/quickLogSnapshotAttachWindowRules";

const T0 = new Date("2026-06-02T12:00:00.000Z");
const SAVED_ID = "77777777-7777-4777-8777-000000000001";

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function snap(partial: Partial<SensorSnapshot>): SensorSnapshot {
  return {
    ...EMPTY_SENSOR_SNAPSHOT,
    sensor_snapshot_id: "s1",
    tent_id: "t1",
    captured_at: iso(T0.getTime() - 2 * 60_000),
    age_minutes: 2,
    source: "live",
    confidence: null,
    freshness: "fresh",
    status: "fresh_live",
    badge_label: "Live • as of 2m ago • source: live",
    metrics: {
      temp_f: 75,
      humidity_pct: 55,
      vpd_kpa: 1.1,
      soil_moisture_pct: null,
      co2_ppm: null,
    },
    metricDetails: { ...EMPTY_SENSOR_SNAPSHOT.metricDetails },
    warnings: [],
    ...partial,
  };
}

function renderQL() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickLog
        open
        onOpenChange={() => {}}
        prefill={{ plantId: "p2", plantName: "505 Headbanger", growId: "g1" }}
      />
    </QueryClientProvider>,
  );
}

async function submit(note: string) {
  const field = (await screen.findByTestId("quicklog-note")) as HTMLTextAreaElement;
  fireEvent.change(field, { target: { value: note } });
  fireEvent.submit(field.closest("form") as HTMLFormElement);
}

function manualCalls(): Record<string, unknown>[] {
  return rpcMock.mock.calls
    .filter((c) => c[0] === "quicklog_save_manual")
    .map((c) => c[1] as Record<string, unknown>);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(T0);
  rpcMock.mockReset();
  rpcMock.mockResolvedValue({ data: { ok: true, grow_event_id: SAVED_ID }, error: null });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("attach window uses the save instant", () => {
  it("attaches a reading that arrived after open and is 1 minute old at save", async () => {
    snapState.snapshot = snap({});
    renderQL();
    const toggle = (await screen.findByTestId("quick-log-snapshot-toggle")) as HTMLButtonElement;
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));
    const later = T0.getTime() + 10 * 60_000;
    snapState.snapshot = snap({
      sensor_snapshot_id: "s-new",
      captured_at: iso(later - 60_000),
      age_minutes: 1,
      badge_label: "Live • as of 1m ago • source: live",
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 60_000);
    });
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));
    expect(screen.getByTestId("quick-log-truth-copy").textContent ?? "").not.toContain(
      QUICK_LOG_NO_RECENT_READING_COPY,
    );
    await submit("newer reading");
    await waitFor(() => expect(manualCalls().length).toBe(1));
    const details = manualCalls()[0].p_details as {
      sensor?: { source?: string };
      sensor_context?: unknown;
    };
    expect(details.sensor?.source).toBe("live");
    expect(details.sensor_context).toBeUndefined();
  });

  it("does not attach a manual snapshot that is 95 minutes old at save", async () => {
    snapState.snapshot = snap({
      sensor_snapshot_id: "s-manual",
      source: "manual",
      captured_at: iso(T0.getTime() - 55 * 60_000),
      age_minutes: 55,
      freshness: "stale",
      status: "stale",
      badge_label: "Stale • as of 55m ago • source: manual",
    });
    renderQL();
    const toggle = (await screen.findByTestId("quick-log-snapshot-toggle")) as HTMLButtonElement;
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40 * 60_000);
    });
    await waitFor(() =>
      expect(screen.getByTestId("quick-log-truth-copy").textContent).toBe(
        QUICK_LOG_NO_RECENT_READING_COPY,
      ),
    );
    await submit("aged manual");
    await waitFor(() => expect(manualCalls().length).toBe(1));
    const details = manualCalls()[0].p_details as { sensor?: unknown; sensor_context?: unknown };
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toEqual(QUICK_LOG_NO_RECENT_SENSOR_CONTEXT);
  });

  it("keeps the idempotency key when a retry crosses the 60-minute edge", async () => {
    snapState.snapshot = snap({
      sensor_snapshot_id: "s-edge",
      captured_at: iso(T0.getTime() - 50 * 60_000),
      age_minutes: 50,
      freshness: "stale",
      status: "stale",
      badge_label: "Stale • as of 50m ago • source: live",
    });
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: "down" } });
    rpcMock.mockResolvedValue({ data: { ok: true, grow_event_id: SAVED_ID }, error: null });
    renderQL();
    await screen.findByTestId("quick-log-snapshot-toggle");
    await submit("edge retry");
    await waitFor(() => expect(manualCalls().length).toBe(1));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20 * 60_000);
    });
    await submit("edge retry");
    await waitFor(() => expect(manualCalls().length).toBe(2));
    expect(manualCalls()[1].p_idempotency_key).toBe(manualCalls()[0].p_idempotency_key);
    const second = manualCalls()[1].p_details as { sensor?: unknown; sensor_context?: unknown };
    expect(second.sensor).toBeUndefined();
    expect(second.sensor_context).toEqual(QUICK_LOG_NO_RECENT_SENSOR_CONTEXT);
  });
});
