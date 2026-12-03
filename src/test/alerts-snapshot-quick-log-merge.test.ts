/**
 * QA round 1 on b8580e3a (2026-12-02): after a Quick Log manual reading of
 * 84°F and 40% RH, the Dashboard and the tent page showed it, but the Alerts
 * page said "No snapshot available". The Alerts page read the latest snapshot
 * without the Quick Log merge the Dashboard applies (#2821). These pin the
 * Alerts read to that same merge, and pin when a Quick Log reading may create
 * a saved alert (one capture, inside the live window; Cheek, 2026-12-02).
 */
import { describe, expect, it } from "vitest";
import {
  mergeAlertsSnapshotWithQuickLogManuals,
  withQuickLogReadFlags,
} from "@/lib/alertsSnapshotQuickLogRules";
import { buildSensorSnapshotReadState } from "@/lib/sensorSnapshotReadStateRules";
import { sensorReadingFromQuickLogEnvironmentRow } from "@/lib/sensorsQuickLogManualSeriesRules";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import {
  describeLatestSnapshotForAlerts,
  snapshotAlertsCanPersist,
} from "@/lib/alertFreshnessContext";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import { buildDefaultThresholdAlerts } from "@/lib/defaultEnvironmentThresholds";
import {
  selectPersistableAlerts,
  snapshotPersistenceBlockReason,
} from "@/lib/environmentAlertPersistence";
import { evaluateSensorQuality } from "@/lib/sensorQuality";

const TENT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENT = "22222222-2222-4222-8222-222222222222";
const NOW_MS = Date.parse("2026-12-02T02:05:00.000Z");
const FRESH_AT = new Date(NOW_MS - 2 * 60_000).toISOString();
const F84_IN_C = ((84 - 32) * 5) / 9;

function quickLogReading(occurredAt: string, tentId = TENT) {
  const reading = sensorReadingFromQuickLogEnvironmentRow(
    {
      id: `env-${occurredAt}`,
      plant_id: null,
      tent_id: tentId,
      occurred_at: occurredAt,
      event_type: "environment",
      source: "manual",
      environment: { temperature_c: F84_IN_C, humidity_pct: 40, vpd_kpa: null },
    },
    new Date(NOW_MS),
  );
  if (!reading) throw new Error("fixture did not project");
  return reading;
}

const okEmpty = { status: "ok" as const, snapshot: EMPTY_SNAPSHOT };

describe("Alerts snapshot with a fresh Quick Log reading", () => {
  it("shows the Quick Log temperature and RH instead of 'No snapshot available'", () => {
    const before = describeLatestSnapshotForAlerts({ ...okEmpty, now: NOW_MS });
    expect(before).toMatch(/^No snapshot available/);

    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      okEmpty,
      [quickLogReading(FRESH_AT)],
      [TENT],
      NOW_MS,
    );
    expect(merged.status).toBe("ok");
    expect(merged.snapshot.source).toBe("manual");
    expect(merged.snapshot.ts).toBe(FRESH_AT);
    expect(merged.snapshot.temp).toBeCloseTo(F84_IN_C, 5);
    expect(merged.snapshot.rh).toBe(40);
    const copy = describeLatestSnapshotForAlerts({ ...merged, now: NOW_MS });
    expect(copy).not.toMatch(/No snapshot available/);
    expect(copy).toMatch(/manual snapshot is fresh/);
  });

  it("grades the merged reading on its calculated VPD for the alert checks", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      okEmpty,
      [quickLogReading(FRESH_AT)],
      [TENT],
      NOW_MS,
    );
    const graded = withCaptureDerivedVpd(merged.snapshot) as SensorSnapshot | null;
    expect(graded?.vpd).toBeCloseTo(2.39, 2);
  });

  it("lets a fresh one-capture Quick Log reading create a saved VPD alert", () => {
    // Cheek, 2026-12-02: a Quick Log reading may create saved alerts, like a
    // Sensors-page manual reading. This replaces the earlier pin that a Quick
    // Log value could never back a saved alert.
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      okEmpty,
      [quickLogReading(FRESH_AT)],
      [TENT],
      NOW_MS,
    );
    expect(merged.snapshot.alert_persistence_eligible).toBe(true);
    expect(merged.snapshot.source).toBe("manual");
    expect(snapshotAlertsCanPersist({ ...merged, now: NOW_MS })).toBe(true);
    const graded = withCaptureDerivedVpd(merged.snapshot) as SensorSnapshot;
    const alerts = buildDefaultThresholdAlerts({ snapshot: graded, now: NOW_MS, stage: "veg" });
    const vpdAlerts = alerts.filter((alert) => alert.metric === "vpd");
    expect(vpdAlerts.length).toBeGreaterThan(0);
    const ctx = {
      snapshot: graded,
      quality: evaluateSensorQuality(graded, NOW_MS).quality,
      now: NOW_MS,
    };
    expect(snapshotPersistenceBlockReason(ctx)).toBeNull();
    expect(selectPersistableAlerts(vpdAlerts, ctx).length).toBe(vpdAlerts.length);
  });

  it("stops saving once the Quick Log reading leaves the live window", () => {
    const oldAt = new Date(NOW_MS - 60 * 60_000).toISOString();
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      okEmpty,
      [quickLogReading(oldAt)],
      [TENT],
      NOW_MS,
    );
    expect(merged.snapshot.alert_persistence_eligible).toBe(true);
    expect(snapshotAlertsCanPersist({ ...merged, now: NOW_MS })).toBe(false);
  });

  it("keeps a snapshot that mixes in older sensor values from saving alerts", () => {
    const sensorAt = new Date(NOW_MS - 30 * 60_000).toISOString();
    const base = {
      status: "ok" as const,
      snapshot: { ...EMPTY_SNAPSHOT, source: "live", ts: sensorAt, temp: 24, rh: 55, co2: 800 },
    } as { status: "ok"; snapshot: SensorSnapshot };
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      base,
      [quickLogReading(FRESH_AT)],
      [TENT],
      NOW_MS,
    );
    expect(merged.snapshot.co2).toBe(800);
    expect(merged.snapshot.alert_persistence_eligible).toBe(false);
    expect(snapshotAlertsCanPersist({ ...merged, now: NOW_MS })).toBe(false);
  });
});

describe("Alerts snapshot without a fresh Quick Log reading", () => {
  it("keeps 'No snapshot available' when no manual reading exists", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(okEmpty, [], [TENT], NOW_MS);
    expect(merged).toBe(okEmpty);
    expect(describeLatestSnapshotForAlerts({ ...merged, now: NOW_MS })).toMatch(
      /^No snapshot available/,
    );
  });

  it("ignores a Quick Log reading from a tent outside the page's scope", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      okEmpty,
      [quickLogReading(FRESH_AT, OTHER_TENT)],
      [TENT],
      NOW_MS,
    );
    expect(merged).toBe(okEmpty);
  });

  it("never merges into a read that has not completed", () => {
    for (const status of ["idle", "loading", "unavailable"] as const) {
      const state = { status, snapshot: EMPTY_SNAPSHOT };
      expect(
        mergeAlertsSnapshotWithQuickLogManuals(state, [quickLogReading(FRESH_AT)], [TENT], NOW_MS),
      ).toBe(state);
    }
  });

  it("keeps a newer sensor capture over an older Quick Log reading", () => {
    const sensorAt = new Date(NOW_MS - 60_000).toISOString();
    const base = {
      status: "ok" as const,
      snapshot: { ...EMPTY_SNAPSHOT, source: "live", ts: sensorAt, temp: 24, rh: 55, vpd: 1.3 },
    } as { status: "ok"; snapshot: SensorSnapshot };
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      base,
      [quickLogReading(FRESH_AT)],
      [TENT],
      NOW_MS,
    );
    expect(merged).toBe(base);
    expect(merged.snapshot.source).toBe("live");
  });
});

describe("Alerts snapshot read readiness and tent attribution (Copilot on #3144)", () => {
  it("reports loading while the Quick Log read is on its first load", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(okEmpty, [], [TENT], NOW_MS, true);
    expect(merged.status).toBe("loading");
    expect(merged.snapshot).toBe(EMPTY_SNAPSHOT);
    expect(describeLatestSnapshotForAlerts({ ...merged, now: NOW_MS })).not.toMatch(
      /No snapshot available/,
    );
  });

  it("reports a failed Quick Log read as unavailable when no sensor evidence exists", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(okEmpty, [], [TENT], NOW_MS, false, true);
    expect(merged.status).toBe("unavailable");
    expect(describeLatestSnapshotForAlerts({ ...merged, now: NOW_MS })).not.toMatch(
      /No snapshot available/,
    );
  });

  const sensorAt = new Date(NOW_MS - 30 * 60_000).toISOString();
  const sensorBase = (tentId: string) =>
    ({
      status: "ok" as const,
      snapshot: {
        ...EMPTY_SNAPSHOT,
        source: "live",
        ts: sensorAt,
        temp: 24,
        rh: 55,
        vpd: 1.3,
        co2: 800,
        tent_id: tentId,
      },
    }) as { status: "ok"; snapshot: SensorSnapshot };

  it("clears the tent when a newer manual reading comes from another tent", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      sensorBase(TENT),
      [quickLogReading(FRESH_AT, OTHER_TENT)],
      [TENT, OTHER_TENT],
      NOW_MS,
    );
    expect(merged.snapshot.source).toBe("manual");
    expect(merged.snapshot.co2).toBe(800);
    expect(merged.snapshot.tent_id).toBeNull();
  });

  it("keeps sensor evidence when the Quick Log read fails", () => {
    const base = sensorBase(TENT);
    const merged = mergeAlertsSnapshotWithQuickLogManuals(base, [], [TENT], NOW_MS, false, true);
    expect(merged).toBe(base);
  });

  it("keeps the tent when the newer manual reading comes from the same tent", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      sensorBase(TENT),
      [quickLogReading(FRESH_AT, TENT)],
      [TENT, OTHER_TENT],
      NOW_MS,
    );
    expect(merged.snapshot.source).toBe("manual");
    expect(merged.snapshot.tent_id).toBe(TENT);
  });
});

describe("Alerts snapshot review findings (Codex on #3144)", () => {
  it("keeps the winning tent when another tent saved at the same instant", () => {
    // Both tents logged at FRESH_AT; the merge keeps the first (TENT) on a tie,
    // so the snapshot must stay attributed to TENT, not cleared for OTHER_TENT.
    const base = {
      status: "ok" as const,
      snapshot: {
        ...EMPTY_SNAPSHOT,
        source: "live",
        ts: new Date(NOW_MS - 30 * 60_000).toISOString(),
        temp: 24,
        rh: 55,
        co2: 800,
        tent_id: TENT,
      },
    } as { status: "ok"; snapshot: SensorSnapshot };
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      base,
      [quickLogReading(FRESH_AT, TENT), quickLogReading(FRESH_AT, OTHER_TENT)],
      [TENT, OTHER_TENT],
      NOW_MS,
    );
    expect(merged.snapshot.source).toBe("manual");
    expect(merged.snapshot.tent_id).toBe(TENT);
  });

  it("does not let an old Quick Log reading silence a current sensor alert", () => {
    const liveAt = new Date(NOW_MS - 60_000).toISOString();
    const twoDaysAgo = new Date(NOW_MS - 2 * 24 * 60 * 60_000).toISOString();
    const base = {
      status: "ok" as const,
      snapshot: { ...EMPTY_SNAPSHOT, source: "live", ts: liveAt, temp: 40, tent_id: TENT },
    } as { status: "ok"; snapshot: SensorSnapshot };
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      base,
      [quickLogReading(twoDaysAgo)],
      [TENT],
      NOW_MS,
    );
    expect(merged).toBe(base);
    expect(merged.snapshot.source).toBe("live");
    expect(merged.snapshot.rh).toBeNull();
  });

  it("holds the combined read unconfirmed while the Quick Log read refetches", () => {
    const state = {
      status: "ok" as const,
      snapshot: { ...EMPTY_SNAPSHOT, source: "live", ts: FRESH_AT, temp: 40 } as SensorSnapshot,
      isFetching: false,
      isPaused: false,
    };
    expect(buildSensorSnapshotReadState(state).confirmedSnapshot).not.toBeNull();
    const fetching = withQuickLogReadFlags(state, "fetching");
    expect(fetching.isFetching).toBe(true);
    expect(buildSensorSnapshotReadState(fetching).confirmedSnapshot).toBeNull();
    const paused = withQuickLogReadFlags(state, "paused");
    expect(paused.isPaused).toBe(true);
    expect(buildSensorSnapshotReadState(paused).confirmedSnapshot).toBeNull();
    expect(withQuickLogReadFlags(state, "idle")).toBe(state);
    expect(withQuickLogReadFlags(state, undefined)).toBe(state);
  });
});

describe("Alerts snapshot review findings (Copilot on #3144, round 2)", () => {
  const olderAt = new Date(NOW_MS - 30 * 60_000).toISOString();

  function partialReading(
    tentId: string,
    environment: { temperature_c: number | null; humidity_pct: number | null },
  ) {
    const reading = sensorReadingFromQuickLogEnvironmentRow(
      {
        id: `env-${tentId}-partial`,
        plant_id: null,
        tent_id: tentId,
        occurred_at: FRESH_AT,
        event_type: "environment",
        source: "manual",
        environment: { ...environment, vpd_kpa: null },
      },
      new Date(NOW_MS),
    );
    if (!reading) throw new Error("fixture did not project");
    return reading;
  }

  it("credits a full replacement from another tent to that tent and lets it save", () => {
    const base = {
      status: "ok" as const,
      snapshot: { ...EMPTY_SNAPSHOT, source: "live", ts: olderAt, temp: 24, rh: 55, tent_id: TENT },
    } as { status: "ok"; snapshot: SensorSnapshot };
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      base,
      [quickLogReading(FRESH_AT, OTHER_TENT)],
      [TENT, OTHER_TENT],
      NOW_MS,
    );
    expect(merged.snapshot.tent_id).toBe(OTHER_TENT);
    expect(merged.snapshot.alert_persistence_eligible).toBe(true);
  });

  it("drops the replaced diary entry's evidence link before allowing a save", () => {
    const base = {
      status: "ok" as const,
      snapshot: {
        ...EMPTY_SNAPSHOT,
        source: "diary",
        ts: olderAt,
        temp: 24,
        rh: 55,
        tent_id: TENT,
        diary_evidence_ref: { id: "diary-older", entry_at: olderAt },
      },
    } as { status: "ok"; snapshot: SensorSnapshot };
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      base,
      [quickLogReading(FRESH_AT, TENT)],
      [TENT],
      NOW_MS,
    );
    expect(merged.snapshot.alert_persistence_eligible).toBe(true);
    expect(merged.snapshot.diary_evidence_ref).toBeUndefined();
  });

  it("never saves from two tents' readings that share a capture time", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      okEmpty,
      [
        partialReading(TENT, { temperature_c: F84_IN_C, humidity_pct: null }),
        partialReading(OTHER_TENT, { temperature_c: null, humidity_pct: 40 }),
      ],
      [TENT, OTHER_TENT],
      NOW_MS,
    );
    expect(merged.snapshot.temp).toBeCloseTo(F84_IN_C, 5);
    expect(merged.snapshot.rh).toBe(40);
    expect(merged.snapshot.alert_persistence_eligible).toBe(false);
  });

  // Seat C on #3144 at a03cf000 (P2-3): on an empty base, temperature from one
  // tent and RH from another merged with the second tent's id, so the header
  // graded the first tent's temperature against the second tent's stage.
  it("leaves no tent on an empty base when the readings come from two tents", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      okEmpty,
      [
        partialReading(TENT, { temperature_c: F84_IN_C, humidity_pct: null }),
        partialReading(OTHER_TENT, { temperature_c: null, humidity_pct: 40 }),
      ],
      [TENT, OTHER_TENT],
      NOW_MS,
    );
    expect(merged.snapshot.temp).toBeCloseTo(F84_IN_C, 5);
    expect(merged.snapshot.rh).toBe(40);
    expect(merged.snapshot.tent_id).toBeNull();
  });

  it("keeps the tent on an empty base when every reading comes from one tent", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      okEmpty,
      [partialReading(TENT, { temperature_c: F84_IN_C, humidity_pct: 40 })],
      [TENT, OTHER_TENT],
      NOW_MS,
    );
    expect(merged.snapshot.tent_id).toBe(TENT);
  });

  it("shows cached readings from a failed Quick Log read but never saves from them", () => {
    const merged = mergeAlertsSnapshotWithQuickLogManuals(
      okEmpty,
      [quickLogReading(FRESH_AT)],
      [TENT],
      NOW_MS,
      false,
      true,
    );
    expect(merged.status).toBe("ok");
    expect(merged.snapshot.rh).toBe(40);
    expect(merged.snapshot.alert_persistence_eligible).toBe(false);
    expect(snapshotAlertsCanPersist({ ...merged, now: NOW_MS })).toBe(false);
  });
});
