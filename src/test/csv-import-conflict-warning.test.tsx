/**
 * A sensor CSV whose readings clash with saved readings, or with each other,
 * warns before Confirm and never finishes as "duplicate" or "already exist".
 *
 * Mounted through the real launcher, modal, parser and persistence, with a
 * fake table. All serials and sensor ids are synthetic.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

type Row = Record<string, unknown> & { raw_payload?: Record<string, unknown> };
type Call = { columns: string; filters: Record<string, unknown> };

const db = vi.hoisted(() => ({
  rows: [] as unknown[],
  calls: [] as unknown[],
  inserted: [] as unknown[][],
  compare: "ok" as "ok" | "fail" | "hang",
  /** When set, the comparison waits for this. */
  gate: null as null | Promise<void>,
  /** Runs just before the import's own duplicate check. */
  beforeDedupe: null as null | (() => void),
  /** Runs just before an insert reaches the table. */
  beforeInsert: null as null | (() => void),
  loseNextReply: false,
  failDeviceCheck: false,
  /** When set, the device check waits for this. */
  deviceGate: null as null | Promise<void>,
}));
const toast = vi.hoisted(() => vi.fn());

vi.mock("@/lib/funnelAnalytics", () => ({ trackFunnelEvent: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ toast, useToast: () => ({ toast }) }));
vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "u-1" }, session: null, loading: false, signOut: vi.fn() }),
}));
vi.mock("@/integrations/supabase/client", () => {
  const rawRow = (r: Row) => (r.raw_payload?.raw_row ?? {}) as Record<string, string>;
  const project = (columns: string, r: Row) =>
    columns.includes("value")
      ? {
          metric: r.metric,
          captured_at: r.captured_at,
          value: r.value,
          row_serial: rawRow(r).deviceSerialnum ?? null,
          row_sensor: rawRow(r).sensorId ?? null,
          device_serial: r.raw_payload?.device_serial ?? null,
          sensor_id: r.raw_payload?.sensor_id ?? null,
        }
      : r;
  return {
    supabase: {
      from: () => ({
        select: (columns: string) => {
          const filters: Record<string, unknown> = {};
          let window: [number, number] = [0, Infinity];
          const isCompare = columns.includes("value");
          const isDedupe = !isCompare && columns !== "raw_payload";
          const settle = () => {
            (db.calls as Call[]).push({ columns, filters });
            if (isCompare && db.compare === "hang") return new Promise(() => {});
            if (isCompare && db.compare === "fail") {
              return Promise.resolve({ data: null, error: { message: "timeout" }, count: null });
            }
            if (columns === "raw_payload" && db.failDeviceCheck) {
              return Promise.resolve({ data: null, error: { message: "timeout" }, count: null });
            }
            if (columns === "raw_payload" && db.deviceGate) return db.deviceGate.then(answer);
            if (isDedupe) db.beforeDedupe?.();
            if (isCompare && db.gate) return db.gate.then(answer);
            return answer();
          };
          const answer = () => {
            const keep = (r: Row) =>
              Object.entries(filters).every(([k, want]) =>
                Array.isArray(want) ? want.includes(r[k]) : r[k] === want,
              );
            const all = (db.rows as Row[]).filter(keep).map((r) => project(columns, r));
            return Promise.resolve({
              data: all.slice(window[0], window[1] + 1),
              error: null,
              count: all.length,
            });
          };
          const chain: Record<string, unknown> = {
            eq: (k: string, v: unknown) => ((filters[k] = v), chain),
            in: (k: string, v: unknown[]) => ((filters[k] = v), chain),
            // The device probes' own filters have their own test; here every saved row answers.
            or: () => chain,
            gte: () => chain,
            lte: () => chain,
            order: () => chain,
            range: (a: number, b: number) => ((window = [a, b]), chain),
            limit: () => settle(),
            then: (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) =>
              settle().then(ok, no),
          };
          return chain;
        },
        insert: (rows: Row[]) => {
          db.inserted.push(rows);
          db.beforeInsert?.();
          // Like the real unique index: one clash refuses the whole batch.
          const keyOf = (r: Row) => [r.tent_id, r.source, r.metric, r.captured_at].join("|");
          const taken = new Set((db.rows as Row[]).map(keyOf));
          const refused = rows.some((r) => taken.has(keyOf(r)));
          if (!refused) db.rows.push(...rows);
          if (db.loseNextReply) {
            db.loseNextReply = false;
            return Promise.resolve({ error: { message: "Failed to fetch" } });
          }
          return Promise.resolve({
            error: refused
              ? {
                  code: "23505",
                  message: 'violates unique constraint "sensor_readings_dedupe_uidx"',
                }
              : null,
          });
        },
      }),
      rpc: () => Promise.resolve({ data: { ok: true }, error: null }),
    },
  };
});

import { MemoryRouter } from "@/lib/react-router-compat";
import EnvironmentCsvImportLauncher from "@/components/EnvironmentCsvImportLauncher";
import { buildSensorReadingInserts } from "@/lib/environmentCsvImportPersistence";
import { parseEnvironmentCSVText } from "@/lib/csvParser";

// A busy CI machine can take over the default 1 s to work through a whole import.
configure({ asyncUtilTimeout: 4_000 });

const PROBE_HEADER =
  "deviceSerialnum,roomId,sensorId,Timestamp,temperature_soil(°C),humidity_soil,ec_soil";
const probeRow = (sensor: string, minute: number, moisture: number) =>
  `SYNTHETIC-CTRL,10000,${sensor},2026-06-01T12:0${minute}:00Z,24.5,${moisture},0.7`;
const probeFile = (...rows: string[]) => [PROBE_HEADER, ...rows].join("\n");
const CONTROLLER_HEADER = "deviceSerialnum,Timestamp,temperature_soil(°C),humidity_soil,ec_soil";
const controllerFile = (moisture: number) =>
  [CONTROLLER_HEADER, `SYNTHETIC-CTRL,2026-06-01T12:00:00Z,24.5,${moisture},0.7`].join("\n");

const PROBE_A = probeFile(
  probeRow("SYNTHETIC-PROBE-A", 0, 60),
  probeRow("SYNTHETIC-PROBE-A", 5, 61),
);
const PROBE_B = probeFile(
  probeRow("SYNTHETIC-PROBE-B", 0, 70),
  probeRow("SYNTHETIC-PROBE-B", 5, 71),
);

const SCOPE = { user_id: "u-1", grow_id: "g1", tent_id: "t1" };
function save(csv: string, tentId = "t1") {
  db.rows.push(
    ...buildSensorReadingInserts(parseEnvironmentCSVText(csv).validRows, {
      ...SCOPE,
      tent_id: tentId,
    }),
  );
}

function choose(csv: string) {
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <EnvironmentCsvImportLauncher growId="g1" tentId="t1" testIdPrefix="x" />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByTestId("x-button"));
  const input = screen.getByTestId("csv-import-file-input");
  Object.defineProperty(input, "files", {
    value: [new File([csv], "e.csv", { type: "text/csv" })],
  });
  fireEvent.change(input);
}
const confirm = () => screen.getByTestId("csv-import-confirm") as HTMLButtonElement;
/** The device check turns Confirm off just after the preview appears, so look twice. */
async function confirmReady() {
  await waitFor(() => expect(confirm().disabled).toBe(false));
  await act(async () => {});
  await waitFor(() => expect(confirm().disabled).toBe(false));
}
async function confirmImport() {
  await confirmReady();
  fireEvent.click(confirm());
  return (await screen.findByTestId("csv-import-done")).textContent ?? "";
}
const toastText = () => String(toast.mock.calls.at(-1)?.[0]?.description ?? "");
const warning = () => screen.findByTestId("csv-import-conflict-warning");
const calls = () => db.calls as Call[];

beforeEach(() => {
  db.rows = [];
  db.calls = [];
  db.inserted = [];
  db.compare = "ok";
  db.gate = null;
  db.beforeDedupe = null;
  db.beforeInsert = null;
  db.loseNextReply = false;
  db.failDeviceCheck = false;
  db.deviceGate = null;
  toast.mockReset();
});

describe("conflicts with saved readings", () => {
  it("warns before Confirm, keeps the saved readings, and never calls them duplicates", async () => {
    save(PROBE_A);
    const before = JSON.stringify(db.rows);
    choose(PROBE_B);
    expect((await warning()).textContent).toContain(
      "6 readings in this file have a different value or probe than the reading you already saved",
    );
    expect(db.inserted).toEqual([]);

    const done = await confirmImport();
    expect(done).toContain(
      "Kept your existing readings. 6 new readings had a different value or probe and were not saved.",
    );
    for (const text of [done, toastText()]) expect(text).not.toMatch(/duplicate|already exist/i);
    expect(JSON.stringify(db.rows)).toBe(before);
  });

  it("still imports the readings that don't clash", async () => {
    save(probeFile(probeRow("SYNTHETIC-PROBE-A", 0, 60)));
    choose(PROBE_B);
    await warning();
    const done = await confirmImport();
    expect(done).toContain("Imported 3 CSV reading(s).");
    expect(done).toContain("3 new readings had a different value or probe");
    expect(db.rows).toHaveLength(6);
  });

  it("warns when the controller's soil reading meets a single probe's equal value", async () => {
    save(controllerFile(60));
    choose(probeFile(probeRow("SYNTHETIC-PROBE-A", 0, 60)));
    expect((await warning()).textContent).toContain("3 readings in this file");
  });

  it("keeps a true re-import as duplicates, with no warning", async () => {
    save(PROBE_A);
    choose(PROBE_A);
    await confirmReady();
    const done = await confirmImport();
    expect(screen.queryByTestId("csv-import-conflict-warning")).toBeNull();
    expect(done).toContain("No new readings imported. These readings already exist in Verdant.");
  });

  it("ignores another tent's readings", async () => {
    save(PROBE_A, "t2");
    choose(PROBE_B);
    expect(await confirmImport()).toContain("Imported 6 CSV reading(s).");
    expect(screen.queryByTestId("csv-import-conflict-warning")).toBeNull();
  });
});

describe("conflicts inside one file", () => {
  const TWO_PROBES = probeFile(
    probeRow("SYNTHETIC-PROBE-A", 0, 60),
    probeRow("SYNTHETIC-PROBE-B", 0, 70),
  );

  it("warns, says which reading is kept, and counts the rest as conflicts", async () => {
    choose(TWO_PROBES);
    const text = (await warning()).textContent;
    expect(text).toContain("3 readings in this file have a different value or probe");
    expect(text).toContain("Verdant keeps the first one in the file.");
    const done = await confirmImport();
    expect(done).toContain("Imported 3 CSV reading(s).");
    expect(done).toContain("Kept the first reading for each time in this file. 3 later readings");
    for (const t of [done, toastText()]) expect(t).not.toMatch(/duplicate|already exist/i);
    expect((db.rows as Row[]).find((r) => r.metric === "soil_moisture_pct")?.value).toBe(60);
  });

  it("still calls an identical repeated row a duplicate", async () => {
    const row = probeRow("SYNTHETIC-PROBE-A", 0, 60);
    choose(probeFile(row, row));
    expect(await confirmImport()).toContain("Skipped 3 duplicate reading(s)");
    expect(screen.queryByTestId("csv-import-conflict-warning")).toBeNull();
  });
});

describe("when the comparison is not available", () => {
  it("does not block Confirm and says the readings could not be compared", async () => {
    save(PROBE_A);
    db.compare = "fail";
    choose(PROBE_B);
    await waitFor(() =>
      expect(screen.getByTestId("csv-import-comparison-status").textContent).toContain(
        "Could not compare this file",
      ),
    );
    const done = await confirmImport();
    expect(done).toContain("6 readings could not be compared");
    for (const t of [done, toastText()]) expect(t).not.toMatch(/duplicate|already exist/i);
  });

  it("gives up on a read that never answers, then reports the same thing", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      save(PROBE_A);
      db.compare = "hang";
      choose(PROBE_B);
      await waitFor(() =>
        expect(screen.getByTestId("csv-import-comparison-status").textContent).toContain(
          "Comparing this file",
        ),
      );
      await vi.advanceTimersByTimeAsync(15_000);
      const done = await confirmImport();
      expect(done).toContain("could not be compared");
      expect(done).not.toMatch(/duplicate|already exist/i);
    } finally {
      vi.useRealTimers();
    }
  });

  it("calls a clash that appears only after Confirm uncompared", async () => {
    choose(PROBE_B);
    await confirmReady();
    await waitFor(() => expect(calls().some((c) => c.columns.includes("value"))).toBe(true));
    await waitFor(() => expect(screen.queryByTestId("csv-import-comparison-status")).toBeNull());
    db.beforeDedupe = () => {
      db.beforeDedupe = null;
      save(PROBE_A);
    };
    const done = await confirmImport();
    expect(done).toContain("6 readings could not be compared");
    expect(done).not.toMatch(/duplicate|already exist/i);
  });

  it("finds its own readings again when a lost reply is retried", async () => {
    db.loseNextReply = true;
    choose(PROBE_A);
    await confirmReady();
    fireEvent.click(confirm());
    fireEvent.click(await screen.findByTestId("csv-import-retry"));
    const done = (await screen.findByTestId("csv-import-done")).textContent ?? "";
    expect(done).toContain("already exist in Verdant");
    expect(done).not.toMatch(/different value|could not be compared/);
  });
});

describe("when an insert's reply is lost", () => {
  /** Another import saves probe B's first row after the duplicate check, so this batch is refused. */
  async function loseReplyToAnotherImport() {
    db.loseNextReply = true;
    db.beforeInsert = () => {
      db.beforeInsert = null;
      save(probeFile(probeRow("SYNTHETIC-PROBE-B", 0, 70)));
    };
    choose(PROBE_A);
    await confirmReady();
    fireEvent.click(confirm());
    return screen.findByTestId("csv-import-retry");
  }
  const finish = async () => (await screen.findByTestId("csv-import-done")).textContent ?? "";

  it("shows another import's different readings as conflicts on retry", async () => {
    fireEvent.click(await loseReplyToAnotherImport());
    const done = await finish();
    expect(done).toContain("Imported 3 CSV reading(s).");
    expect(done).toContain(
      "Kept your existing readings. 3 new readings had a different value or probe and were not saved.",
    );
    for (const t of [done, toastText()]) expect(t).not.toMatch(/duplicate|already exist/i);
    const moisture = (db.rows as Row[]).filter((r) => r.metric === "soil_moisture_pct");
    expect(moisture.map((r) => r.value)).toEqual([70, 61]);
  });

  it("says they could not be compared when the saved readings can't be read again", async () => {
    const retry = await loseReplyToAnotherImport();
    db.compare = "fail";
    fireEvent.click(retry);
    const done = await finish();
    expect(done).toContain("Imported 3 CSV reading(s).");
    expect(done).toContain("3 readings could not be compared");
    for (const t of [done, toastText()]) expect(t).not.toMatch(/duplicate|already exist/i);
  });

  it("counts only the batches that were answered as its own", async () => {
    // 200 rows of 3 readings: a batch of 500 that is answered, then one of 100 that isn't.
    const start = Date.parse("2026-06-01T00:00:00Z");
    const rows = Array.from({ length: 200 }, (_, i) =>
      probeRow("SYNTHETIC-PROBE-A", 0, 60).replace(
        "2026-06-01T12:00:00Z",
        new Date(start + i * 60_000).toISOString(),
      ),
    );
    db.beforeInsert = () => {
      db.loseNextReply = db.inserted.length === 2;
    };
    choose(probeFile(...rows));
    await confirmReady();
    fireEvent.click(confirm());
    const retry = await screen.findByTestId("csv-import-retry");
    db.compare = "fail";
    db.calls = [];
    fireEvent.click(retry);
    const done = await finish();
    expect(done).toContain("100 readings could not be compared");
    expect(toastText()).toContain("Skipped 500 duplicate reading(s)");
    const reread = calls().find((c) => c.columns.includes("value"));
    expect(reread?.filters).toMatchObject({ tent_id: ["t1"], source: ["csv"] });
    expect(reread?.filters.captured_at).toHaveLength(34);
  });
});

describe("one clear message, and no hidden steps", () => {
  it("folds the device warning into the conflict warning", async () => {
    save(PROBE_A.replaceAll("SYNTHETIC-CTRL", "SYNTHETIC-OTHER"));
    choose(PROBE_B);
    await waitFor(async () =>
      expect((await warning()).textContent).toContain("from a different device, sensor or room"),
    );
    expect(screen.queryByTestId("csv-import-device-mismatch")).toBeNull();
    expect(screen.queryByTestId("csv-import-room-mismatch")).toBeNull();
  });

  const holdComparison = () => {
    let release = () => {};
    db.gate = new Promise<void>((resolve) => (release = resolve));
    return () => release();
  };

  it("shows a conflict first when Confirm was tapped before the comparison finished", async () => {
    const release = holdComparison();
    save(PROBE_A);
    choose(PROBE_B);
    await confirmReady();
    fireEvent.click(confirm());
    release();
    await warning();
    expect(screen.queryByTestId("csv-import-done")).toBeNull();
    expect(db.inserted).toEqual([]);
    expect(await confirmImport()).toContain("Kept your existing readings.");
  });

  it("goes ahead on that first tap when nothing conflicts", async () => {
    const release = holdComparison();
    choose(PROBE_B);
    await confirmReady();
    fireEvent.click(confirm());
    expect(db.inserted).toEqual([]);
    release();
    expect((await screen.findByTestId("csv-import-done")).textContent).toContain("Imported 6");
  });

  it("keeps a waiting tap when the device check is slower than the comparison", async () => {
    const release = holdComparison();
    let finishDeviceCheck = () => {};
    db.deviceGate = new Promise((resolve) => (finishDeviceCheck = resolve));
    // Tap as the preview first appears, before the device check has turned Confirm off.
    const observer = new MutationObserver(() => {
      const button = screen.queryByTestId("csv-import-confirm");
      if (!button) return;
      observer.disconnect();
      fireEvent.click(button);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    choose(PROBE_B);
    await screen.findByText(/Comparing this file/);
    release();
    await waitFor(() => expect(screen.queryByText(/Comparing this file/)).toBeNull());
    expect(db.inserted).toEqual([]);
    finishDeviceCheck();
    expect((await screen.findByTestId("csv-import-done")).textContent).toContain("Imported 6");
  });

  it("doesn't import after the grower cancels a waiting Confirm", async () => {
    const release = holdComparison();
    choose(PROBE_B);
    await confirmReady();
    fireEvent.click(confirm());
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    release();
    await db.gate;
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(db.inserted).toEqual([]);
  });
});

describe("when the same file is read in another time zone", () => {
  it("compares again instead of reusing the first zone's result", async () => {
    save(PROBE_A);
    choose(PROBE_B.replace(/T(12:0\d:00)Z/g, " $1"));
    const readIn = async (zone: string) => {
      const select = await screen.findByTestId("csv-import-time-zone-select");
      fireEvent.change(select, { target: { value: zone } });
      fireEvent.click(screen.getByTestId("csv-import-time-continue"));
    };
    await readIn("UTC");
    expect((await warning()).textContent).toContain("6 readings in this file");

    fireEvent.click(screen.getByTestId("csv-import-time-change"));
    await readIn("America/Chicago");
    await confirmReady();
    expect(screen.queryByTestId("csv-import-conflict-warning")).toBeNull();
    expect(await confirmImport()).toContain("Imported 6 CSV reading(s)");
  });
});

describe("the device check beside the comparison", () => {
  const device = () => screen.queryByTestId("csv-import-device-lookup")?.textContent;

  it("shows one progress line, then still says the device check failed", async () => {
    save(PROBE_A);
    db.failDeviceCheck = true;
    let open = () => {};
    db.gate = new Promise((resolve) => (open = resolve));
    choose(PROBE_B);
    const status = () => screen.queryByTestId("csv-import-comparison-status")?.textContent;
    await waitFor(() => expect(status()).toContain("Comparing this file"));
    expect(device()).toBeUndefined();
    open();
    await waitFor(() => expect(device()).toContain("Could not check prior devices"));
  });

  it("keeps that line when the comparison could not finish either", async () => {
    save(PROBE_A);
    db.failDeviceCheck = true;
    db.compare = "fail";
    choose(PROBE_B);
    expect(
      (await screen.findByText(/Could not compare this file/)).getAttribute("data-testid"),
    ).toBe("csv-import-comparison-status");
    await waitFor(() => expect(device()).toContain("Could not check prior devices"));
  });
});

describe("phone-size view", () => {
  it("keeps the warning readable: the app is dark without ever setting a dark class", async () => {
    save(PROBE_A);
    choose(PROBE_B);
    const classes = (await warning()).className.split(" ");
    expect(classes).toContain("text-amber-100");
    expect(classes.filter((name) => name.startsWith("dark:"))).toEqual([]);
  });

  it("lets a window taller than the screen scroll, so Confirm can be reached", () => {
    choose(PROBE_B);
    expect(screen.getByTestId("csv-import-modal").className).toMatch(/max-h-\[90vh\]/);
    expect(screen.getByTestId("csv-import-modal").className).toMatch(/overflow-y-auto/);
  });
});

describe("the new read", () => {
  it("is scoped to the tent, csv source, metrics and times, and never pulls raw_payload whole", async () => {
    choose(PROBE_B);
    await confirmImport();
    const compare = calls().filter((c) => c.columns.includes("value"));
    expect(compare).toHaveLength(1);
    expect(compare[0].filters).toEqual({
      tent_id: "t1",
      source: "csv",
      metric: ["ec", "soil_moisture_pct", "soil_temp_c"],
      captured_at: ["2026-06-01T12:00:00.000Z", "2026-06-01T12:05:00.000Z"],
    });
    for (const column of compare[0].columns.split(",")) {
      if (column.includes("raw_payload")) expect(column).toMatch(/->>[A-Za-z_]+$/);
    }
  });

  it("leaves the duplicate check's own columns alone", async () => {
    choose(PROBE_B);
    await confirmImport();
    const dedupe = calls().filter((c) => c.columns.startsWith("tent_id"));
    expect(dedupe.length).toBeGreaterThan(0);
    for (const call of dedupe) {
      expect(
        call.columns
          .split(",")
          .map((c) => c.trim())
          .sort(),
      ).toEqual(["captured_at", "metric", "source", "tent_id"]);
    }
  });
});

describe("controller soil label", () => {
  const LABEL = "Controller soil (may average multiple probes; not a single probe)";

  it("labels the controller export and stores its scope on soil readings", async () => {
    choose(controllerFile(60));
    expect((await screen.findByTestId("csv-import-soil-scope")).textContent).toBe(LABEL);
    await confirmImport();
    expect((db.rows as Row[]).map((r) => r.raw_payload?.soil_probe_scope)).toEqual(
      Array(3).fill("controller_level"),
    );
  });

  it("doesn't label a single probe's export", async () => {
    choose(probeFile(probeRow("SYNTHETIC-PROBE-A", 0, 60)));
    await confirmImport();
    expect(screen.queryByText(LABEL)).toBeNull();
    expect((db.rows as Row[])[0].raw_payload?.soil_probe_scope).toBe("single_probe");
  });

  it("stores no soil scope on air readings", async () => {
    choose(
      [
        "deviceSerialnum,Timestamp,temperature(°C),humidity,temperature_soil(°C),humidity_soil,ec_soil",
        "SYNTHETIC-CTRL,2026-06-01T12:00:00Z,25,60,24.5,60,0.7",
      ].join("\n"),
    );
    await confirmImport();
    const scopes = Object.fromEntries(
      (db.rows as Row[]).map((r) => [r.metric, r.raw_payload?.soil_probe_scope ?? null]),
    );
    expect(scopes).toMatchObject({
      temperature_c: null,
      humidity_pct: null,
      soil_temp_c: "controller_level",
      soil_moisture_pct: "controller_level",
      ec: "controller_level",
    });
  });
});
