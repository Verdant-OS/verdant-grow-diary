import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildSensorSnapshot,
  buildSensorSnapshotSavePayload,
  type RawSensorRow,
} from "@/lib/latestSensorSnapshotRules";
import { persistedSensorSourceLabel } from "@/lib/quickLogSnapshotStripAdapter";
import {
  buildTimelineCardSensorSnapshotViewModel,
  resolveTimelineCardSensorResolution,
} from "@/lib/timelineSensorSnapshotViewModel";
import { classifyTimelineSensorSource } from "@/lib/timelineSensorSourceBadgeRules";
import {
  READING_AT_SAVE_LABEL,
  isSavedSensorEnvelope,
  projectSavedSensorEnvelope,
  resolveTimelineReadingAtSave,
} from "@/lib/timelineReadingAtSaveRules";

const NOW = new Date("2026-12-09T12:00:00.000Z");
const AT = "2026-12-09T11:55:00.000Z";

function row(overrides: Partial<RawSensorRow>): RawSensorRow {
  return {
    id: "row",
    tent_id: "tent-1",
    metric: "temperature_c",
    value: 24,
    source: "live",
    quality: "ok",
    captured_at: AT,
    ts: AT,
    created_at: AT,
    raw_payload: null,
    ...overrides,
  };
}

/** The exact envelope both Quick Log save paths persist under `details.sensor`. */
function savedEnvelope(source = "live", extraRows: RawSensorRow[] = []) {
  const rows = [
    row({ id: "t", metric: "temperature_c", value: 24, source }),
    row({ id: "h", metric: "humidity_pct", value: 60, source }),
    row({ id: "v", metric: "vpd_kpa", value: 1.2, source }),
    ...extraRows,
  ];
  const snapshot = buildSensorSnapshot(rows, { tentId: "tent-1", now: NOW });
  const envelope = buildSensorSnapshotSavePayload({
    ...snapshot,
    source: persistedSensorSourceLabel(snapshot.source) as typeof snapshot.source,
  });
  if (!envelope) throw new Error("fixture envelope did not build");
  return envelope as unknown as Record<string, unknown>;
}

function timelineCard(details: Record<string, unknown>) {
  const { sensor: resolved, useManualValidation } = resolveTimelineCardSensorResolution(details);
  const sensor = projectSavedSensorEnvelope(resolved);
  const card = buildTimelineCardSensorSnapshotViewModel(
    { sensor, useManualValidation },
    { validateManualCompatibility: true, temperatureUnit: "fahrenheit" },
  );
  const rawSource = typeof sensor?.source === "string" ? sensor.source : null;
  const badge = classifyTimelineSensorSource({
    rawSource,
    capturedAt: typeof sensor?.captured_at === "string" ? sensor.captured_at : null,
    now: NOW.getTime(),
    staleMs: 15 * 60_000,
    fallback: "manual",
    context: "persisted_snapshot",
  });
  const readingAtSave = resolveTimelineReadingAtSave({ sensor, sourceKind: badge.kind });
  return { sensor, card, badge, readingAtSave };
}

describe("Timeline readback of a reading saved with a Quick Log note", () => {
  it("shows temperature, humidity and VPD chips for the saved envelope (was none)", () => {
    const envelope = savedEnvelope();
    // Before this fix the nested metrics reached the chip view model unchanged.
    const before = buildTimelineCardSensorSnapshotViewModel(
      resolveTimelineCardSensorResolution({ sensor: envelope }),
      { validateManualCompatibility: true, temperatureUnit: "fahrenheit" },
    );
    expect(before.sensorViewModel.kind).toBe("none");

    const { card } = timelineCard({ sensor: envelope });
    expect(card.sensorViewModel.kind).toBe("chips");
    if (card.sensorViewModel.kind !== "chips") return;
    const metrics = card.sensorViewModel.chips.map((chip) => chip.metric).sort();
    expect(metrics).toEqual(["rh", "temp_f", "vpd"]);
    const rh = card.sensorViewModel.chips.find((chip) => chip.metric === "rh");
    expect(rh?.value).toBe(60);
    const vpd = card.sensorViewModel.chips.find((chip) => chip.metric === "vpd");
    expect(vpd?.value).toBe(1.2);
  });

  it("labels a saved live reading as Reading at save, never Live, and keeps the fence", () => {
    const { badge, readingAtSave } = timelineCard({ sensor: savedEnvelope() });
    // The persisted-snapshot fence is untouched: a saved live claim is not live.
    expect(badge.kind).toBe("invalid");
    expect(badge.canAssessStage).toBe(false);
    expect(readingAtSave?.label).toBe(READING_AT_SAVE_LABEL);
    expect(readingAtSave?.label).not.toMatch(/live/i);
    expect(readingAtSave?.description).toMatch(/not now/);
    // Capture time is the reading's own, which can be earlier than the save.
    expect(readingAtSave?.description).toMatch(/when the sensor took this reading/);
    expect(readingAtSave?.description).not.toMatch(/measured when this note was saved/i);
  });

  it("keeps a zero reading as 0, not missing", () => {
    const envelope = savedEnvelope("live", [
      row({ id: "s", metric: "soil_moisture_pct", value: 0 }),
    ]);
    const projected = projectSavedSensorEnvelope(envelope);
    expect(projected?.soil_moisture_pct).toBe(0);
  });

  it("never invents a metric the envelope did not store", () => {
    const envelope = savedEnvelope();
    const metrics = envelope.metrics as Record<string, unknown>;
    expect(metrics.co2_ppm).toBeNull();
    const projected = projectSavedSensorEnvelope(envelope);
    expect(projected && "co2_ppm" in projected).toBe(false);
  });

  it("lets existing top-level values win over nested ones", () => {
    const envelope = { ...savedEnvelope(), rh: 55, temp_f: 70 };
    const projected = projectSavedSensorEnvelope(envelope);
    expect(projected?.rh).toBe(55);
    expect(projected?.temp_f).toBe(70);
  });

  it.each([
    ["temperature_f", "temp_f"],
    ["temp_c", "temp_f"],
    ["temperature", "temp_f"],
    ["humidity_percent", "rh"],
    ["relativeHumidity", "rh"],
    ["vpd", "vpd_kpa"],
    ["vpdKpa", "vpd_kpa"],
  ])("does not shadow a top-level %s alias with the nested value", (alias, projectedKey) => {
    const envelope = { ...savedEnvelope(), [alias]: 1 };
    const projected = projectSavedSensorEnvelope(envelope);
    expect(projected?.[projectedKey]).toBeUndefined();
    expect(projected?.[alias]).toBe(1);
  });

  it("does not shadow soil or CO2 aliases either", () => {
    const envelope = savedEnvelope("live", [
      row({ id: "s", metric: "soil_moisture_pct", value: 40 }),
      row({ id: "c", metric: "co2_ppm", value: 800 }),
    ]);
    const withAliases: Record<string, unknown> = { ...envelope, swc: 33, co2Ppm: 700 };
    const projected = projectSavedSensorEnvelope(withAliases);
    expect(projected?.soil_moisture_pct).toBeUndefined();
    expect(projected?.co2_ppm).toBeUndefined();
    expect(projected?.swc).toBe(33);
    expect(projected?.co2Ppm).toBe(700);
  });

  it("keeps a mixed-shape temperature chip from disappearing", () => {
    // A top-level Celsius value must not be joined by a conflicting nested Fahrenheit one.
    const envelope = { ...savedEnvelope(), temp_c: 20 };
    const { card } = timelineCard({ sensor: envelope });
    expect(card.sensorViewModel.kind).toBe("chips");
    if (card.sensorViewModel.kind !== "chips") return;
    expect(card.sensorViewModel.chips.some((chip) => chip.metric.startsWith("temp"))).toBe(true);
  });

  it("does not touch the stored object or any non-envelope shape", () => {
    const envelope = savedEnvelope();
    const copy = JSON.parse(JSON.stringify(envelope));
    projectSavedSensorEnvelope(envelope);
    expect(envelope).toEqual(copy);

    const legacyFlat = { source: "manual", temp_f: 72, rh: 50 };
    expect(projectSavedSensorEnvelope(legacyFlat)).toBe(legacyFlat);
    expect(projectSavedSensorEnvelope(undefined)).toBeUndefined();
    const noTime = { source: "live", metrics: { temp_f: 75 } };
    expect(isSavedSensorEnvelope(noTime)).toBe(false);
    expect(projectSavedSensorEnvelope(noTime)).toBe(noTime);
    const badTime = { source: "live", captured_at: "not a date", metrics: { temp_f: 75 } };
    expect(isSavedSensorEnvelope(badTime)).toBe(false);
  });

  it("keeps manual and CSV envelopes on their own badge", () => {
    for (const source of ["manual", "csv"]) {
      const { badge, readingAtSave } = timelineCard({ sensor: savedEnvelope(source) });
      expect(badge.kind).toBe(source);
      expect(readingAtSave).toBeNull();
    }
  });

  it("leaves demo, unknown and missing sources fenced as before", () => {
    for (const source of ["demo", "ecowitt", "mystery"]) {
      const { readingAtSave } = timelineCard({
        sensor: { ...savedEnvelope(), source },
      });
      expect(readingAtSave).toBeNull();
    }
    const noSource = { ...savedEnvelope() };
    delete noSource.source;
    expect(timelineCard({ sensor: noSource }).readingAtSave).toBeNull();
  });

  it.each(["sensor", "supabase", "pi_bridge"])(
    "keeps the fenced badge for the live alias %s (only the canonical label counts)",
    (source) => {
      const sensor = { ...savedEnvelope(), source };
      expect(resolveTimelineReadingAtSave({ sensor, sourceKind: "invalid" })).toBeNull();
    },
  );

  it("does not borrow details.source when the envelope has no source", () => {
    const noSource = { ...savedEnvelope() };
    delete noSource.source;
    const details = { source: "live", sensor: noSource };
    expect(timelineCard(details).readingAtSave).toBeNull();
    expect(resolveTimelineReadingAtSave({ sensor: noSource, sourceKind: "invalid" })).toBeNull();
  });

  it("does not relabel a flat persisted live claim that is not a save envelope", () => {
    const flat = { source: "live", captured_at: AT, temp_f: 75, rh: 55 };
    const { badge, readingAtSave } = timelineCard({ sensor: flat });
    expect(badge.kind).toBe("invalid");
    expect(readingAtSave).toBeNull();
  });

  it("still refuses an implausible saved value instead of showing it", () => {
    const envelope = savedEnvelope();
    const tampered = {
      ...envelope,
      metrics: { ...(envelope.metrics as Record<string, unknown>), humidity_pct: 140 },
    };
    const { card } = timelineCard({ sensor: tampered });
    if (card.sensorViewModel.kind === "chips") {
      expect(card.sensorViewModel.chips.some((chip) => chip.value === 140)).toBe(false);
    }
  });
});

describe("Timeline page wiring", () => {
  const TIMELINE = readFileSync(resolve(__dirname, "../pages/Timeline.tsx"), "utf8");

  it("projects the resolved sensor before building chips", () => {
    expect(TIMELINE).toMatch(/const chipSensor = projectSavedSensorEnvelope\(sensor\)/);
    expect(TIMELINE).toMatch(/\{ sensor: chipSensor, useManualValidation \}/);
  });

  it("renders the Reading at save badge in place of the fenced source badge", () => {
    expect(TIMELINE).toMatch(/data-testid="timeline-reading-at-save-badge"/);
    expect(TIMELINE).toMatch(/resolveTimelineReadingAtSave\(\{/);
  });
});
