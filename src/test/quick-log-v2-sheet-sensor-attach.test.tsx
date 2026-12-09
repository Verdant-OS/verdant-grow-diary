/**
 * Quick Log V2 sheet: the tent's reading on a new Note save (#3230 wiring).
 * Mounted sheet, modeled RPC, and a controlled tent sensor loader. Synthetic
 * fixtures only. Removing the sheet's `snapshotAttach` block turns this red.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import {
  EMPTY_SENSOR_SNAPSHOT,
  buildSensorSnapshot,
  type RawSensorRow,
  type SensorSnapshot,
} from "@/lib/latestSensorSnapshotRules";
import { QUICK_LOG_NO_RECENT_SENSOR_CONTEXT } from "@/lib/quickLogSnapshotAttachWindowRules";
import type { QuickLogV2SavePayload } from "@/lib/quickLogV2SavePayload";
import type { LatestTentSensorSnapshotState } from "@/lib/sensor";
import { clearTemperatureUnitPreference } from "@/lib/temperatureUnitPreference";
import {
  clearLocalStorageForTest,
  setLocalStorageItemForTest,
} from "./helpers/localStorageTestHelper";

vi.setConfig({ testTimeout: 15_000 });

const rpcMock = vi.fn();
const wateringWriterMock = vi.fn();
const toastSuccess = vi.fn();

const OWNER = "11111111-1111-4111-8111-111111111111";
const GROW = "66666666-6666-4666-8666-666666666666";
const TENT = "55555555-5555-4555-8555-555555555555";
const PLANT = "33333333-3333-4333-8333-333333333333";
const EVENT_ID = "77777777-7777-4777-8777-000000000031";
const NOTE = "Synthetic V2 sensor attach note";

const sensorLoader = vi.hoisted(() => ({
  state: null as unknown,
  tentIds: [] as Array<string | null | undefined>,
}));

vi.mock("@/lib/sensor", async (importActual) => {
  const actual = await importActual<typeof import("@/lib/sensor")>();
  const useLatestTentSensorSnapshot = (tentId: string | null | undefined) => {
    sensorLoader.tentIds.push(tentId);
    return sensorLoader.state as LatestTentSensorSnapshotState;
  };
  return { ...actual, useLatestTentSensorSnapshot, default: useLatestTentSensorSnapshot };
});

function readback(table: string) {
  const args = rpcMock.mock.calls.at(-1)?.[1] as QuickLogV2SavePayload | undefined;
  if (table !== "grow_events" || !args) return { data: null, error: null };
  return {
    data: {
      id: EVENT_ID,
      event_type: "observation",
      source: "manual",
      is_deleted: false,
      note: args.p_note,
      grow_id: GROW,
      plant_id: args.p_target_type === "plant" ? args.p_target_id : null,
      tent_id: TENT,
    },
    error: null,
  };
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    storage: {
      from: () => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        remove: vi.fn().mockResolvedValue({ error: null }),
      }),
    },
    from: (table: string) => {
      const chain = {
        abortSignal() {
          return chain;
        },
        maybeSingle: async () => readback(table),
      };
      return {
        select: () => ({ eq: () => chain }),
        insert: vi.fn().mockResolvedValue({ data: null, error: null }),
      };
    },
  },
}));
vi.mock("@/lib/writeQuickLogWateringTypedEvent", () => ({
  writeQuickLogWateringTypedEvent: (...args: unknown[]) => wateringWriterMock(...args),
}));
vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "11111111-1111-4111-8111-111111111111" } }),
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    isLoading: false,
    isError: false,
    data: [
      {
        id: "33333333-3333-4333-8333-333333333333",
        name: "Plant A",
        tent_id: "55555555-5555-4555-8555-555555555555",
        grow_id: "66666666-6666-4666-8666-666666666666",
        stage: "veg",
      },
    ],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({
    data: [
      {
        id: "55555555-5555-4555-8555-555555555555",
        name: "Tent A",
        grow_id: "66666666-6666-4666-8666-666666666666",
        stage: "flower",
      },
    ],
  }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({ grows: [{ id: "66666666-6666-4666-8666-666666666666", name: "Grow A" }] }),
}));
vi.mock("@/hooks/useRecentFeedingsForDefaults", () => ({
  useRecentFeedingsForDefaults: () => ({ data: [] }),
}));
vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", () => ({
  useRecentWateringsForVolumeDefaults: () => ({ data: [] }),
}));
vi.mock("@/lib/quickLogSuccessTelemetry", () => ({
  trackQuickLogSuccess: vi.fn(),
}));
vi.mock("@/lib/timelineAnchorNavigation", () => ({
  navigateToTimelineAnchor: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: vi.fn(),
    message: vi.fn(),
  },
}));

function rowsMinutesAgo(minutesAgo: number, source = "live"): RawSensorRow[] {
  const at = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  const common = { tent_id: TENT, source, captured_at: at, ts: at, created_at: at };
  return [
    { id: "t", metric: "temperature_c", value: 24, ...common },
    { id: "h", metric: "humidity_pct", value: 60, ...common },
    { id: "v", metric: "vpd_kpa", value: 1.2, ...common },
  ];
}

function setLoader(status: LatestTentSensorSnapshotState["status"], snapshot: SensorSnapshot) {
  sensorLoader.state = { status, snapshot, lastUpdatedAt: Date.now() };
}

function readingMinutesAgo(minutesAgo: number): SensorSnapshot {
  return buildSensorSnapshot(rowsMinutesAgo(minutesAgo), { tentId: TENT });
}

function modelOkReply() {
  rpcMock.mockImplementation(async (fn: string) => {
    expect(fn).toBe("quicklog_save_manual");
    return { data: { ok: true, grow_event_id: EVENT_ID, reused: false }, error: null };
  });
}

function renderSheet() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet
        open
        onOpenChange={vi.fn()}
        defaultTargetKey={`plant:${PLANT}`}
        defaultAction="note"
      />
    </QueryClientProvider>,
  );
}

async function saveNote(): Promise<Record<string, unknown>> {
  fireEvent.change(screen.getByLabelText("Note (optional)"), { target: { value: NOTE } });
  fireEvent.click(screen.getByTestId("qlv2-save"));
  await waitFor(() => expect(rpcMock).toHaveBeenCalledTimes(1));
  const payload = rpcMock.mock.calls[0][1] as QuickLogV2SavePayload;
  expect(payload.p_note).toBe(NOTE);
  return (payload.p_details ?? {}) as Record<string, unknown>;
}

const originalLocks = Object.getOwnPropertyDescriptor(window.navigator, "locks");

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  clearLocalStorageForTest();
  setLocalStorageItemForTest("verdant:waterVolumeEntryUnit", "ml");
  clearTemperatureUnitPreference();
  sensorLoader.tentIds = [];
  setLoader("ready", readingMinutesAgo(5));
  rpcMock.mockReset();
  modelOkReply();
  wateringWriterMock
    .mockReset()
    .mockResolvedValue({ ok: true, eventId: "water-event-1", reused: false });
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
  let tail: Promise<unknown> = Promise.resolve();
  Object.defineProperty(window.navigator, "locks", {
    configurable: true,
    value: {
      request: (_name: string, _options: unknown, callback: () => unknown) => {
        const turn = tail.then(callback);
        tail = turn.then(
          () => undefined,
          () => undefined,
        );
        return turn;
      },
    },
  });
});

afterEach(() => {
  if (originalLocks) Object.defineProperty(window.navigator, "locks", originalLocks);
  else Reflect.deleteProperty(window.navigator, "locks");
});

describe("V2 Note save carries the tent's reading (mounted sheet)", () => {
  it("reads the selected target's tent while the sheet is open", () => {
    renderSheet();
    expect(sensorLoader.tentIds).toContain(TENT);
  });

  it("attaches a recent reading as details.sensor, with its own capture time", async () => {
    const reading = readingMinutesAgo(5);
    setLoader("ready", reading);
    renderSheet();
    const details = await saveNote();
    const sensor = details.sensor as Record<string, unknown> | undefined;
    expect(sensor).toBeDefined();
    expect(sensor?.captured_at).toBe(reading.captured_at);
    expect(sensor?.tent_id).toBe(TENT);
    expect((sensor?.metrics as Record<string, unknown>).humidity_pct).toBe(60);
    expect(details.sensor_context).toBeUndefined();
  });

  it("writes the no-recent marker when the tent's latest reading is older than 60 minutes", async () => {
    setLoader("ready", readingMinutesAgo(120));
    renderSheet();
    const details = await saveNote();
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toEqual(QUICK_LOG_NO_RECENT_SENSOR_CONTEXT);
  });

  it("writes neither when the grower typed a reading on the sheet", async () => {
    renderSheet();
    const temp = document.getElementById("qlv2-temp");
    if (!temp) throw new Error("expected the temperature field");
    fireEvent.change(temp, { target: { value: "75" } });
    const details = await saveNote();
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toBeUndefined();
  });

  it("writes neither while the tent's reading is still loading", async () => {
    setLoader("loading", readingMinutesAgo(5));
    renderSheet();
    const details = await saveNote();
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toBeUndefined();
  });

  it("writes neither when the tent has no reading", async () => {
    setLoader("empty", { ...EMPTY_SENSOR_SNAPSHOT, tent_id: TENT });
    renderSheet();
    const details = await saveNote();
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toBeUndefined();
  });

  it("never attaches the tent's reading to a Water save", async () => {
    const reading = readingMinutesAgo(5);
    setLoader("ready", reading);
    renderSheet();
    fireEvent.click(screen.getByRole("button", { name: "Water" }));
    fireEvent.change(screen.getByLabelText("Volume (ml)"), { target: { value: "500" } });
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(wateringWriterMock).toHaveBeenCalledTimes(1));
    const written = JSON.stringify(wateringWriterMock.mock.calls[0][0]);
    expect(written).not.toContain("no_recent_sensor_data");
    expect(written).not.toContain(String(reading.captured_at));
    expect(written).not.toContain('"sensor"');
    expect(rpcMock).not.toHaveBeenCalled();
  });
});
