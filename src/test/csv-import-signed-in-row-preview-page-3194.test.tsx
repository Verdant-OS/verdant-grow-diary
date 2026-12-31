/**
 * Signed-in CSV import preview pages the row list so a long file does not
 * mount every valid row. A saturated run that starts after the first page
 * stays reachable, and those rows still show suspect.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EnvironmentCsvImportModal } from "@/components/EnvironmentCsvImportModal";
import { CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE } from "@/constants/csvImportRowPreviewCopy";

const ROW_COUNT = 62;
const RUN_START = 49;
const RUN_END = 60;

function minute(index: number): string {
  const h = String(Math.floor(index / 60)).padStart(2, "0");
  const m = String(index % 60).padStart(2, "0");
  return `2026-06-01T${h}:${m}:00Z`;
}

function csv(): string {
  const values = Array.from({ length: ROW_COUNT }, (_, index) => {
    const rowNumber = index + 1;
    return rowNumber >= RUN_START && rowNumber <= RUN_END ? 100 : 55;
  });
  return [
    "Timestamp,Temp(°C),RH",
    ...values.map((value, index) => `${minute(index)},24.0,${value}`),
  ].join("\n");
}

describe("signed-in CSV import row preview paging", () => {
  afterEach(cleanup);

  it("mounts one page at a time and keeps later run rows labeled suspect", async () => {
    const onConfirm = vi.fn().mockResolvedValue({ insertedCount: 0, error: null });
    render(<EnvironmentCsvImportModal open onOpenChange={() => {}} onConfirm={onConfirm} />);
    const input = screen.getByTestId("csv-import-file-input") as HTMLInputElement;
    Object.defineProperty(input, "files", {
      value: [new File([csv()], "paged-run.csv", { type: "text/csv" })],
    });
    fireEvent.change(input);
    await waitFor(() => expect(screen.getByTestId("csv-import-preview")).toBeTruthy());

    const preview = screen.getByTestId("csv-import-row-preview");
    expect(preview.querySelectorAll("[data-testid^='csv-import-row-quality-']")).toHaveLength(
      CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE,
    );
    expect(screen.getByTestId("csv-import-row-quality-49")).toHaveTextContent(/suspect/i);
    expect(screen.getByTestId("csv-import-row-quality-50")).toHaveTextContent(/suspect/i);
    expect(screen.queryByTestId("csv-import-row-quality-51")).toBeNull();
    expect(screen.getByTestId("csv-import-row-preview-range")).toHaveTextContent(
      `Rows 1–${CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE} of ${ROW_COUNT}`,
    );

    fireEvent.click(screen.getByTestId("csv-import-row-preview-next"));

    expect(preview.querySelectorAll("[data-testid^='csv-import-row-quality-']")).toHaveLength(
      ROW_COUNT - CSV_IMPORT_ROW_PREVIEW_PAGE_SIZE,
    );
    expect(screen.queryByTestId("csv-import-row-quality-1")).toBeNull();
    for (let rowNumber = 51; rowNumber <= RUN_END; rowNumber += 1) {
      expect(screen.getByTestId(`csv-import-row-quality-${rowNumber}`)).toHaveTextContent(
        /suspect/i,
      );
    }
    expect(screen.getByTestId("csv-import-row-quality-61")).toHaveTextContent(/\bok\b/i);
    expect(screen.getByTestId("csv-import-confirm")).not.toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
