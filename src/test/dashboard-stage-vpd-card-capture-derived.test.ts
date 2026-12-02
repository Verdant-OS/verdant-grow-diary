/**
 * #3135 Seat A P3: the Dashboard Stage VPD card reads the capture-derived VPD
 * the alerts grade (`dashboardAlertSnapshot`, #3124), not the stored snapshot
 * VPD, so a manual temperature and RH with no stored VPD is not "—" there
 * (#3134). The rendered Dashboard harness mocks about 60 modules, so this pins
 * the card's value source in the page.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const DASHBOARD = readFileSync(resolve(__dirname, "../pages/Dashboard.tsx"), "utf8");

describe("Dashboard Stage VPD card value source (#3134)", () => {
  it("reads the capture-derived VPD the alerts grade", () => {
    // Through Tonight's fences (Copilot on #3135 at d98cc5f1): see
    // dashboard-stage-vpd-card-fences.test.ts for the rules themselves.
    expect(DASHBOARD).toMatch(
      /const stageVpd = dashboardStageCardVpd\(\s*snap,\s*dashboardAlertSnapshot,\s*Date\.now\(\),?\s*\);\s*const vpdValue = stageVpd\.value;\s*const stale = stageVpd\.stale;/,
    );
    expect(DASHBOARD).not.toMatch(/const vpdValue = snap\?\.vpd \?\? null;/);
    expect(DASHBOARD).not.toMatch(/const vpdValue = dashboardAlertSnapshot\?\.vpd \?\? null;/);
  });

  it("shows a stuck or unrealistic pair as invalid, not as a dash or a value", () => {
    expect(DASHBOARD).toMatch(/\{stageVpd\.invalid\s*\?\s*"Invalid"\s*:/);
    // The line names why (stuck inputs or an out-of-range VPD), Seat C P3.
    expect(DASHBOARD).toMatch(
      /stageVpd\.invalid\s*\?\s*dashboardStageVpdInvalidText\(stageVpd\.invalidReason \?\? "inputs"\)/,
    );
  });

  it("hides the target band next to Invalid (Seat C P3)", () => {
    expect(DASHBOARD).toMatch(
      /\{stageVpd\.invalid \? null : \(\s*<>\s*\{" "\}\s*<span className="text-muted-foreground">\(target \{rangeText\}\)<\/span>/,
    );
  });
});
