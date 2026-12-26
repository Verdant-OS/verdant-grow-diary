/**
 * Issue #2920 — Sensor CSV import preview omits the calculated label for derived VPD.
 *
 * Blank vpd_kpa with valid temp/RH must show the computed VPD as calculated.
 * Explicit vpd_kpa must keep the supplied value without a calculated label.
 * Missing or invalid temp/RH with blank vpd_kpa must not fabricate VPD.
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { EnvironmentCsvImportModal } from "@/components/EnvironmentCsvImportModal";
import { formatCsvPreviewRow } from "@/lib/environmentCsvPreviewCopyRules";
import { computeVpdKpa, parseEnvironmentCSVText } from "@/lib/csvParser";

const ISSUE_CSV = [
  "timestamp,temp_f,humidity_pct,vpd_kpa,co2_ppm,ppfd",
  "2026-11-07T11:41:00-06:00,75.2,55,,650,450",
  "2026-11-07T11:46:00-06:00,77,56,,660,460",
].join("\n");

const SUPPLIED_CSV = [
  "timestamp,temp_f,humidity_pct,vpd_kpa,co2_ppm,ppfd",
  "2026-11-07T11:41:00-06:00,75.2,55,1.11,650,450",
].join("\n");

function fahrenheitToC(tempF: number): number {
  return (tempF - 32) * (5 / 9);
}

function previewKpa(tempF: number, humidityPct: number): string {
  return computeVpdKpa(fahrenheitToC(tempF), humidityPct).toFixed(2);
}

async function openPreview(csv: string) {
  render(
    <MemoryRouter>
      <EnvironmentCsvImportModal
        open
        onOpenChange={() => {}}
        onConfirm={async () => ({ insertedCount: 0, error: null })}
      />
    </MemoryRouter>,
  );
  const input = screen.getByTestId("csv-import-file-input") as HTMLInputElement;
  Object.defineProperty(input, "files", {
    value: [new File([csv], "export.csv", { type: "text/csv" })],
  });
  fireEvent.change(input);
  await waitFor(() => {
    expect(
      screen.queryByTestId("csv-import-preview") ||
        screen.queryByTestId("csv-import-unit-confirm") ||
        screen.queryByTestId("csv-import-error"),
    ).toBeTruthy();
  });
  const unit = screen.queryByTestId("csv-import-unit-f");
  if (unit) fireEvent.click(unit);
  await waitFor(() => {
    expect(screen.getByTestId("csv-import-preview")).toBeTruthy();
  });
  return screen.getByTestId("csv-import-row-preview").textContent ?? "";
}

describe("CSV import preview calculated VPD (#2920)", () => {
  it("labels derived VPD as calculated when vpd_kpa is blank and temp/RH are valid", async () => {
    const parsed = parseEnvironmentCSVText(ISSUE_CSV);
    expect(parsed.validRows).toHaveLength(2);
    expect(parsed.validRows[0]?.vpd_source).toBe("derived");
    expect(parsed.validRows[0]?.vpd_kpa).toBeCloseTo(computeVpdKpa(fahrenheitToC(75.2), 55), 3);

    const first = formatCsvPreviewRow(parsed.validRows[0]!);
    const second = formatCsvPreviewRow(parsed.validRows[1]!);
    expect(first).toContain(`${previewKpa(75.2, 55)} kPa VPD`);
    expect(first.toLowerCase()).toContain("calculated");
    expect(second).toContain(`${previewKpa(77, 56)} kPa VPD`);
    expect(second.toLowerCase()).toContain("calculated");

    const preview = await openPreview(ISSUE_CSV);
    expect(preview).toContain(`${previewKpa(75.2, 55)} kPa VPD`);
    expect(preview.toLowerCase()).toContain("calculated");
  });

  it("shows explicitly supplied vpd_kpa without a calculated label", async () => {
    const parsed = parseEnvironmentCSVText(SUPPLIED_CSV);
    expect(parsed.validRows[0]?.vpd_source).toBe("csv");
    expect(parsed.validRows[0]?.vpd_kpa).toBe(1.11);

    const copy = formatCsvPreviewRow(parsed.validRows[0]!);
    expect(copy).toContain("1.11 kPa VPD");
    expect(copy.toLowerCase()).not.toContain("calculated");

    const preview = await openPreview(SUPPLIED_CSV);
    expect(preview).toContain("1.11 kPa VPD");
    expect(preview.toLowerCase()).not.toContain("calculated");
  });

  it("does not fabricate VPD when temp or RH is missing or invalid and vpd_kpa is blank", async () => {
    const missingRh = parseEnvironmentCSVText(
      "timestamp,temp_f,humidity_pct,vpd_kpa\n2026-11-07T11:41:00-06:00,75.2,,\n",
    );
    const missingTemp = parseEnvironmentCSVText(
      "timestamp,temp_f,humidity_pct,vpd_kpa\n2026-11-07T11:41:00-06:00,,55,\n",
    );

    for (const parsed of [missingRh, missingTemp]) {
      expect(parsed.validRows).toHaveLength(1);
      expect(parsed.validRows[0]?.vpd_kpa).toBeNull();
      expect(parsed.validRows[0]?.vpd_source).toBeNull();
      const copy = formatCsvPreviewRow(parsed.validRows[0]!);
      expect(copy).not.toContain("kPa VPD");
      expect(copy.toLowerCase()).not.toContain("calculated");
    }

    const invalidRh = parseEnvironmentCSVText(
      [
        "timestamp,temp_f,humidity_pct,vpd_kpa",
        "2026-11-07T11:41:00-06:00,75.2,n/a,",
        "2026-11-07T11:46:00-06:00,77,56,",
      ].join("\n"),
    );
    const invalidTemp = parseEnvironmentCSVText(
      [
        "timestamp,temp_f,humidity_pct,vpd_kpa",
        "2026-11-07T11:41:00-06:00,nope,55,",
        "2026-11-07T11:46:00-06:00,77,56,",
      ].join("\n"),
    );
    expect(invalidRh.skippedRows).toEqual([{ rowNumber: 1, reason: "invalid_humidity" }]);
    expect(invalidTemp.skippedRows).toEqual([{ rowNumber: 1, reason: "invalid_temperature" }]);
    expect(invalidRh.validRows).toHaveLength(1);
    expect(invalidTemp.validRows).toHaveLength(1);
    expect(invalidRh.validRows[0]?.humidity_pct).toBe(56);
    expect(invalidTemp.validRows[0]?.temperature_c).not.toBeNull();

    const preview = await openPreview(
      "timestamp,temp_f,humidity_pct,vpd_kpa\n2026-11-07T11:41:00-06:00,75.2,,\n",
    );
    expect(preview).not.toContain("kPa VPD");
    expect(preview.toLowerCase()).not.toContain("calculated");
  });
});
