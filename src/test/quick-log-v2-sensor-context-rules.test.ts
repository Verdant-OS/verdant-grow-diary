import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildSensorSnapshot, type RawSensorRow } from "@/lib/latestSensorSnapshotRules";
import { presentTimelineDiaryEntryDetails } from "@/lib/timelineDiaryEntryDetailPresentationRules";
import {
  QUICK_LOG_SENSOR_CONTEXT_VERSION,
  resolveQuickLogV2SensorContext,
  withQuickLogV2SensorContext,
  type ResolveQuickLogV2SensorContextInput,
} from "@/lib/quickLogV2SensorContextRules";

const NOW = new Date("2026-12-09T12:00:00.000Z");

function row(overrides: Partial<RawSensorRow> = {}): RawSensorRow {
  return {
    id: "row-temperature",
    tent_id: "tent-1",
    metric: "temperature_c",
    value: 24,
    source: "live",
    quality: "ok",
    captured_at: "2026-12-09T11:55:00.000Z",
    ts: "2026-12-09T11:55:00.000Z",
    created_at: "2026-12-09T11:55:00.000Z",
    raw_payload: null,
    ...overrides,
  };
}

function liveRows(capturedAt = "2026-12-09T11:55:00.000Z", source = "live"): RawSensorRow[] {
  const at = { captured_at: capturedAt, ts: capturedAt, created_at: capturedAt, source };
  return [
    row({ id: "t", metric: "temperature_c", value: 24, ...at }),
    row({ id: "h", metric: "humidity_pct", value: 60, ...at }),
    row({ id: "v", metric: "vpd_kpa", value: 1.2, ...at }),
  ];
}

function input(
  overrides: Partial<ResolveQuickLogV2SensorContextInput> = {},
): ResolveQuickLogV2SensorContextInput {
  return {
    tentId: "tent-1",
    loaderStatus: "ready",
    snapshot: buildSensorSnapshot(liveRows(), { tentId: "tent-1", now: NOW }),
    growerTypedReading: false,
    temperatureUnit: "celsius",
    now: NOW,
    ...overrides,
  };
}

describe("resolveQuickLogV2SensorContext", () => {
  it("attaches a fresh live reading and records its source and capture time", () => {
    const result = resolveQuickLogV2SensorContext(input());
    expect(result.sensor).not.toBeNull();
    expect(result.sensor?.captured_at).toBe("2026-12-09T11:55:00.000Z");
    expect(result.sensor?.metrics.vpd_kpa).toBe(1.2);
    expect(result.context).toEqual({
      version: QUICK_LOG_SENSOR_CONTEXT_VERSION,
      status: "attached",
      source: result.sensor?.source,
      captured_at: "2026-12-09T11:55:00.000Z",
      checked_at: NOW.toISOString(),
    });
  });

  it("keeps a missing metric null instead of inventing it", () => {
    const rows = liveRows().filter((r) => r.metric !== "vpd_kpa");
    const result = resolveQuickLogV2SensorContext(
      input({ snapshot: buildSensorSnapshot(rows, { tentId: "tent-1", now: NOW }) }),
    );
    expect(result.context.status).toBe("attached");
    expect(result.sensor?.metrics.vpd_kpa ?? null).toBeNull();
  });

  it("keeps a real zero reading as zero, with its warning, instead of dropping it", () => {
    const rows = [...liveRows(), row({ id: "s", metric: "soil_moisture_pct", value: 0 })];
    const result = resolveQuickLogV2SensorContext(
      input({ snapshot: buildSensorSnapshot(rows, { tentId: "tent-1", now: NOW }) }),
    );
    expect(result.context.status).toBe("attached");
    expect(result.sensor?.metrics.soil_moisture_pct).toBe(0);
    expect(result.sensor?.warnings.join(" ")).toMatch(/soil moisture/i);
  });

  it("refuses an implausible reading (0 °C air) as invalid rather than attaching it", () => {
    const rows = liveRows().map((r) => (r.metric === "temperature_c" ? { ...r, value: 0 } : r));
    const result = resolveQuickLogV2SensorContext(
      input({ snapshot: buildSensorSnapshot(rows, { tentId: "tent-1", now: NOW }) }),
    );
    expect(result.sensor).toBeNull();
    expect(result.context).toMatchObject({ status: "none", reason: "invalid" });
  });

  it("refuses a reading older than the canonical live window and says it is stale", () => {
    const old = buildSensorSnapshot(liveRows("2026-12-09T11:20:00.000Z"), {
      tentId: "tent-1",
      now: NOW,
    });
    const result = resolveQuickLogV2SensorContext(input({ snapshot: old }));
    expect(result.sensor).toBeNull();
    expect(result.context).toMatchObject({ status: "none", reason: "stale" });
  });

  it("re-grades freshness at save time when the sheet stayed open past the live window", () => {
    // Loaded fresh at 12:00 (captured 11:55), saved at 12:30: 35 minutes old.
    const loadedFresh = buildSensorSnapshot(liveRows(), { tentId: "tent-1", now: NOW });
    const later = new Date("2026-12-09T12:30:00.000Z");
    const result = resolveQuickLogV2SensorContext(input({ snapshot: loadedFresh, now: later }));
    expect(result.sensor).toBeNull();
    expect(result.context).toMatchObject({ status: "none", reason: "stale" });
  });

  it("still attaches when the save happens inside the live window", () => {
    const loadedFresh = buildSensorSnapshot(liveRows(), { tentId: "tent-1", now: NOW });
    const soon = new Date("2026-12-09T12:05:00.000Z");
    const result = resolveQuickLogV2SensorContext(input({ snapshot: loadedFresh, now: soon }));
    expect(result.context).toMatchObject({ status: "attached" });
    // Captured 11:55, saved 12:05: the stored age is the age at save.
    expect(result.sensor?.age_minutes).toBe(10);
  });

  it("never attaches demo data as a reading", () => {
    const demo = buildSensorSnapshot(liveRows(undefined, "demo"), { tentId: "tent-1", now: NOW });
    const result = resolveQuickLogV2SensorContext(input({ snapshot: demo }));
    expect(result.sensor).toBeNull();
    expect(result.context.status).toBe("none");
  });

  it("records no_data when the tent has no readings", () => {
    const empty = buildSensorSnapshot([], { tentId: "tent-1", now: NOW });
    const result = resolveQuickLogV2SensorContext(
      input({ loaderStatus: "empty", snapshot: empty }),
    );
    expect(result.sensor).toBeNull();
    expect(result.context).toMatchObject({ status: "none", reason: "no_data" });
  });

  it.each(["idle", "loading", "error"] as const)(
    "records not_loaded when the tent read is %s at save time",
    (loaderStatus) => {
      const result = resolveQuickLogV2SensorContext(input({ loaderStatus }));
      expect(result.sensor).toBeNull();
      expect(result.context).toMatchObject({ status: "none", reason: "not_loaded" });
    },
  );

  it.each([null, ""])("records no_tent when the target has no tent (%j)", (tentId) => {
    const result = resolveQuickLogV2SensorContext(input({ tentId }));
    expect(result.sensor).toBeNull();
    expect(result.context).toMatchObject({ status: "none", reason: "no_tent" });
  });

  it("adds no device reading when the grower typed one, so a log has one source", () => {
    const result = resolveQuickLogV2SensorContext(input({ growerTypedReading: true }));
    expect(result.sensor).toBeNull();
    expect(result.context).toEqual({
      version: QUICK_LOG_SENSOR_CONTEXT_VERSION,
      status: "manual",
      checked_at: NOW.toISOString(),
    });
  });

  it("is deterministic for the same input", () => {
    expect(resolveQuickLogV2SensorContext(input())).toEqual(
      resolveQuickLogV2SensorContext(input()),
    );
  });
});

describe("withQuickLogV2SensorContext", () => {
  it("adds sensor and sensor_context without touching other keys or mutating the input", () => {
    const details = { maturity: { trichomes: "cloudy" } };
    const result = resolveQuickLogV2SensorContext(input());
    const merged = withQuickLogV2SensorContext(details, result);
    expect(merged.maturity).toEqual({ trichomes: "cloudy" });
    expect(merged.sensor).toEqual(result.sensor);
    expect(merged.sensor_context).toEqual(result.context);
    expect(details).toEqual({ maturity: { trichomes: "cloudy" } });
  });

  it("writes only the explicit none marker when nothing may be attached", () => {
    const result = resolveQuickLogV2SensorContext(input({ tentId: null }));
    const merged = withQuickLogV2SensorContext(null, result);
    expect(merged).not.toHaveProperty("sensor");
    expect(merged.sensor_context).toMatchObject({ status: "none", reason: "no_tent" });
  });

  it("never carries raw payloads or secrets into details", () => {
    const rows = liveRows().map((r) => ({ ...r, raw_payload: { PASSKEY: "secret-value" } }));
    const result = resolveQuickLogV2SensorContext(
      input({ snapshot: buildSensorSnapshot(rows, { tentId: "tent-1", now: NOW }) }),
    );
    expect(JSON.stringify(withQuickLogV2SensorContext({}, result))).not.toContain("secret-value");
  });
});

describe("Timeline detail chips", () => {
  it("never renders the sensor_context marker as a raw chip", () => {
    for (const result of [
      resolveQuickLogV2SensorContext(input()),
      resolveQuickLogV2SensorContext(input({ tentId: null })),
    ]) {
      const presented = presentTimelineDiaryEntryDetails(
        withQuickLogV2SensorContext({}, result),
        "fahrenheit",
      );
      expect(JSON.stringify(presented.extra)).not.toContain("sensor_context");
    }
  });
});

describe("Quick Log V2 sheet wiring", () => {
  const sheet = readFileSync(resolve(__dirname, "../components/QuickLogV2Sheet.tsx"), "utf8");

  it("reads the tent snapshot only while the sheet is open", () => {
    expect(sheet).toContain("useLatestTentSensorSnapshot(open ? resolvedContext.tentId : null)");
  });

  it("stamps the sensor context after the builder, so it is never counted as note content", () => {
    const call = sheet.indexOf("const built = buildQuickLogV2SavePayload({");
    const stamp = sheet.indexOf("const stampedPayload: typeof built.payload = {");
    expect(call).toBeGreaterThan(-1);
    expect(stamp).toBeGreaterThan(call);
    expect(sheet.slice(stamp, stamp + 1200)).toContain("withQuickLogV2SensorContext(");
    expect(sheet.slice(stamp, stamp + 1200)).toContain("resolveQuickLogV2SensorContext({");
  });

  it("journals and sends the same stamped payload, so a retry replays it unchanged", () => {
    expect(sheet.match(/payload: stampedPayload,/g)?.length).toBe(2);
  });
});
