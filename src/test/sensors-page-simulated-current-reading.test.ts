import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Chainable fake Supabase query builder.
type Result = { data: unknown; error: unknown };
let nextResult: Result = { data: [], error: null };
let resultQueue: Result[] = [];
let orFilter: string | undefined;
// When set, the fake runs the query against these rows (newest first):
// `not ... in` exclusions, then the row limit, as PostgREST would.
let dataset: Array<Record<string, unknown>> | null = null;
let nots: Array<[string, string, string]> = [];
const calls: {
  table?: string;
  fromTables?: string[];
  filters: Array<[string, unknown]>;
  ordered?: string[];
  limited?: number;
  inserted?: unknown;
  single?: boolean;
} = { filters: [] };

function reset() {
  nextResult = { data: [], error: null };
  resultQueue = [];
  orFilter = undefined;
  dataset = null;
  nots = [];
  calls.table = undefined;
  calls.fromTables = [];
  calls.filters = [];
  calls.ordered = [];
  calls.limited = undefined;
  calls.inserted = undefined;
  calls.single = false;
}

function builder(): any {
  const b: any = {
    select: () => b,
    eq: (col: string, val: unknown) => {
      calls.filters.push([col, val]);
      return b;
    },
    or: (filter: string) => {
      orFilter = filter;
      return b;
    },
    not: (col: string, op: string, val: string) => {
      nots.push([col, op, val]);
      return b;
    },
    order: (col: string) => {
      calls.ordered ??= [];
      calls.ordered.push(col);
      return b;
    },
    limit: (n: number) => {
      calls.limited = n;
      return b;
    },
    maybeSingle: () => {
      calls.single = true;
      return Promise.resolve(nextResult);
    },
    insert: (row: unknown) => {
      calls.inserted = row;
      return Promise.resolve(nextResult);
    },
    then: (resolve: (r: Result) => unknown) => {
      if (dataset) {
        let rows = dataset;
        for (const [col, op, val] of nots) {
          if (op !== "in") continue;
          const excluded = new Set(val.replace(/^\(|\)$/g, "").split(","));
          // SQL `NOT IN` also drops NULLs.
          rows = rows.filter((r) => r[col] != null && !excluded.has(String(r[col])));
        }
        if (calls.limited !== undefined) rows = rows.slice(0, calls.limited);
        return Promise.resolve({ data: rows, error: null }).then(resolve);
      }
      return Promise.resolve(resultQueue.shift() ?? nextResult).then(resolve);
    },
  };
  return b;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      calls.fromTables ??= [];
      calls.fromTables.push(table);
      calls.table = table;
      return builder();
    },
  },
}));

import { fetchSensorReadings } from "@/lib/growRepo";
import {
  indexSensorReadingsByObservedMetric,
  readObservedSensorMetric,
} from "@/lib/sensorReadingSelectionRules";

/**
 * The Sensors page (and Coach) read tent rows through `fetchSensorReadings`.
 * Sensors.tsx picks each metric card's current value from the newest row
 * that observed it (`readingsByMetric[m.key][0]`), whatever its source, so a
 * simulated row newer than a real capture took the card, showed as Invalid
 * and hid the real reading. The read now applies the tent page's
 * current-state source rule (#3196 / #3200), the same trust list the
 * Dashboard and plant page use (#3171), before rows are grouped.
 */

const TENT_UUID = "11111111-1111-4111-8111-111111111111";
const USER_UUID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

let seq = 0;
function row(over: Record<string, unknown>) {
  seq += 1;
  const at = (over.captured_at as string) ?? "2026-12-04T21:50:00.000Z";
  return {
    id: `cccccccc-cccc-4ccc-8ccc-${String(seq).padStart(12, "0")}`,
    user_id: USER_UUID,
    tent_id: TENT_UUID,
    metric: "temperature_c",
    value: 24,
    source: "live",
    quality: "ok",
    ts: at,
    created_at: at,
    captured_at: at,
    device_id: null,
    raw_payload: null,
    correction_valid: true,
    ...over,
  };
}

const NOW = new Date("2026-12-04T22:00:00.000Z");

beforeEach(() => {
  reset();
  seq = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

async function temperatureCard() {
  const readings = await fetchSensorReadings(TENT_UUID);
  const latest = indexSensorReadingsByObservedMetric(readings).temp[0] ?? null;
  return { readings, latest, value: readObservedSensorMetric(latest, "temp") };
}

describe("Sensors page current reading never comes from a simulated row", () => {
  it("keeps the older live capture on the card when a newer sim row exists", async () => {
    nextResult = {
      data: [
        row({ source: "sim", value: 30, captured_at: "2026-12-04T21:58:00.000Z" }),
        row({ source: "live", value: 24, captured_at: "2026-12-04T21:50:00.000Z" }),
      ],
      error: null,
    };
    const { latest, value } = await temperatureCard();
    expect(value).toBe(24);
    expect(latest?.source).toBe("live");
  });

  it("drops demo and unknown-source rows the same way", async () => {
    nextResult = {
      data: [
        row({ source: "demo", value: 31, captured_at: "2026-12-04T21:59:00.000Z" }),
        row({ source: "mystery", value: 32, captured_at: "2026-12-04T21:57:00.000Z" }),
        row({ source: "csv", value: 22, captured_at: "2026-12-04T21:40:00.000Z" }),
      ],
      error: null,
    };
    const { latest, value } = await temperatureCard();
    expect(value).toBe(22);
    expect(latest?.source).toBe("csv");
  });

  it("does not let a sim row at the same instant downgrade a live capture", async () => {
    const at = "2026-12-04T21:55:00.000Z";
    nextResult = {
      data: [
        row({ source: "sim", metric: "humidity_pct", value: 20, captured_at: at }),
        row({ source: "live", value: 24, captured_at: at }),
      ],
      error: null,
    };
    const { readings, latest } = await temperatureCard();
    expect(readings).toHaveLength(1);
    expect(latest?.source).toBe("live");
    expect(readObservedSensorMetric(latest, "rh")).toBeNull();
  });

  it("keeps a stored invalid source and a quality-flagged capture, still labeled", async () => {
    nextResult = {
      data: [
        row({ source: "invalid", value: 99, captured_at: "2026-12-04T21:59:00.000Z" }),
        row({
          source: "live",
          quality: "degraded",
          value: 25,
          captured_at: "2026-12-04T21:58:00.000Z",
        }),
      ],
      error: null,
    };
    const { readings } = await temperatureCard();
    expect(readings.map((r) => [r.source, r.status])).toEqual([
      ["invalid", "invalid"],
      ["live", "needs_review"],
    ]);
  });

  it("leaves a tent with only simulated rows with no current reading", async () => {
    nextResult = {
      data: [row({ source: "sim", value: 30, captured_at: "2026-12-04T21:58:00.000Z" })],
      error: null,
    };
    const { readings, latest } = await temperatureCard();
    expect(readings).toEqual([]);
    expect(latest).toBeNull();
  });

  it("excludes sim and demo rows in the query, before the 2,000-row limit", async () => {
    // 2,000 sim rows newer than the tent's last live capture: a source filter
    // applied only after the limit would see none of the live row.
    const base = Date.parse("2026-12-04T21:59:59.000Z");
    const sims = Array.from({ length: 2000 }, (_, i) =>
      row({
        source: i % 2 === 0 ? "sim" : "demo",
        value: 30,
        captured_at: new Date(base - i * 1000).toISOString(),
      }),
    );
    dataset = [
      ...sims,
      row({ source: "live", value: 24, captured_at: "2026-12-04T21:00:00.000Z" }),
    ];
    const { latest, value } = await temperatureCard();
    expect(nots).toEqual([["source", "in", "(sim,demo)"]]);
    expect(calls.limited).toBe(2000);
    expect(latest?.source).toBe("live");
    expect(value).toBe(24);
  });
});
