/**
 * Wiring: the mounted dialog and the legacy builder must follow
 * resolveQuickLogAttachWiring. These tests import the components and the
 * builder; they do not scan source text.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const rpcMock = vi.hoisted(() => vi.fn());
const snapState = vi.hoisted(() => ({
  status: "ready" as "ready" | "loading" | "error",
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
      status: snapState.status,
      snapshot: snapState.snapshot,
      lastUpdatedAt: 0,
    }),
  };
});

import QuickLog from "@/components/QuickLog";
import { buildLegacyQuickLogUnifiedPayload } from "@/lib/legacyQuickLogUnifiedSave";
import { EMPTY_SENSOR_SNAPSHOT, type SensorSnapshot } from "@/lib/latestSensorSnapshotRules";
import {
  QUICK_LOG_IN_WINDOW_ATTACH_COPY,
  QUICK_LOG_NO_RECENT_READING_COPY,
  QUICK_LOG_NO_RECENT_SENSOR_CONTEXT,
} from "@/lib/quickLogSnapshotAttachWindowRules";

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function snap(partial: Partial<SensorSnapshot>): SensorSnapshot {
  return {
    ...EMPTY_SENSOR_SNAPSHOT,
    sensor_snapshot_id: "s1",
    tent_id: "t1",
    captured_at: minutesAgo(5),
    age_minutes: 5,
    source: "live",
    confidence: null,
    freshness: "fresh",
    status: "fresh_live",
    badge_label: "Live • as of 5m ago • source: live",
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

async function savePayload(): Promise<Record<string, unknown>> {
  const note = (await screen.findByTestId("quicklog-note")) as HTMLTextAreaElement;
  fireEvent.change(note, { target: { value: "wiring probe" } });
  fireEvent.submit(note.closest("form") as HTMLFormElement);
  await waitFor(() =>
    expect(rpcMock.mock.calls.some((c) => c[0] === "quicklog_save_manual")).toBe(true),
  );
  return rpcMock.mock.calls.find((c) => c[0] === "quicklog_save_manual")![1] as Record<
    string,
    unknown
  >;
}

beforeEach(() => {
  rpcMock.mockReset();
  rpcMock.mockResolvedValue({
    data: { ok: true, grow_event_id: "77777777-7777-4777-8777-000000000001" },
    error: null,
  });
  snapState.status = "ready";
  snapState.snapshot = snap({});
});
afterEach(() => cleanup());

describe("Quick Log attach wiring", () => {
  it("toggle OFF saves neither details.sensor nor the no-recent marker", async () => {
    renderQL();
    const toggle = (await screen.findByTestId("quick-log-snapshot-toggle")) as HTMLButtonElement;
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("false"));
    const payload = await savePayload();
    const details = (payload.p_details ?? null) as Record<string, unknown> | null;
    expect(details == null || !("sensor" in details)).toBe(true);
    expect(details == null || !("sensor_context" in details)).toBe(true);
  });

  it("a 40-minute live snapshot attaches and is not labelled Live", async () => {
    snapState.snapshot = snap({
      captured_at: minutesAgo(40),
      age_minutes: 40,
      freshness: "stale",
      status: "stale",
      badge_label: "Stale • as of 40m ago • source: live",
    });
    renderQL();
    const toggle = (await screen.findByTestId("quick-log-snapshot-toggle")) as HTMLButtonElement;
    expect(toggle.disabled).toBe(false);
    expect(toggle.getAttribute("data-snapshot-attachable")).toBe("true");
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));
    expect(screen.getByTestId("quick-log-truth-copy").textContent).toBe(
      QUICK_LOG_IN_WINDOW_ATTACH_COPY,
    );
    expect(screen.getByTestId("quicklog-sensor-snapshot-window-copy").textContent).toBe(
      QUICK_LOG_IN_WINDOW_ATTACH_COPY,
    );
    expect(screen.getByTestId("snapshot-trust-badge")).not.toHaveAttribute("data-badge", "live");
    const payload = await savePayload();
    const details = payload.p_details as {
      sensor?: { source?: string; status?: string; badge_label?: string };
    };
    expect(details.sensor?.source).toBe("live");
    expect(details.sensor?.status).toBe("stale");
    expect(details.sensor?.badge_label ?? "").not.toMatch(/^Live/);
  });

  it("a 90-minute manual snapshot says no recent reading and saves the marker", async () => {
    snapState.snapshot = snap({
      captured_at: minutesAgo(90),
      age_minutes: 90,
      source: "manual",
      freshness: "stale",
      status: "stale",
      badge_label: "Stale • as of 90m ago • source: manual",
    });
    renderQL();
    const toggle = (await screen.findByTestId("quick-log-snapshot-toggle")) as HTMLButtonElement;
    expect(toggle.getAttribute("data-snapshot-attachable")).toBe("false");
    expect(screen.getByTestId("quick-log-truth-copy").textContent).toBe(
      QUICK_LOG_NO_RECENT_READING_COPY,
    );
    expect(screen.getByTestId("quicklog-sensor-snapshot-window-copy").textContent).toBe(
      QUICK_LOG_NO_RECENT_READING_COPY,
    );
    const payload = await savePayload();
    const details = payload.p_details as { sensor?: unknown; sensor_context?: unknown };
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toEqual(QUICK_LOG_NO_RECENT_SENSOR_CONTEXT);
  });
});

describe("legacy builder attach wiring", () => {
  const base = {
    eventType: "observation",
    idempotencyKey: "quicklog-attach-wiring-key",
    noteWithHardware: "Leaves look fine",
    plantId: "11111111-1111-4111-8111-111111111111",
    plantTentId: "22222222-2222-4222-8222-222222222222",
    details: { ph: "", ec: "", runoff: "", nutrients: "", training: "", watering: "" },
  };

  it("writes the no-recent marker and omits details.sensor", () => {
    const r = buildLegacyQuickLogUnifiedPayload({
      ...base,
      sensorAttachPayload: null,
      noRecentSensorContext: QUICK_LOG_NO_RECENT_SENSOR_CONTEXT,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const details = r.payload.p_details as { sensor?: unknown; sensor_context?: unknown };
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toEqual(QUICK_LOG_NO_RECENT_SENSOR_CONTEXT);
  });

  it("writes details.sensor and omits the marker when a snapshot is passed", () => {
    const r = buildLegacyQuickLogUnifiedPayload({
      ...base,
      sensorAttachPayload: {
        sensor_snapshot_id: "s1",
        source: "live",
        status: "stale",
        badge_label: "Stale • as of 40m ago • source: live",
        captured_at: minutesAgo(40),
      } as never,
      noRecentSensorContext: QUICK_LOG_NO_RECENT_SENSOR_CONTEXT,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const details = r.payload.p_details as {
      sensor?: { source?: string };
      sensor_context?: unknown;
    };
    expect(details.sensor?.source).toBe("live");
    expect(details.sensor_context).toBeUndefined();
  });
});
