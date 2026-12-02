/**
 * QA round 1 on b8580e3a (2026-12-02): two minutes after a Quick Log reading
 * of 84°F and 40% RH, the Alerts page said "No snapshot available" while the
 * Dashboard and the tent page showed the reading. The Alerts page's snapshot
 * must join Quick Log manuals the way the Dashboard does (#2821), keep the
 * reading labeled as manual Quick Log evidence, and keep "No snapshot
 * available" for a tent with no reading at all.
 */
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SnapshotState } from "@/hooks/useLatestSensorSnapshot";
import type { SensorReading } from "@/mock";
import { EMPTY_SNAPSHOT } from "@/lib/sensorSnapshot";
import { sensorReadingFromQuickLogEnvironmentRow } from "@/lib/sensorsQuickLogManualSeriesRules";
import AlertsEmptyStateSnapshotCta from "@/components/AlertsEmptyStateSnapshotCta";

const TENT = "11111111-1111-4111-8111-111111111111";
const NOW_ISO = "2026-12-02T02:05:00.000Z";
const NOW_MS = Date.parse(NOW_ISO);
const FRESH_AT = new Date(NOW_MS - 2 * 60_000).toISOString();

const h = vi.hoisted(() => ({
  state: null as SnapshotState | null,
  manuals: [] as SensorReading[],
}));
vi.mock("@/hooks/useGrowData", () => ({
  useGrowTents: () => ({ data: [{ id: "11111111-1111-4111-8111-111111111111", stage: "veg" }] }),
}));
vi.mock("@/hooks/useLatestSensorSnapshot", () => ({ useLatestSensorSnapshot: () => h.state }));
vi.mock("@/hooks/useSensorsQuickLogManualReadings", () => ({
  useSensorsQuickLogManualReadings: () => ({ data: h.manuals }),
}));
vi.mock("@/lib/react-router-compat", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

function freshQuickLog(): SensorReading {
  const reading = sensorReadingFromQuickLogEnvironmentRow(
    {
      id: "env-fresh",
      plant_id: null,
      tent_id: TENT,
      occurred_at: FRESH_AT,
      event_type: "environment",
      source: "manual",
      environment: { temperature_c: ((84 - 32) * 5) / 9, humidity_pct: 40, vpd_kpa: null },
    },
    new Date(NOW_MS),
  );
  if (!reading) throw new Error("fixture did not project");
  return reading;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW_ISO));
  h.state = { status: "ok", snapshot: EMPTY_SNAPSHOT };
  h.manuals = [];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Alerts empty state after a fresh Quick Log reading", () => {
  it("names the Quick Log reading instead of 'No snapshot available'", () => {
    h.manuals = [freshQuickLog()];
    render(<AlertsEmptyStateSnapshotCta growId="grow-a" />);
    const cta = screen.getByTestId("alerts-empty-state-snapshot-cta");
    expect(cta).not.toHaveTextContent("No snapshot available");
    expect(cta).toHaveTextContent("Quick Log");
    expect(cta).toHaveAttribute("data-kind", "context-only");
  });

  it("still says 'No snapshot available' when the tent has no reading", () => {
    render(<AlertsEmptyStateSnapshotCta growId="grow-a" />);
    expect(screen.getByTestId("alerts-empty-state-snapshot-cta")).toHaveTextContent(
      "No snapshot available",
    );
  });
});
