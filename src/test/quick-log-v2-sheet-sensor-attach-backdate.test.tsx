/**
 * Quick Log V2 sheet: a backdated Note and the tent's reading (#3236
 * follow-up, Seat C P3-3). The pure rules are pinned in
 * quick-log-v2-sensor-context-backdate.test.ts; this file pins the sheet's
 * own wiring, that the rules are run against the Reading time the grower
 * picked (`logTime: occurredAt`) and not against the moment of saving.
 * If the sheet passed the save time instead, the first case would attach the
 * tent's newest reading to a note backdated three hours.
 *
 * Mounted sheet, modeled RPC, and a controlled tent sensor loader, set up the
 * same way as quick-log-v2-sheet-sensor-attach.test.tsx. Synthetic fixtures
 * only.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import {
  buildSensorSnapshot,
  type RawSensorRow,
  type SensorSnapshot,
} from "@/lib/latestSensorSnapshotRules";
import { QuickLogReadingTime } from "@/lib/quickLogReadingTime";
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

const GROW = "66666666-6666-4666-8666-666666666666";
const TENT = "55555555-5555-4555-8555-555555555555";
const PLANT = "33333333-3333-4333-8333-333333333333";
const EVENT_ID = "77777777-7777-4777-8777-000000000032";
const NOTE = "Synthetic V2 backdated sensor note";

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

const HOUR = 60 * 60_000;

/** Sets the sheet's Reading time to `msAgo` before now, in the runner's zone. */
function setReadingTime(msAgo: number): void {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const value = QuickLogReadingTime.toLocalInputValue(Date.now() - msAgo, zone);
  if (!value) throw new Error("expected a datetime-local value");
  fireEvent.change(screen.getByTestId("qlv2-reading-time"), { target: { value } });
}

function savedOccurredMsAgo(): number {
  const payload = rpcMock.mock.calls[0][1] as QuickLogV2SavePayload;
  if (typeof payload.p_occurred_at !== "string") throw new Error("expected p_occurred_at");
  return Date.now() - Date.parse(payload.p_occurred_at);
}

describe("a backdated V2 Note and the tent's reading (mounted sheet)", () => {
  it("writes neither when the tent's newest reading came hours after the note's time", async () => {
    setLoader("ready", readingMinutesAgo(5));
    renderSheet();
    setReadingTime(3 * HOUR);
    const details = await saveNote();
    // The note really was saved three hours back (minute precision).
    expect(savedOccurredMsAgo()).toBeGreaterThan(3 * HOUR - 60_000);
    expect(savedOccurredMsAgo()).toBeLessThan(3 * HOUR + 2 * 60_000);
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toBeUndefined();
  });

  it("still attaches a reading taken within 5 minutes after a slightly backdated note", async () => {
    // Note at about 8 minutes ago (minute precision: 8 to 9), reading 5 minutes ago,
    // so the reading is 3 to 4 minutes after the note and inside the window.
    const reading = readingMinutesAgo(5);
    setLoader("ready", reading);
    renderSheet();
    setReadingTime(8 * 60_000);
    const details = await saveNote();
    const sensor = details.sensor as Record<string, unknown> | undefined;
    expect(sensor?.captured_at).toBe(reading.captured_at);
    expect(details.sensor_context).toBeUndefined();
  });

  it("writes the no-recent marker when the newest reading is more than 60 minutes before the backdated note", async () => {
    // Note at about 3 hours ago, newest reading 5 hours ago: nothing newer exists,
    // so the tent had no reading in the hour before the note.
    setLoader("ready", readingMinutesAgo(5 * 60));
    renderSheet();
    setReadingTime(3 * HOUR);
    const details = await saveNote();
    expect(details.sensor).toBeUndefined();
    expect(details.sensor_context).toEqual(QUICK_LOG_NO_RECENT_SENSOR_CONTEXT);
  });
});
