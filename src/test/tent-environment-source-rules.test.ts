// What the tent page's Environment section calls a sensor capture that one of
// the app's checks doubts (Cheek, 2026-12-25): never "Live sensor".
import { describe, expect, it } from "vitest";
import { tentEnvironmentFlaggedSourceLabel } from "@/lib/tentEnvironmentSourceRules";
import { buildSensorSnapshotReadModel } from "@/lib/sensors/sensorSnapshotReadModel";
import { snapshotFromReadings, type SensorSnapshot } from "@/lib/sensorSnapshot";
import { classifySnapshotTruth } from "@/lib/sensorTruthRules";

const NOW = Date.parse("2026-12-25T15:00:00.000Z");
const MINUTE = 60_000;

type Row = { metric: string; value: number; quality?: string | null; source?: string };
const TEMP: Row = { metric: "temperature_c", value: 24 };
const RH: Row = { metric: "humidity_pct", value: 61 };
const VPD: Row = { metric: "vpd_kpa", value: 1.1 };

/** The section's label for one capture, from the same rows the page reads. */
function label(
  rows: readonly Row[],
  over: { minutes?: number; stale?: boolean; vpdRowUntrusted?: boolean } = {},
) {
  const at = new Date(NOW - (over.minutes ?? 4) * MINUTE).toISOString();
  const stored = rows.map((row) => ({
    quality: "ok",
    source: "live",
    ts: at,
    captured_at: at,
    ...row,
  }));
  const snapshot = snapshotFromReadings(stored);
  return tentEnvironmentFlaggedSourceLabel({
    source: snapshot?.source ?? null,
    truth: classifySnapshotTruth(snapshot, NOW),
    rows: stored,
    capturedAt: snapshot?.ts ?? null,
    stale: over.stale ?? false,
    vpdRowUntrusted: over.vpdRowUntrusted ?? false,
  });
}

describe("tentEnvironmentFlaggedSourceLabel", () => {
  it.each([null, undefined, "", "ok", " OK "])(
    "leaves a clean live capture to its own label (quality %j)",
    (quality) => {
      expect(label([{ ...TEMP, quality }, { ...RH, quality }, VPD])).toBeNull();
    },
  );

  it.each([
    ["invalid", "Sensor · Invalid"],
    [" INVALID ", "Sensor · Invalid"],
    ["stale", "Sensor · Stale"],
    ["degraded", "Sensor · Unverified"],
    ["some-new-flag", "Sensor · Unverified"],
  ])("names a temperature or RH row flagged %j", (quality, expected) => {
    expect(label([{ ...TEMP, quality }, RH])).toBe(expected);
    expect(label([TEMP, { ...RH, quality }])).toBe(expected);
  });

  it("takes the worst flag in the capture", () => {
    expect(
      label([
        { ...TEMP, quality: "stale" },
        { ...RH, quality: "invalid" },
      ]),
    ).toBe("Sensor · Invalid");
  });

  it("does not repeat Stale when the section already shows its Stale badge", () => {
    expect(label([{ ...TEMP, quality: "stale" }, RH], { minutes: 60, stale: true })).toBe("Sensor");
  });

  it("leaves age alone to the Stale badge: an old, unflagged capture keeps its label", () => {
    expect(label([TEMP, RH], { minutes: 60, stale: true })).toBeNull();
  });

  it("names a value the realism checks reject or doubt", () => {
    expect(label([{ ...TEMP, value: 90 }, RH])).toBe("Sensor · Invalid");
    expect(label([TEMP, { ...RH, value: 0 }])).toBe("Sensor · Unverified");
  });

  it("names a capture dated in the future", () => {
    expect(label([TEMP, RH], { minutes: -120 })).toBe("Sensor · Invalid time");
  });

  it("names a rejected VPD without calling the temperature and RH invalid", () => {
    expect(label([TEMP, RH, VPD], { vpdRowUntrusted: true })).toBe("Sensor · VPD invalid");
    expect(label([TEMP, RH, { ...VPD, value: 40 }])).toBe("Sensor · VPD invalid");
  });

  it("puts a flagged temperature or RH ahead of a flagged VPD", () => {
    expect(label([{ ...TEMP, quality: "stale" }, RH, VPD], { vpdRowUntrusted: true })).toBe(
      "Sensor · Stale",
    );
  });

  it("ignores a flag on a metric this section does not grade", () => {
    expect(
      label([TEMP, RH, { metric: "soil_moisture_pct", value: 40, quality: "invalid" }]),
    ).toBeNull();
  });

  it("does not treat a missing metric as flagged", () => {
    expect(label([TEMP])).toBeNull();
  });

  it.each(["manual", "csv", "stale", "invalid"])(
    "leaves a %s capture to its own label, which never says Live",
    (source) => {
      expect(
        label([
          { ...TEMP, source, quality: "invalid" },
          { ...RH, source },
        ]),
      ).toBeNull();
    },
  );

  it("has nothing to say without a capture", () => {
    expect(
      tentEnvironmentFlaggedSourceLabel({
        source: null,
        truth: null,
        rows: [],
        capturedAt: null,
        stale: false,
        vpdRowUntrusted: false,
      }),
    ).toBeNull();
  });
});

describe("buildSensorSnapshotReadModel flaggedLiveLabel", () => {
  const snapshot = (source: SensorSnapshot["source"]): SensorSnapshot => ({
    ...snapshotFromReadings([
      { metric: "temperature_c", value: 24, ts: new Date(NOW).toISOString(), source: "live" },
    ])!,
    source,
  });

  it("replaces the live words and drops the live tone", () => {
    const model = buildSensorSnapshotReadModel({
      snapshot: snapshot("live"),
      flaggedLiveLabel: "Sensor · Invalid",
      now: NOW,
    });
    expect(model.sourceLabel).toBe("Source: Sensor · Invalid");
    expect(model.badges[0]).toEqual({ label: "Source: Sensor · Invalid", tone: "muted" });
  });

  it.each([null, undefined])("keeps a clean live source as it was (%s)", (flaggedLiveLabel) => {
    const model = buildSensorSnapshotReadModel({
      snapshot: snapshot("live"),
      flaggedLiveLabel,
      now: NOW,
    });
    expect(model.badges[0]).toEqual({ label: "Source: Live sensor", tone: "info" });
  });

  it("never renames another source: a hand-typed capture stays Manual", () => {
    const model = buildSensorSnapshotReadModel({
      snapshot: snapshot("manual"),
      flaggedLiveLabel: "Sensor · Invalid",
      now: NOW,
    });
    expect(model.sourceLabel).toBe("Source: Manual");
  });
});
