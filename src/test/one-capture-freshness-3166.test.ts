/**
 * #3166: one capture, one freshness state, on the tents list, tent Environment
 * block, and Dashboard header and strip.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stripSourceComments } from "@/test/utils/stripSourceComments";
import { CaptureFreshness } from "@/lib/captureFreshnessRules";
import {
  buildTentSnapshotView,
  type BuildTentSnapshotInput,
} from "@/lib/dashboardEnvironmentSnapshotViewModel";
import { dashboardStageCardVpd } from "@/lib/dashboardStageVpdCardRules";
import { resolveDashboardSensorBadgeStatus } from "@/lib/dashboardSensorEvidenceRules";
import { withCaptureDerivedVpd } from "@/lib/alertSnapshotDerivedVpdRules";
import { EMPTY_SNAPSHOT, type SensorSnapshot } from "@/lib/sensorSnapshot";
import { tentsListCanonicalVpd } from "@/lib/tentsListVpdRules";
import { calculateVPD } from "@/lib/sensors/calculateVPD";

const TENT = "bf057c45-60ae-4c60-8ce9-833eb326886a";
const NOW = Date.parse("2026-12-03T13:47:00.000Z");
const DEC3 = "2026-12-03T11:52:00.000Z";
const OCT30 = "2026-10-30T15:21:00.000Z";
const TEMP_C = ((84 - 32) * 5) / 9;

function row(metric: string, value: number, at: string, source: string): BuildTentSnapshotInput {
  return {
    id: `${metric}-${at}`,
    tent_id: TENT,
    metric,
    value,
    ts: at,
    captured_at: at,
    source,
    quality: "ok",
  };
}

describe("#3166 one freshness state per capture", () => {
  it("(a) the tents list card uses the newest capture, not the older stored cohort", () => {
    const older = [
      row("temperature_c", 31, OCT30, "manual"),
      row("humidity_pct", 40, OCT30, "manual"),
      row("vpd_kpa", 1.3, OCT30, "manual"),
    ];
    const newest: SensorSnapshot = {
      ...EMPTY_SNAPSHOT,
      source: "manual",
      ts: DEC3,
      temp: TEMP_C,
      rh: 40,
      vpd: null,
      tent_id: TENT,
      diary_evidence_ref: { id: "ql-dec3", entry_at: DEC3 },
    };
    const canonical = tentsListCanonicalVpd(older, TENT, NOW, {
      status: "ok",
      snapshot: newest,
    });
    const view = buildTentSnapshotView(older, "seedling", NOW, { canonicalVpd: canonical });
    const temp = view.metrics.find((metric) => metric.key === "temp");
    const rh = view.metrics.find((metric) => metric.key === "rh");
    const vpd = view.metrics.find((metric) => metric.key === "vpd");
    expect(temp?.display).toBe("84.0");
    expect(rh?.display).toBe("40.0");
    expect(vpd?.display).toBe("2.39");
    expect(vpd?.origin).toBe("calculated");
    expect(calculateVPD(TEMP_C, 40)).toBeCloseTo(2.39, 2);
    expect(view.lastUpdatedIso).toBe(DEC3);
    expect(view.sourceLabel).toBe("Manual");
    // The adopted newest climate is the cohort's own capture, so the VPD
    // caption still names Manual. Reverting the adoptedNewestClimate provenance
    // branch drops this.
    expect(view.cohortVpdProvenance).toBe("manual");
    const labels = [view.sourceLabel, ...view.metrics.map((metric) => metric.statusLabel)].filter(
      (label): label is string => !!label,
    );
    expect(labels.filter((label) => /stale|ago|oct/i.test(label))).toEqual([]);
    expect(view.metrics.every((metric) => metric.status !== "stale")).toBe(true);
  });

  it("(b) the tent Environment block has one freshness state for the displayed capture", () => {
    const freshDisplayed = CaptureFreshness.environmentHeaderForDisplayedClimate({
      sensorCapturedAt: OCT30,
      sensorStale: true,
      sensorSourceLabel: "Manual reading",
      manualTemp: true,
      manualRh: true,
      displayedCapturedAt: DEC3,
      displayedSource: "manual",
      nowMs: NOW,
    });
    expect(freshDisplayed.capturedAt).toBe(DEC3);
    expect(freshDisplayed.stale).toBe(false);
    expect(freshDisplayed.sourceLabel).toBe("Manual reading");
    const sensorOnly = CaptureFreshness.environmentHeaderForDisplayedClimate({
      sensorCapturedAt: OCT30,
      sensorStale: true,
      sensorSourceLabel: "Manual reading",
      manualTemp: false,
      manualRh: false,
      displayedCapturedAt: DEC3,
      displayedSource: "manual",
      nowMs: NOW,
    });
    expect(sensorOnly.capturedAt).toBe(OCT30);
    expect(sensorOnly.stale).toBe(true);
    expect(sensorOnly.sourceLabel).toBe("Manual reading");
    const agedAt = new Date(NOW - 25 * 60 * 60 * 1000).toISOString();
    const agedDisplayed = CaptureFreshness.environmentHeaderForDisplayedClimate({
      sensorCapturedAt: OCT30,
      sensorStale: false,
      sensorSourceLabel: "Live",
      manualTemp: true,
      manualRh: true,
      displayedCapturedAt: agedAt,
      displayedSource: "manual",
      nowMs: NOW,
    });
    expect(agedDisplayed.capturedAt).toBe(agedAt);
    expect(agedDisplayed.stale).toBe(true);
    expect(agedDisplayed.sourceLabel).toBe("Manual reading");
    const liveAt = new Date(NOW - 5 * 60 * 1000).toISOString();
    const liveDisplayed = CaptureFreshness.environmentHeaderForDisplayedClimate({
      sensorCapturedAt: OCT30,
      sensorStale: true,
      sensorSourceLabel: "Live",
      manualTemp: true,
      manualRh: true,
      displayedCapturedAt: liveAt,
      displayedSource: "live",
      nowMs: NOW,
    });
    expect(liveDisplayed.capturedAt).toBe(liveAt);
    expect(liveDisplayed.stale).toBe(false);
    expect(liveDisplayed.sourceLabel).toBe("Live");
    const manualSourceDefault = CaptureFreshness.environmentHeaderForDisplayedClimate({
      sensorCapturedAt: OCT30,
      sensorStale: true,
      sensorSourceLabel: "Live",
      manualTemp: true,
      manualRh: true,
      displayedCapturedAt: DEC3,
      displayedSource: null,
      nowMs: NOW,
    });
    expect(manualSourceDefault.capturedAt).toBe(DEC3);
    expect(manualSourceDefault.stale).toBe(false);
    expect(manualSourceDefault.sourceLabel).toBe("Manual reading");
    const missingDisplayedTime = CaptureFreshness.environmentHeaderForDisplayedClimate({
      sensorCapturedAt: OCT30,
      sensorStale: true,
      sensorSourceLabel: "Live",
      manualTemp: true,
      manualRh: true,
      displayedCapturedAt: null,
      displayedSource: "manual",
      nowMs: NOW,
    });
    expect(missingDisplayedTime.capturedAt).toBe(OCT30);
    expect(missingDisplayedTime.stale).toBe(true);
    expect(missingDisplayedTime.sourceLabel).toBe("Live");
    const freshSensor = CaptureFreshness.environmentHeaderForDisplayedClimate({
      sensorCapturedAt: DEC3,
      sensorStale: false,
      sensorSourceLabel: "Live",
      manualTemp: false,
      manualRh: false,
      displayedCapturedAt: OCT30,
      displayedSource: "manual",
      nowMs: NOW,
    });
    expect(freshSensor.capturedAt).toBe(DEC3);
    expect(freshSensor.stale).toBe(false);
    expect(freshSensor.sourceLabel).toBe("Live");
    for (const only of [
      { manualTemp: true, manualRh: false },
      { manualTemp: false, manualRh: true },
    ]) {
      const oneMetric = CaptureFreshness.environmentHeaderForDisplayedClimate({
        sensorCapturedAt: OCT30,
        sensorStale: true,
        sensorSourceLabel: "Live",
        manualTemp: only.manualTemp,
        manualRh: only.manualRh,
        displayedCapturedAt: DEC3,
        displayedSource: "manual",
        nowMs: NOW,
      });
      expect(oneMetric.capturedAt).toBe(OCT30);
      expect(oneMetric.stale).toBe(true);
      expect(oneMetric.sourceLabel).toBe("Live");
    }
    const detail = stripSourceComments(readFileSync("src/pages/TentDetail.tsx", "utf8"));
    expect(detail).toContain(
      "const environmentHeader = CaptureFreshness.environmentHeaderForDisplayedClimate(",
    );
    const header = detail.match(/<h2[^>]*>Environment<\/h2>[\s\S]*?SensorSnapshotTruthStrip/);
    expect(header?.[0]).toContain("environmentHeader.capturedAt");
    expect(header?.[0]).toContain("environmentHeader.stale");
    expect(header?.[0]).toContain("environmentHeader.sourceLabel");
    expect(header?.[0]).not.toContain("sensorHeader.capturedAt");
    expect(header?.[0]).not.toContain("sensorHeader.stale");
    expect(header?.[0]).not.toContain("sensorHeader.sourceLabel");
    const rules = stripSourceComments(readFileSync("src/lib/captureFreshnessRules.ts", "utf8"));
    expect(rules).toContain(
      "displayedCapturedAt: bothClimateFromDisplayedCapture ? input.displayedCapturedAt : null,",
    );
    expect(rules).toContain(
      'displayedSource: bothClimateFromDisplayedCapture ? (input.displayedSource ?? "manual") : null,',
    );
    expect(rules).toContain('const source = input.displayedSource ?? "manual";');
  });

  it("(c) the Dashboard header and strip agree, and the stage card uses that state", () => {
    const olderManual = {
      source: "manual",
      ts: OCT30,
      capturedAt: OCT30,
    };
    const newestManual = {
      source: "manual",
      ts: DEC3,
      capturedAt: DEC3,
    };
    const shared = CaptureFreshness.newestReading([newestManual], [olderManual]);
    expect(shared?.capturedAt).toBe(DEC3);
    const header = resolveDashboardSensorBadgeStatus(shared, NOW);
    const strip = resolveDashboardSensorBadgeStatus(shared, NOW);
    expect(header).toBe("usable");
    expect(strip).toBe(header);
    const manualCapture: SensorSnapshot = {
      ...EMPTY_SNAPSHOT,
      source: "manual",
      ts: DEC3,
      temp: TEMP_C,
      rh: 40,
      vpd: null,
    };
    const stage = dashboardStageCardVpd(manualCapture, withCaptureDerivedVpd(manualCapture), NOW);
    expect(stage.stale).toBe(header !== "usable");
    expect(stage.value).toBeCloseTo(2.39, 2);
    const agedAt = new Date(NOW - 20 * 60 * 60 * 1000).toISOString();
    const agedManual: SensorSnapshot = { ...manualCapture, ts: agedAt };
    const aged = dashboardStageCardVpd(agedManual, withCaptureDerivedVpd(agedManual), NOW);
    expect(aged.stale).toBe(CaptureFreshness.stale(agedAt, NOW, "manual"));
    expect(aged.stale).toBe(false);
    const stageSrc = readFileSync("src/lib/dashboardStageVpdCardRules.ts", "utf8");
    expect(stageSrc.match(/CaptureFreshness\.stale\(/g)?.length).toBe(2);
    const dashboard = readFileSync("src/pages/Dashboard.tsx", "utf8");
    expect(dashboard).toContain("CaptureFreshness.newestReading");
    expect(dashboard.match(/resolveDashboardSensorBadgeStatus\(sharedLatest/g)?.length).toBe(2);
  });
});
