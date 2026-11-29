/**
 * A VPD reaches the notebook card or the plant page only from one capture
 * (Codex P2 findings on #3110, fixed in #3122).
 *
 * - The notebook card keeps a same-instant VPD only in the Quick Log case: a
 *   diary-entry VPD beside one manual capture. A VPD from another device at the
 *   same instant stays off the card.
 * - The plant page calculates VPD only from a temperature and an RH of one
 *   capture (same device and source). Anything else reads Unknown.
 *
 * Seat A P3s on #3122 at 640810cd: the card's mark needs the cohort's instant
 * and one diary entry, and a pair whose capture is unknown never calculates.
 *
 * Pure rules; the clock is injected.
 */
import { describe, expect, it } from "vitest";
import {
  buildTentSnapshotView,
  type BuildTentSnapshotInput,
} from "@/lib/dashboardEnvironmentSnapshotViewModel";
import { fieldNotebookReadingSlotsFromSnapshot } from "@/lib/fieldNotebookReadingSlotsRules";
import { buildPlantTentEnvironmentView } from "@/lib/plantTentEnvironmentRules";

const NOW_MS = Date.parse("2026-11-24T12:00:00.000Z");
const MINUTE_MS = 60_000;

describe("notebook card VPD keeps to one capture", () => {
  it("leaves off a same-instant VPD from another device's capture", () => {
    const ms = NOW_MS - 2 * MINUTE_MS;
    const iso = new Date(ms).toISOString();
    const rows = [
      {
        ts: iso,
        captured_at: iso,
        metric: "temperature_c",
        value: 25,
        source: "live",
        quality: "ok",
        device_id: "device-a",
      },
      {
        ts: iso,
        captured_at: iso,
        metric: "humidity_pct",
        value: 60,
        source: "live",
        quality: "ok",
        device_id: "device-a",
      },
    ] as BuildTentSnapshotInput[];
    const v = buildTentSnapshotView(rows, "veg", NOW_MS, {
      canonicalVpd: {
        kpa: 1.4,
        capturedAt: iso,
        source: "live",
        sourceLabel: "Live sensor",
        ageText: "2m ago",
        captureRefs: [`sensor:${ms}:live:dev:device-b`],
      },
    });
    const vpd = v.metrics.find((m) => m.key === "vpd");
    expect(vpd?.cohortInstant).toBeUndefined();
    expect(fieldNotebookReadingSlotsFromSnapshot(v, NOW_MS).map((s) => s.label)).toEqual([
      "TEMP",
      "RH",
    ]);
  });

  // A Quick Log pair: two manual rows of one capture beside a diary-entry VPD.
  const quickLogMark = (capturedAt: string, captureRefs: string[]) => {
    const iso = new Date(NOW_MS - 2 * MINUTE_MS).toISOString();
    const rows = ["temperature_c", "humidity_pct"].map((metric, i) => ({
      ts: iso,
      captured_at: iso,
      metric,
      value: i === 0 ? 25 : 60,
      source: "manual",
      quality: "ok",
    })) as BuildTentSnapshotInput[];
    const v = buildTentSnapshotView(rows, "veg", NOW_MS, {
      canonicalVpd: {
        kpa: 1.27,
        capturedAt,
        source: "manual",
        sourceLabel: "Manual",
        ageText: "2m ago",
        captureRefs,
      },
    });
    return v.metrics.find((m) => m.key === "vpd")?.cohortInstant;
  };

  it("marks a Quick Log diary VPD at the cohort's instant", () => {
    const iso = new Date(NOW_MS - 2 * MINUTE_MS).toISOString();
    expect(quickLogMark(iso, ["diary:entry-1"])).toBe(true);
  });

  it("does not mark a diary VPD from another instant (Seat A P3-1 on #3122)", () => {
    const earlier = new Date(NOW_MS - 3 * MINUTE_MS).toISOString();
    expect(quickLogMark(earlier, ["diary:entry-1"])).toBeUndefined();
  });

  it("does not mark a VPD that names two diary entries (Seat A P3-2 on #3122)", () => {
    const iso = new Date(NOW_MS - 2 * MINUTE_MS).toISOString();
    expect(quickLogMark(iso, ["diary:entry-1", "diary:entry-2"])).toBeUndefined();
  });
});

describe("plant page VPD keeps to one capture", () => {
  it("never calculates VPD from a temperature and an RH of different captures", () => {
    const ts = new Date(NOW_MS - 2 * MINUTE_MS).toISOString();
    const mixedSource = buildPlantTentEnvironmentView(
      [
        { ts, metric: "temperature_c", value: 25, source: "live", device_id: "device-a" },
        { ts, metric: "humidity_pct", value: 60, source: "csv", device_id: "device-b" },
      ],
      NOW_MS,
    ).metrics.find((m) => m.key === "vpd")!;
    expect(mixedSource.display).toBe("Unknown");
    expect(mixedSource.originLabel).toBeUndefined();

    const twoDevices = buildPlantTentEnvironmentView(
      [
        { ts, metric: "temperature_c", value: 25, source: "live", device_id: "device-a" },
        { ts, metric: "humidity_pct", value: 60, source: "live", device_id: "device-b" },
      ],
      NOW_MS,
    ).metrics.find((m) => m.key === "vpd")!;
    expect(twoDevices.hasValue).toBe(false);
  });

  it("never calculates VPD from a pair whose capture is unknown (Seat A P3-3 on #3122)", () => {
    const ts = new Date(NOW_MS - 2 * MINUTE_MS).toISOString();
    for (const source of [null, "unverified"]) {
      const view = buildPlantTentEnvironmentView(
        [
          { ts, metric: "temperature_c", value: 25, source },
          { ts, metric: "humidity_pct", value: 60, source },
        ],
        NOW_MS,
      );
      expect(view.hasReadings).toBe(true);
      const vpd = view.metrics.find((m) => m.key === "vpd")!;
      expect(vpd.hasValue).toBe(false);
      expect(vpd.display).toBe("Unknown");
    }
  });

  it("calculates VPD from a manual pair of one capture", () => {
    const ts = new Date(NOW_MS - 2 * MINUTE_MS).toISOString();
    const vpd = buildPlantTentEnvironmentView(
      [
        { ts, metric: "temperature_c", value: 25, source: "manual" },
        { ts, metric: "humidity_pct", value: 60, source: "manual" },
      ],
      NOW_MS,
    ).metrics.find((m) => m.key === "vpd")!;
    expect(vpd.display).toBe("1.27 kPa");
  });
});
