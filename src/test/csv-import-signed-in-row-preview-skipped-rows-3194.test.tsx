/**
 * Signed-in CSV import pager caption must count valid preview rows, not mix
 * original file row numbers with the valid-row total. Skipped rows stay out
 * of both numbers.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EnvironmentCsvImportModal } from "@/components/EnvironmentCsvImportModal";

const FILE_ROWS = 140;
const VALID_ROWS = 126;

function csvWithSkippedRows(): string {
  const lines = ["Timestamp,Temp(°C),RH"];
  for (let rowNumber = 1; rowNumber <= FILE_ROWS; rowNumber += 1) {
    if (rowNumber % 10 === 0) {
      lines.push(`not-a-time,24.0,55`);
      continue;
    }
    const minute = String(rowNumber % 60).padStart(2, "0");
    lines.push(`2026-06-01T01:${minute}:00Z,24.0,55`);
  }
  return lines.join("\n");
}

describe("signed-in CSV import pager caption with skipped rows", () => {
  afterEach(cleanup);

  it("shows valid-row positions and keeps focus on a usable pager button", async () => {
    const onConfirm = vi.fn().mockResolvedValue({ insertedCount: 0, error: null });
    render(<EnvironmentCsvImportModal open onOpenChange={() => {}} onConfirm={onConfirm} />);
    const input = screen.getByTestId("csv-import-file-input") as HTMLInputElement;
    Object.defineProperty(input, "files", {
      value: [new File([csvWithSkippedRows()], "skipped-rows.csv", { type: "text/csv" })],
    });
    fireEvent.change(input);
    await waitFor(() => expect(screen.getByTestId("csv-import-preview")).toBeTruthy());

    const range = screen.getByTestId("csv-import-row-preview-range");
    expect(range).toHaveAttribute("aria-live", "polite");
    expect(range).toHaveTextContent(`Rows 1–50 of ${VALID_ROWS}`);
    expect(range).not.toHaveTextContent(/of 140/);
    expect(range).not.toHaveTextContent(/Rows 1–55/);

    const next = screen.getByTestId("csv-import-row-preview-next");
    next.focus();
    fireEvent.click(next);
    expect(screen.getByTestId("csv-import-row-preview-range")).toHaveTextContent(
      `Rows 51–100 of ${VALID_ROWS}`,
    );

    fireEvent.click(screen.getByTestId("csv-import-row-preview-next"));
    const lastRange = screen.getByTestId("csv-import-row-preview-range");
    expect(lastRange).toHaveTextContent(`Rows 101–${VALID_ROWS} of ${VALID_ROWS}`);
    expect(lastRange).not.toHaveTextContent(/112–139/);
    expect(screen.getByTestId("csv-import-row-preview-next")).toBeDisabled();
    expect(screen.getByTestId("csv-import-row-preview-prev")).toHaveFocus();

    const prev = screen.getByTestId("csv-import-row-preview-prev");
    fireEvent.click(prev);
    fireEvent.click(screen.getByTestId("csv-import-row-preview-prev"));
    expect(screen.getByTestId("csv-import-row-preview-range")).toHaveTextContent(
      `Rows 1–50 of ${VALID_ROWS}`,
    );
    expect(screen.getByTestId("csv-import-row-preview-prev")).toBeDisabled();
    expect(screen.getByTestId("csv-import-row-preview-next")).toHaveFocus();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
