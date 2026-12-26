/**
 * Issue #3220 follow-up: an EC-only file whose only soil EC cell is an
 * ambiguous comma group must still name that row when import cannot proceed.
 * Synthetic fixtures only.
 */
import { describe, expect, it } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { EnvironmentCsvImportModal } from "@/components/EnvironmentCsvImportModal";

describe("CSV import comma-grouping warning on the error phase", () => {
  it("names the ambiguous soil EC row when an EC-only file cannot import", async () => {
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
      value: [
        new File(['Timestamp,Soil EC (mS/cm)\n2026-06-01T10:00:00Z,"1,5"\n'], "export.csv", {
          type: "text/csv",
        }),
      ],
    });
    fireEvent.change(input);
    await waitFor(() => {
      expect(screen.getByTestId("csv-import-error")).toBeTruthy();
    });
    expect(screen.getByTestId("csv-import-comma-grouping").textContent).toMatch(/Row 1/);
    expect(screen.getByTestId("csv-import-comma-grouping").textContent).toMatch(/soil EC/i);
  });
});
