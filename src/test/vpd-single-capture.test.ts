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
});
