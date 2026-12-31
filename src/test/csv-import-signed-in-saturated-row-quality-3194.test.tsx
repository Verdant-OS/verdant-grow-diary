/**
 * Signed-in /sensors#csv-import preview must show a per-row quality label
 * for a saturated 0/100 run. Warning stays; confirm stays available.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EnvironmentCsvImportModal } from "@/components/EnvironmentCsvImportModal";
import { ENVIRONMENT_CSV_SATURATED_RUN_TEST_ID } from "@/lib/environmentCsvSaturatedRunRules";

const RUN_START = 6;
const RUN_END = 19;
const ROW_COUNT = 26;

function minute(index: number): string {
  const h = String(Math.floor(index / 60)).padStart(2, "0");
  const m = String(index % 60).padStart(2, "0");
  return `2026-06-01T${h}:${m}:00Z`;
}

function humidityCsv(): string {
  const values = [...Array(5).fill(55), ...Array(14).fill(100), ...Array(7).fill(56)];
  return [
    "Timestamp,Temp(°C),RH",
    ...values.map((value, index) => `${minute(index)},24.0,${value}`),
  ].join("\n");
}

function soilCsv(): string {
  const values = [...Array(5).fill(40), ...Array(14).fill(0), ...Array(7).fill(41)];
  return [
    "Timestamp,Temperature (C),Humidity,Soil Moisture (%)",
    ...values.map((value, index) => `${minute(index)},24.0,55,${value}`),
  ].join("\n");
}

async function openFile(csv: string) {
  const onConfirm = vi.fn().mockResolvedValue({ insertedCount: 0, error: null });
  render(<EnvironmentCsvImportModal open onOpenChange={() => {}} onConfirm={onConfirm} />);
  const input = screen.getByTestId("csv-import-file-input") as HTMLInputElement;
  Object.defineProperty(input, "files", {
    value: [new File([csv], "saturated-run.csv", { type: "text/csv" })],
  });
  fireEvent.change(input);
  await waitFor(() => expect(screen.getByTestId("csv-import-preview")).toBeTruthy());
  return onConfirm;
}

describe("signed-in CSV import preview per-row saturated-run quality", () => {
  afterEach(cleanup);

  it("labels exactly the 100% humidity run rows suspect and the rest ok", async () => {
    const onConfirm = await openFile(humidityCsv());

    expect(screen.getByTestId(ENVIRONMENT_CSV_SATURATED_RUN_TEST_ID)).toBeTruthy();
    expect(screen.getByTestId("csv-import-confirm")).not.toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();

    const preview = screen.getByTestId("csv-import-row-preview");
    expect(preview.querySelectorAll("[data-testid^='csv-import-row-quality-']")).toHaveLength(
      ROW_COUNT,
    );

    for (let rowNumber = 1; rowNumber <= ROW_COUNT; rowNumber += 1) {
      const node = screen.getByTestId(`csv-import-row-quality-${rowNumber}`);
      const inRun = rowNumber >= RUN_START && rowNumber <= RUN_END;
      expect(node).toHaveTextContent(inRun ? /suspect/i : /\bok\b/i);
      expect(node.getAttribute("aria-label") ?? node.textContent ?? "").toMatch(
        inRun ? /suspect/i : /\bok\b/i,
      );
      if (inRun) {
        expect(node).not.toHaveTextContent(/\bok\b/i);
      } else {
        expect(node).not.toHaveTextContent(/suspect/i);
      }
    }
  });

  it("labels exactly the 0% soil-moisture run rows suspect and the rest ok", async () => {
    const onConfirm = await openFile(soilCsv());

    expect(screen.getByTestId(ENVIRONMENT_CSV_SATURATED_RUN_TEST_ID)).toBeTruthy();
    expect(screen.getByTestId("csv-import-confirm")).not.toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();

    for (let rowNumber = 1; rowNumber <= ROW_COUNT; rowNumber += 1) {
      const node = screen.getByTestId(`csv-import-row-quality-${rowNumber}`);
      const inRun = rowNumber >= RUN_START && rowNumber <= RUN_END;
      expect(node).toHaveTextContent(inRun ? /suspect/i : /\bok\b/i);
      if (inRun) {
        expect(node).not.toHaveTextContent(/\bok\b/i);
      } else {
        expect(node).not.toHaveTextContent(/suspect/i);
      }
    }
  });
});
