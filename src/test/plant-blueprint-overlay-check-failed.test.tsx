/**
 * PlantBlueprintOverlaySection when the server plan check fails. A grower the
 * client sees as Craft or Founder gets a "couldn't confirm your plan" note
 * with Retry, not the upgrade card, and still no Blueprint readings.
 * A real "no plan" verdict keeps the upgrade card.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { BLUEPRINT_ACCESS_CHECK_FAILED_COPY } from "@/constants/blueprintAccessCopy";

const entitlementsMock = vi.fn();
const snapshotMock = vi.fn();
const rootZoneMock = vi.fn();
const serverAccessMock = vi.fn();

vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => entitlementsMock(),
}));
vi.mock("@/hooks/useLatestSensorSnapshot", () => ({
  useLatestSensorSnapshot: (...args: unknown[]) => snapshotMock(...args),
}));
vi.mock("@/hooks/useRootZoneObservations", () => ({
  useRootZoneObservations: (...args: unknown[]) => rootZoneMock(...args),
}));
vi.mock("@/hooks/useBlueprintServerAccess", () => ({
  useBlueprintServerAccess: (enabled: boolean, planKey: string) =>
    serverAccessMock(enabled, planKey),
}));

const trackSpy = vi.hoisted(() => vi.fn());
vi.mock("@/lib/funnelAnalytics", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/funnelAnalytics")>();
  return { ...real, trackFunnelEvent: trackSpy };
});

import { PlantBlueprintOverlaySection } from "@/components/PlantBlueprintOverlaySection";
import { EMPTY_SNAPSHOT } from "@/lib/sensorSnapshot";

function founder() {
  return {
    entitlement: {
      isActive: true,
      effectivePlanId: "founder_lifetime",
      displayPlanId: "founder_lifetime",
      capabilities: { blueprint: true },
    },
    loading: false,
    lookupFailed: false,
  };
}

const failedCheck = (retry: () => void = vi.fn()) => ({
  allowed: false,
  pending: false,
  failed: true as const,
  retry,
});

const renderSection = () =>
  render(
    <MemoryRouter>
      <PlantBlueprintOverlaySection growId="g1" tentId="t1" plantId="p1" stage="veg" />
    </MemoryRouter>,
  );

beforeEach(() => {
  snapshotMock.mockReset().mockReturnValue({ status: "ok", snapshot: EMPTY_SNAPSHOT });
  rootZoneMock.mockReset().mockReturnValue({ observations: [] });
  serverAccessMock.mockReset();
  entitlementsMock.mockReset().mockReturnValue(founder());
  trackSpy.mockClear();
});

describe("PlantBlueprintOverlaySection — server check failed", () => {
  it("shows the couldn't-confirm note instead of the upgrade card", () => {
    serverAccessMock.mockReturnValue(failedCheck());
    renderSection();
    expect(screen.getByTestId("pro-blueprint-check-failed")).toBeTruthy();
    expect(screen.getByText(BLUEPRINT_ACCESS_CHECK_FAILED_COPY.title)).toBeTruthy();
    expect(screen.queryByTestId("pro-blueprint-paywall")).toBeNull();
    expect(screen.queryByTestId("pro-blueprint-locked")).toBeNull();
    expect(screen.queryByTestId("pro-blueprint-overlay")).toBeNull();
  });

  it("loads no Blueprint readings when the check failed", () => {
    serverAccessMock.mockReturnValue(failedCheck());
    renderSection();
    expect(snapshotMock).toHaveBeenLastCalledWith(null, []);
    expect(rootZoneMock).toHaveBeenLastCalledWith(null);
  });

  it("Retry asks the server again", () => {
    const retry = vi.fn();
    serverAccessMock.mockReturnValue(failedCheck(retry));
    renderSection();
    fireEvent.click(screen.getByTestId("pro-blueprint-check-retry"));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("does not count a paywall impression for a failed check", () => {
    serverAccessMock.mockReturnValue(failedCheck());
    renderSection();
    expect(trackSpy).not.toHaveBeenCalledWith("paywall_viewed", expect.anything());
  });

  it("keeps the upgrade card on a real no-plan verdict", () => {
    serverAccessMock.mockReturnValue({ allowed: false, pending: false });
    renderSection();
    expect(screen.getByTestId("pro-blueprint-paywall")).toBeTruthy();
    expect(screen.queryByTestId("pro-blueprint-check-failed")).toBeNull();
  });
});
