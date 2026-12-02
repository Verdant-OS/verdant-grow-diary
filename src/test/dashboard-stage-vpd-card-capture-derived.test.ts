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
    expect(DASHBOARD).toMatch(/const vpdValue = dashboardAlertSnapshot\?\.vpd \?\? null;/);
    expect(DASHBOARD).not.toMatch(/const vpdValue = snap\?\.vpd \?\? null;/);
  });
});
