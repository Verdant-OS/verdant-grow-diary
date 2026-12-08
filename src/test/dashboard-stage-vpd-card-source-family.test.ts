/**
 * #3135 at ae16e57b: the Copilot autofix "Normalize source families before
 * comparing VPD readings" (8d58d4e5) made `metricSource` return the canon
 * family itself. ESPHome, Home Assistant, webhook, `sensor` and `realtime`
 * sources classify as `unknown`, so every fresh pair from them showed no VPD
 * (required shard 25/32 red). The family belongs only in the temperature/RH
 * comparison; these pin both halves.
 */
import { describe, expect, it } from "vitest";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import { dashboardStageCardVpd } from "@/lib/dashboardStageVpdCardRules";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";

const NOW_MS = Date.parse("2026-12-02T03:00:00.000Z");
const FRESH_AT = new Date(NOW_MS - 2 * 60_000).toISOString();

type CardSnapshot = Parameters<typeof dashboardStageCardVpd>[0];

function pair(tempSource: string, rhSource: string) {
  const snapshot = {
    ...EMPTY_SNAPSHOT,
    source: tempSource,
    ts: FRESH_AT,
    temp: 25,
    rh: 65,
    metric_refs: {
      temp: { id: "t", captured_at: FRESH_AT, source: tempSource },
      rh: { id: "r", captured_at: FRESH_AT, source: rhSource },
    },
  } as CardSnapshot;
  return dashboardStageCardVpd(snapshot, withCaptureDerivedVpd(snapshot as SensorSnapshot), NOW_MS);
}

describe("Dashboard Stage VPD card source families (#3135)", () => {
  it("grades a pi_bridge temperature with a live RH as one live capture", () => {
    expect(pair("pi_bridge", "live").value).toBeCloseTo(1.11, 2);
  });

  it("grades a fresh ESPHome pair", () => {
    expect(pair("esp32_esphome", "esp32_esphome").value).toBeCloseTo(1.11, 2);
  });

  it("never pairs two different unknown vendors", () => {
    expect(pair("esp32_esphome", "ha_forwarded").value).toBeNull();
  });

  it("never pairs a manual temperature with a live RH", () => {
    expect(pair("manual", "live").value).toBeNull();
  });
});
