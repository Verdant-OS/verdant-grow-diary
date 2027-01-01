/**
 * Design 1b, step 1: a soil reading typed in Quick Log on a plant, outside the
 * range the grower set, saves one alert that names that plant.
 */
import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AlertsAutoPersistForGrow from "@/components/AlertsAutoPersistForGrow";
import { EMPTY_SNAPSHOT } from "@/lib/sensorSnapshot";
import { formatAlertReasonForDisplay } from "@/lib/alertReasonDisplayRules";
import { deriveAlertWhyContext } from "@/lib/alertWhyContext";

type Row = Record<string, unknown>;

const io = vi.hoisted(() => ({
  alerts: [] as Record<string, unknown>[],
  list: vi.fn(),
  save: vi.fn(),
  update: vi.fn(),
  log: vi.fn(),
  rows: { data: [] as unknown[] | undefined, isError: false, isFetching: false },
  rowsHook: vi.fn(),
  targets: { status: "ok", targets: null as unknown, reload: () => {} },
}));

vi.mock("@/lib/alerts", () => ({
  listAlerts: (...args: unknown[]) => io.list(...args),
  saveAlert: (...args: unknown[]) => io.save(...args),
  logAlertEvent: (...args: unknown[]) => io.log(...args),
  updateOpenAlertContext: (...args: unknown[]) => io.update(...args),
}));
vi.mock("@/hooks/useGrowData", () => ({
  useGrowTents: () => ({
    data: [{ id: "tent-1", name: "Tent 1", stage: "veg" }],
    isError: false,
    isFetching: false,
  }),
}));
vi.mock("@/hooks/useAlertsLatestSensorSnapshot", () => ({
  useAlertsLatestSensorSnapshot: () => ({ status: "ok", snapshot: EMPTY_SNAPSHOT }),
}));
vi.mock("@/hooks/useGrowTargets", () => ({ useGrowTargets: () => io.targets }));
vi.mock("@/hooks/useTypedSubstrateReadingRows", () => ({
  useTypedSubstrateReadingRows: (...args: unknown[]) => {
    io.rowsHook(...args);
    return io.rows;
  },
}));

const PLANTS = [
  { id: "plant-swamp", name: "Swamp Vapor", tent_id: "tent-1", grow_id: "grow-1", stage: "veg" },
  { id: "plant-kush", name: "Kush", tent_id: "tent-1", grow_id: "grow-1", stage: "veg" },
];
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

function typed(id: string, values: Row, over: Row = {}): Row {
  return {
    id,
    tent_id: "tent-1",
    plant_id: "plant-swamp",
    entry_at: minutesAgo(2),
    details: { manual_sensor_snapshot: { source: "manual", ...values } },
    ...over,
  };
}

const view = (plants: typeof PLANTS | null = PLANTS) =>
  render(<AlertsAutoPersistForGrow growId="grow-1" stage="veg" plants={plants} />);
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 60))));
const saved = () => io.save.mock.calls.map(([payload]) => payload as Row);

beforeEach(() => {
  io.alerts = [];
  io.rows = { data: [], isError: false, isFetching: false };
  io.targets = { status: "ok", targets: { soil: { min: 30, max: 45 } }, reload: () => {} };
  io.rowsHook.mockReset();
  io.log.mockReset().mockResolvedValue({ id: "evt" });
  io.update.mockReset().mockResolvedValue(true);
  io.list
    .mockReset()
    .mockImplementation(async (q: { statuses: string[] }) =>
      io.alerts.filter((a) => q.statuses.includes(a.status as string)),
    );
  io.save.mockReset().mockImplementation(async (payload: Row) => {
    const id = `alert-${io.alerts.length + 1}`;
    io.alerts.push({
      plant_id: null,
      ...payload,
      id,
      status: "open",
      updated_at: new Date().toISOString(),
    });
    return { id };
  });
});

describe("typed soil reading alerts", () => {
  it("names the plant, the reading, the range and the source", async () => {
    io.rows.data = [typed("d1", { soil_moisture_pct: 19 })];
    view();
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(1));
    expect(saved()[0]).toMatchObject({
      grow_id: "grow-1",
      tent_id: "tent-1",
      plant_id: "plant-swamp",
      metric: "soil",
      severity: "warning",
      title: "Swamp Vapor: Soil water below target",
      reason:
        "Soil water is below the configured minimum. Observed 19% (configured target 30–45%). Check the pot. Source: Quick Log manual reading.",
      originating_timeline_events: [
        expect.objectContaining({ id: "d1", type: "diary_entry", source: "manual" }),
      ],
    });
    expect(saved()[0]).not.toHaveProperty("user_id");
  });

  it("still reads well on the alert's own page", async () => {
    io.targets.targets = { soil_temp: { min: 18, max: 24 } };
    io.rows.data = [typed("d1", { soil_temp_c: 28 })];
    view();
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(1));
    const [alert] = saved() as { metric: string; title: string; reason: string }[];
    expect(alert.title).toBe("Swamp Vapor: Soil temp above target");
    expect(formatAlertReasonForDisplay(alert.reason, { temperatureUnit: "fahrenheit" })).toContain(
      "Observed 82.4°F",
    );
    expect(deriveAlertWhyContext(alert).kind).toBe("configured");
  });

  it("saves nothing for an in-range reading", async () => {
    io.rows.data = [typed("d1", { soil_moisture_pct: 38 })];
    view();
    await settle();
    expect(io.save).not.toHaveBeenCalled();
  });

  it("names only the tent when the reading has no plant, or one it cannot confirm", async () => {
    for (const plant_id of [null, "another-growers-plant"]) {
      io.save.mockClear();
      io.alerts = [];
      io.rows.data = [typed("d1", { soil_moisture_pct: 19 }, { plant_id })];
      const { unmount } = view();
      await waitFor(() => expect(io.save).toHaveBeenCalledTimes(1));
      const [alert] = saved();
      expect(alert).toMatchObject({ tent_id: "tent-1", title: "Soil water below target" });
      expect(alert.plant_id ?? null).toBeNull();
      expect(alert.reason).not.toContain("Check the pot");
      await settle();
      unmount();
    }
  });

  it("gives two dry plants in one tent an alert each", async () => {
    io.rows.data = [
      typed("d1", { soil_moisture_pct: 19 }),
      typed("d2", { soil_moisture_pct: 22 }, { plant_id: "plant-kush" }),
    ];
    view();
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(2));
    expect(saved().map((a) => [a.plant_id, a.title])).toEqual(
      expect.arrayContaining([
        ["plant-swamp", "Swamp Vapor: Soil water below target"],
        ["plant-kush", "Kush: Soil water below target"],
      ]),
    );
    await settle();
    expect(io.save).toHaveBeenCalledTimes(2);
  });

  it("marks only the dry plant among two", async () => {
    io.rows.data = [
      typed("d1", { soil_moisture_pct: 19 }),
      typed("d2", { soil_moisture_pct: 38 }, { plant_id: "plant-kush" }),
    ];
    view();
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(1));
    await settle();
    expect(saved().map((a) => a.plant_id)).toEqual(["plant-swamp"]);
  });

  it("does not repeat an open alert for a second reading, even after a rename", async () => {
    io.rows.data = [typed("d1", { soil_moisture_pct: 19 })];
    const first = view();
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(1));
    await settle();
    first.unmount();
    io.rows = {
      ...io.rows,
      data: [
        typed("d2", { soil_moisture_pct: 18 }, { entry_at: minutesAgo(1) }),
        typed("d1", { soil_moisture_pct: 19 }),
      ],
    };
    for (const status of ["open", "acknowledged"]) {
      io.alerts[0].status = status;
      const again = view([{ ...PLANTS[0], name: "Above target" }, PLANTS[1]]);
      await settle();
      again.unmount();
    }
    expect(io.save).toHaveBeenCalledTimes(1);
  });

  it("keeps a plant alert and a tent alert out of each other's way", async () => {
    io.alerts = [
      {
        id: "tent-alert",
        grow_id: "grow-1",
        tent_id: "tent-1",
        plant_id: null,
        source: "environment_alerts",
        metric: "soil",
        title: "Soil water below target",
        reason:
          "Soil water is below the configured minimum. Observed 20% (configured target 10–15%).",
        status: "open",
      },
    ];
    io.rows.data = [typed("d1", { soil_moisture_pct: 19 })];
    view();
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(1));
    await settle();
    expect(saved()[0].plant_id).toBe("plant-swamp");
    expect(io.update).not.toHaveBeenCalled();
  });

  it("rewrites its own open alert, name kept, when the grower changes the range", async () => {
    io.rows.data = [typed("d1", { soil_moisture_pct: 19 })];
    const first = view();
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(1));
    await settle();
    first.unmount();
    io.targets = { ...io.targets, targets: { soil: { min: 25, max: 45 } } };
    view();
    await waitFor(() => expect(io.update).toHaveBeenCalledTimes(1));
    expect(io.update.mock.calls[0]).toEqual([
      "alert-1",
      expect.objectContaining({
        title: "Swamp Vapor: Soil water below target",
        reason: expect.stringContaining("configured target 25–45%"),
      }),
    ]);
    expect(io.save).toHaveBeenCalledTimes(1);
  });

  it("stays cleared until a typed reading has been back in range", async () => {
    io.rows.data = [typed("d1", { soil_moisture_pct: 19 }, { entry_at: minutesAgo(9) })];
    const first = view();
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(1));
    await settle();
    first.unmount();
    io.alerts[0].status = "dismissed";

    const stillDry = typed("d2", { soil_moisture_pct: 18 }, { entry_at: minutesAgo(6) });
    io.rows = { ...io.rows, data: [stillDry, ...(io.rows.data as Row[])] };
    const second = view();
    await settle();
    second.unmount();
    expect(io.save).toHaveBeenCalledTimes(1);

    io.rows = {
      ...io.rows,
      data: [
        typed("d4", { soil_moisture_pct: 20 }, { entry_at: minutesAgo(1) }),
        typed("d3", { soil_moisture_pct: 38 }, { entry_at: minutesAgo(4) }),
        ...(io.rows.data as Row[]),
      ],
    };
    view();
    await waitFor(() => expect(io.save).toHaveBeenCalledTimes(2));
  });

  it("saves nothing when the cleared alerts cannot be read", async () => {
    io.list.mockImplementation(async (q: { statuses: string[] }) => {
      if (q.statuses.includes("dismissed")) throw new Error("offline");
      return [];
    });
    io.rows.data = [typed("d1", { soil_moisture_pct: 19 })];
    view();
    await settle();
    expect(io.save).not.toHaveBeenCalled();
  });

  it("saves nothing for a stale, stuck or non-manual reading", async () => {
    io.rows.data = [
      typed("d1", { soil_moisture_pct: 19 }, { entry_at: minutesAgo(20) }),
      typed("d2", { soil_moisture_pct: 0 }, { plant_id: "plant-kush" }),
      typed("d3", { soil_moisture_pct: 19, source: "demo" }, { plant_id: null }),
    ];
    view();
    await settle();
    expect(io.save).not.toHaveBeenCalled();
  });

  it("waits for current readings, plants and ranges", async () => {
    io.rows = {
      data: [typed("d1", { soil_moisture_pct: 19 })],
      isError: false,
      isFetching: true,
    };
    const fetching = view();
    await settle();
    fetching.unmount();
    io.rows = { ...io.rows, isFetching: false, isError: true };
    const failed = view();
    await settle();
    failed.unmount();
    io.rows = { ...io.rows, isError: false };
    const noPlants = view(null);
    await settle();
    noPlants.unmount();
    io.targets = { ...io.targets, status: "loading" };
    view();
    await settle();
    expect(io.save).not.toHaveBeenCalled();
  });

  it("does not read typed soil rows for a grow with no soil range", async () => {
    io.targets.targets = { temp: { min: 18, max: 28 } };
    view();
    await settle();
    expect(io.rowsHook).not.toHaveBeenCalled();
  });
});
