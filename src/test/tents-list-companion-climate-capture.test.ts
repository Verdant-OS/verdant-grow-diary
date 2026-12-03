/**
 * Seat C on #3135 at 7d2acec1 (C P2-2, Copilot on dashboardEnvironmentSnapshotViewModel):
 * the /tents companion guard checked every cohort row for capture identity,
 * CO2 and soil included. A CO2 row from device B at the same instant made
 * device A's own temperature, RH and stored VPD look like another capture, so
 * the calculated 1.43 kPa beside the stored 1.10 kPa was hidden. Only the
 * displayed climate rows decide whether the stored VPD is the cohort's capture.
 */
import { describe, expect, it } from "vitest";
import { buildTentSnapshotView } from "@/lib/dashboardEnvironmentSnapshotViewModel";
import { tentsListCalculatedVpd, tentsListCanonicalVpd } from "@/lib/tentsListVpdRules";

const NOW = Date.parse("2026-11-18T02:00:00.000Z");
const FRESH = "2026-11-18T01:50:00.000Z";
const TENT = "tent-1";
const F77_IN_C = (77 - 32) / 1.8; // 25 °C

const row = (metric: string, value: number, deviceId: string, source = "live") => ({
  id: `${metric}-${FRESH}-${deviceId}`,
  metric,
  value,
  ts: FRESH,
  captured_at: FRESH,
  tent_id: TENT,
  source,
  device_id: deviceId,
});

function calculatedFor(rows: ReturnType<typeof row>[]) {
  const view = buildTentSnapshotView(rows, "veg", NOW, {
    temperatureUnit: "fahrenheit",
    canonicalVpd: tentsListCanonicalVpd(rows, TENT, NOW),
  });
  return { view, calculated: tentsListCalculatedVpd(view, rows, "veg") };
}

describe("/tents calculated companion beside a stored VPD (Seat C P2-2 on #3135)", () => {
  it("keeps the companion when a CO2 row from another device shares the instant", () => {
    const { view, calculated } = calculatedFor([
      row("temperature_c", F77_IN_C, "dev-a"),
      row("humidity_pct", 55, "dev-a"),
      row("vpd_kpa", 1.1, "dev-a"),
      row("co2_ppm", 800, "dev-b"),
    ]);
    expect(view.metrics.find((m) => m.key === "vpd")?.origin).toBe("stored");
    expect(calculated).toMatchObject({ kpa: 1.43 });
  });

  it("keeps the companion when one device reports every row", () => {
    const { calculated } = calculatedFor([
      row("temperature_c", F77_IN_C, "dev-a"),
      row("humidity_pct", 55, "dev-a"),
      row("vpd_kpa", 1.1, "dev-a"),
      row("co2_ppm", 800, "dev-a"),
    ]);
    expect(calculated).toMatchObject({ kpa: 1.43 });
  });

  it("still withholds it when the temperature comes from another device", () => {
    const { calculated } = calculatedFor([
      row("temperature_c", F77_IN_C, "dev-b"),
      row("humidity_pct", 55, "dev-a"),
      row("vpd_kpa", 1.1, "dev-a"),
    ]);
    expect(calculated).toBeNull();
  });
});

/**
 * Seat C on #3135 at cb6b4fe4 (mutants C1-C4): the companion identity reads
 * the climate rows the card shows, the first temperature, RH and VPD row of
 * the cohort (the rows `snapshotFromReadings` selects), not every climate row
 * at the instant (the Copilot change ae16e57b).
 */
describe("/tents companion reads the selected climate rows (Seat C on #3135)", () => {
  const viewAndCalculated = (rows: ReturnType<typeof row>[]) => calculatedFor(rows);

  it("keeps the companion when a second RH row from another device follows the shown one", () => {
    const { view, calculated } = viewAndCalculated([
      row("temperature_c", F77_IN_C, "dev-a"),
      row("humidity_pct", 55, "dev-a"),
      row("vpd_kpa", 1.1, "dev-a"),
      row("humidity_pct", 70, "dev-b"),
    ]);
    expect(view.cohortVpdCapture).toBe(true);
    expect(calculated).toMatchObject({ kpa: 1.43 });
  });

  it("keeps the companion when a second temperature row from another device follows", () => {
    const { calculated } = viewAndCalculated([
      row("temperature_c", F77_IN_C, "dev-a"),
      row("humidity_pct", 55, "dev-a"),
      row("vpd_kpa", 1.1, "dev-a"),
      row("temperature_c", 22, "dev-b"),
    ]);
    expect(calculated).toMatchObject({ kpa: 1.43 });
  });

  it("keeps the companion beside a leaf-temperature row from another device", () => {
    const { calculated } = viewAndCalculated([
      row("temperature_c", F77_IN_C, "dev-a"),
      row("humidity_pct", 55, "dev-a"),
      row("vpd_kpa", 1.1, "dev-a"),
      row("temperature_leaf_c", 24, "dev-b"),
    ]);
    expect(calculated).toMatchObject({ kpa: 1.43 });
  });

  it("does not mark the stored VPD as the capture when the shown RH is another device's", () => {
    const { view, calculated } = viewAndCalculated([
      row("humidity_pct", 70, "dev-b"),
      row("temperature_c", F77_IN_C, "dev-a"),
      row("humidity_pct", 55, "dev-a"),
      row("vpd_kpa", 1.1, "dev-a"),
    ]);
    expect(view.cohortVpdCapture).toBeUndefined();
    expect(calculated).toBeNull();
  });

  it("does not mark it when the shown temperature is another device's", () => {
    const { view } = viewAndCalculated([
      row("temperature_c", 22, "dev-b"),
      row("temperature_c", F77_IN_C, "dev-a"),
      row("humidity_pct", 55, "dev-a"),
      row("vpd_kpa", 1.1, "dev-a"),
    ]);
    expect(view.cohortVpdCapture).toBeUndefined();
  });
});
