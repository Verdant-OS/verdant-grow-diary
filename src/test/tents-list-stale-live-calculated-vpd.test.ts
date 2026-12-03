/**
 * Copilot on #3135 at d98cc5f1: a single live capture of 25°C, 55% RH and a
 * stored VPD of 1.10 lost its calculated 1.43 companion once it aged into
 * "stale" (15 minutes), because Tonight relabels it and the companion keyed
 * on the caption field. Capture identity, not the caption, decides now.
 */
import { describe, expect, it } from "vitest";
import {
  buildTentSnapshotView,
  type BuildTentSnapshotInput,
} from "@/lib/dashboardEnvironmentSnapshotViewModel";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import { tentsListCalculatedVpd, tentsListCanonicalVpd } from "@/lib/tentsListVpdRules";

const TENT = "11111111-1111-4111-8111-111111111111";
const NOW_MS = Date.parse("2026-11-29T12:47:00.000Z");

function liveCapture(at: string): BuildTentSnapshotInput[] {
  return (
    [
      ["temperature_c", 25],
      ["humidity_pct", 55],
      ["vpd_kpa", 1.1],
    ] as const
  ).map(([metric, value]) => ({
    id: `s-${metric}`,
    tent_id: TENT,
    metric,
    value,
    ts: at,
    captured_at: at,
    source: "live",
    quality: "ok",
    raw_payload: null,
    device_id: "dev-1",
  })) as unknown as BuildTentSnapshotInput[];
}

function viewAt(ageMs: number) {
  const at = new Date(NOW_MS - ageMs).toISOString();
  const rows = liveCapture(at);
  const tonight: SensorSnapshot = {
    ...EMPTY_SNAPSHOT,
    source: "live",
    ts: at,
    temp: 25,
    rh: 55,
    vpd: 1.1,
    tent_id: TENT,
    device_id: "dev-1",
  };
  const view = buildTentSnapshotView(rows, "veg", NOW_MS, {
    canonicalVpd: tentsListCanonicalVpd(rows, TENT, NOW_MS, { status: "ok", snapshot: tonight }),
  });
  return { view, rows };
}

describe("Tents list calculated VPD for a stale live capture (Copilot on #3135)", () => {
  it("keeps the calculated companion beside the stale stored VPD", () => {
    const { view, rows } = viewAt(20 * 60_000);
    const vpd = view.metrics.find((metric) => metric.key === "vpd");
    expect(vpd).toMatchObject({ display: "1.10", status: "stale", origin: "stored" });
    const companion = tentsListCalculatedVpd(view, rows, "veg");
    expect(companion?.display).toBe("1.43");
    expect(companion?.status).toBe("stale");
  });

  it("keeps the companion for the same capture while it is fresh", () => {
    const { view, rows } = viewAt(2 * 60_000);
    expect(tentsListCalculatedVpd(view, rows, "veg")?.display).toBe("1.43");
  });
});
