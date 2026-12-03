/**
 * #3135 follow-up: the Dashboard Stage VPD card painted a stale in-target VPD
 * green, because its badge keyed green on `classification === "in_target"`
 * alone while `classifyVpdAgainstStage` keeps that class for a stale reading.
 * The tone now goes through the shared `vpdMetricChipStatus` rule, which never
 * calls a stale reading ok.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { dashboardStageVpdTone } from "@/lib/dashboardStageVpdCardRules";
import { classifyVpdAgainstStage, vpdMetricChipStatus } from "@/lib/vpdStageTargetRules";

const DASHBOARD = readFileSync(resolve(__dirname, "../pages/Dashboard.tsx"), "utf8");

// 1.0 kPa sits inside the veg band; 0.1 and 3.0 sit below and above it.
const IN_TARGET = { value: 1.0, stage: "veg" } as const;

describe("Dashboard Stage VPD tone: stale is never green", () => {
  it("a fresh in-target VPD is green", () => {
    const vpd = classifyVpdAgainstStage({ ...IN_TARGET, stale: false });
    expect(vpd.classification).toBe("in_target");
    expect(dashboardStageVpdTone(vpd)).toBe("ok");
  });

  it("a stale in-target VPD is amber, not green", () => {
    const vpd = classifyVpdAgainstStage({ ...IN_TARGET, stale: true });
    // The class stays in_target for a stale reading; the tone must not.
    expect(vpd.classification).toBe("in_target");
    expect(vpdMetricChipStatus(vpd)).toBe("warn");
    expect(dashboardStageVpdTone(vpd)).toBe("warn");
  });

  it("out-of-target VPDs stay amber, fresh or stale", () => {
    for (const stale of [false, true]) {
      for (const value of [0.1, 3.0]) {
        const vpd = classifyVpdAgainstStage({ value, stage: "veg", stale });
        expect(["below_target", "above_target"]).toContain(vpd.classification);
        expect(dashboardStageVpdTone(vpd)).toBe("warn");
      }
    }
  });

  it("no value or no stage stays muted, fresh or stale", () => {
    for (const stale of [false, true]) {
      expect(
        dashboardStageVpdTone(classifyVpdAgainstStage({ value: null, stage: "veg", stale })),
      ).toBe("muted");
      expect(
        dashboardStageVpdTone(classifyVpdAgainstStage({ value: 1.0, stage: null, stale })),
      ).toBe("muted");
      expect(
        dashboardStageVpdTone(classifyVpdAgainstStage({ value: 1.0, stage: "harvest", stale })),
      ).toBe("muted");
    }
  });

  it("never returns green unless the shared chip rule says ok", () => {
    const stages = ["seedling", "veg", "flower", "late_flower", "harvest", null] as const;
    const values = [null, 0.1, 0.6, 1.0, 1.4, 3.0] as const;
    for (const stage of stages) {
      for (const value of values) {
        for (const stale of [false, true]) {
          const vpd = classifyVpdAgainstStage({ value, stage, stale });
          if (dashboardStageVpdTone(vpd) === "ok") {
            expect(vpdMetricChipStatus(vpd)).toBe("ok");
            expect(vpd.stale).toBe(false);
          }
        }
      }
    }
  });
});

describe("Dashboard Stage VPD badge wiring", () => {
  it("takes its tone from dashboardStageVpdTone(vpd)", () => {
    expect(DASHBOARD).toMatch(
      /const tone = dashboardStageVpdTone\(vpd\);\s*const toneCls =\s*tone === "ok"\s*\?\s*"border-emerald-500 text-emerald-600"/,
    );
  });

  it("no longer keys green on the in-target class alone", () => {
    expect(DASHBOARD).not.toMatch(
      /vpd\.classification === "in_target"\s*\?\s*"border-emerald-500 text-emerald-600"/,
    );
  });
});
