import { describe, expect, it } from "vitest";
import {
  buildDashboardReadingTiles,
  dashboardPpfdSlotFromRows,
  withDashboardPpfdSlot,
} from "@/lib/dashboardRedesignRules";
import type { DashboardSensorEvidenceRow } from "@/lib/dashboardSensorEvidenceRules";

const NOW = Date.parse("2026-12-29T18:00:00.000Z");

function ppfdRow(
  overrides: Partial<DashboardSensorEvidenceRow> & Pick<DashboardSensorEvidenceRow, "value">,
): DashboardSensorEvidenceRow {
  return {
    tent_id: "tent-a",
    ts: "2026-12-29T17:58:00.000Z",
    captured_at: "2026-12-29T17:58:00.000Z",
    metric: "ppfd",
    source: "manual",
    quality: "ok",
    ...overrides,
  };
}

describe("dashboard redesign PPFD light tile", () => {
  it("shows the newest saved PPFD instead of a permanent missing state", () => {
    const slot = dashboardPpfdSlotFromRows(
      [
        ppfdRow({
          value: 400,
          captured_at: "2026-12-29T17:40:00.000Z",
          ts: "2026-12-29T17:40:00.000Z",
        }),
        ppfdRow({ value: 640 }),
      ],
      NOW,
    );
    expect(slot?.value).toBe("640 µmol");
    expect(slot?.source).toBe("manual");
    const tiles = buildDashboardReadingTiles(withDashboardPpfdSlot([], slot));
    expect(tiles.find((tile) => tile.label === "LIGHT")).toMatchObject({
      value: "640 µmol",
      word: "fresh",
    });
  });

  it("keeps an honest missing state when no PPFD row exists", () => {
    expect(dashboardPpfdSlotFromRows([], NOW)).toBeNull();
    const tiles = buildDashboardReadingTiles(withDashboardPpfdSlot([], null));
    expect(tiles.find((tile) => tile.label === "LIGHT")).toMatchObject({
      value: null,
      word: "missing",
    });
  });

  it("does not trust an implausible PPFD", () => {
    const slot = dashboardPpfdSlotFromRows([ppfdRow({ value: 9000 })], NOW);
    expect(slot?.source).toBe("invalid");
    const tiles = buildDashboardReadingTiles(withDashboardPpfdSlot([], slot));
    expect(tiles.find((tile) => tile.label === "LIGHT")?.word).toBe("not trusted");
  });
});
