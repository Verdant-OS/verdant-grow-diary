import { describe, expect, it } from "vitest";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import { dashboardAlertContext } from "@/lib/dashboardRedesignRules";
import { buildDefaultThresholdAlerts } from "@/lib/defaultEnvironmentThresholds";
import { buildEnvironmentAlerts } from "@/lib/environmentAlerts";
import { compareSnapshotToTargets } from "@/lib/environmentTargetComparison";
import { evaluateSensorQuality } from "@/lib/sensorQuality";
import type { SensorSnapshot } from "@/lib/sensorSnapshot";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const format = (date: Date) => date.toISOString().slice(0, 10);

function snapshot(values: { temp: number; rh: number; vpd: number }): SensorSnapshot {
  return {
    source: "manual",
    ts: new Date(NOW - 60_000).toISOString(),
    soil: null,
    soil_ec: null,
    soil_temp: null,
    ppfd: null,
    co2: null,
    ...values,
  } as SensorSnapshot;
}

function rangeOf(reason: string, unit: "celsius" | "fahrenheit" = "celsius") {
  return dashboardAlertContext({ firstSeenAt: null, reason }, format, unit).range;
}

const EXTREMES = [
  { temp: 45, rh: 95, vpd: 4 },
  { temp: 5, rh: 5, vpd: 0.05 },
];

describe("dashboard alert ranges for every wording the alert rules store", () => {
  it("reads the two-word late flower range", () => {
    const reason =
      "Temperature is above the late flower target range. Observed 31.4°C (late flower range 18°C–26°C). Reading at 2026-12-30T11:59:00.000Z.";
    expect(rangeOf(reason)).toBe("Late flower range 18°C–26°C");
    expect(rangeOf(reason, "fahrenheit")).toBe("Late flower range 64.4°F–78.8°F");
  });

  it.each(["seedling", "veg", "preflower", "flower", "late_flower"])(
    "finds the range in every %s alert the rules build",
    (stage) => {
      const alerts = EXTREMES.flatMap((values) =>
        buildDefaultThresholdAlerts({ snapshot: snapshot(values), now: NOW, stage }),
      );
      expect(alerts).toHaveLength(6);
      for (const alert of alerts) {
        const range = rangeOf(alert.reason);
        expect(range, alert.reason).not.toBe(DASHBOARD_REDESIGN_COPY.alertRangeMissing);
        expect(range.toLowerCase()).toContain(`${stage.replace("_", " ")} range `);
      }
    },
  );

  it("finds the default range when no stage is known", () => {
    const alerts = EXTREMES.flatMap((values) =>
      buildDefaultThresholdAlerts({ snapshot: snapshot(values), now: NOW }),
    );
    expect(alerts).toHaveLength(6);
    for (const alert of alerts) expect(rangeOf(alert.reason)).toMatch(/^Default range /);
  });

  it.each([
    [{ min: 20, max: 26 }, "Configured target 20–26°C", "Configured target 68°F–78.8°F"],
    [{ min: null, max: 26 }, "Configured target ≤ 26°C", "Configured target ≤ 78.8°F"],
  ])("gives every bound of a stored configured target one unit", (temp, celsius, fahrenheit) => {
    const reading = snapshot({ temp: 31, rh: 50, vpd: 1 });
    const [alert, ...rest] = buildEnvironmentAlerts({
      snapshot: reading,
      quality: evaluateSensorQuality(reading, NOW),
      targets: compareSnapshotToTargets(reading, { temp }),
      now: NOW,
      includeConfiguredRangeInTargetBreachReason: true,
    });
    expect(rest).toEqual([]);
    expect(rangeOf(alert.reason)).toBe(celsius);
    expect(rangeOf(alert.reason, "fahrenheit")).toBe(fahrenheit);
  });

  it("still says so when the wording holds no range", () => {
    expect(rangeOf("Temperature is above the late flower target range.")).toBe(
      DASHBOARD_REDESIGN_COPY.alertRangeMissing,
    );
  });
});
