/**
 * A file whose humidity or soil moisture is entirely 0 or 100 raises the
 * whole-column stuck flag instead of saturated_reading_run. Rows inside a
 * run of at least 12 still have to show suspect on both live previews.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import SensorCsvPreview from "@/pages/SensorCsvPreview";
import { EnvironmentCsvImportModal } from "@/components/EnvironmentCsvImportModal";

const ROW_COUNT = 14;

function minute(index: number): string {
  const h = String(Math.floor(index / 60)).padStart(2, "0");
  const m = String(index % 60).padStart(2, "0");
  return `2026-06-01T${h}:${m}:00Z`;
}

function publicHumidityCsv(value: 0 | 100): string {
  return [
    "timestamp,temperature,humidity",
    ...Array.from({ length: ROW_COUNT }, (_, index) => `${minute(index)},24.0,${value}`),
  ].join("\n");
}

function publicSoilCsv(value: 0 | 100): string {
  return [
    "timestamp,temperature,humidity,soil_moisture",
    ...Array.from({ length: ROW_COUNT }, (_, index) => `${minute(index)},24.0,55,${value}`),
  ].join("\n");
}

function signedInHumidityCsv(value: 0 | 100): string {
  return [
    "Timestamp,Temp(°C),RH",
    ...Array.from({ length: ROW_COUNT }, (_, index) => `${minute(index)},24.0,${value}`),
  ].join("\n");
}

function signedInSoilCsv(value: 0 | 100): string {
  return [
    "Timestamp,Temperature (C),Humidity,Soil Moisture (%)",
    ...Array.from({ length: ROW_COUNT }, (_, index) => `${minute(index)},24.0,55,${value}`),
  ].join("\n");
}

function dropFile(csv: string, name: string) {
  const dropzone = screen.getByTestId("csv-preview-dropzone");
  fireEvent.drop(dropzone, {
    dataTransfer: {
      files: [new File([csv], name, { type: "text/csv" })],
      items: [],
      types: ["Files"],
    },
  });
}

async function openSignedIn(csv: string) {
  const onConfirm = vi.fn().mockResolvedValue({ insertedCount: 0, error: null });
  render(<EnvironmentCsvImportModal open onOpenChange={() => {}} onConfirm={onConfirm} />);
  const input = screen.getByTestId("csv-import-file-input") as HTMLInputElement;
  Object.defineProperty(input, "files", {
    value: [new File([csv], "whole-column.csv", { type: "text/csv" })],
  });
  fireEvent.change(input);
  await waitFor(() => expect(screen.getByTestId("csv-import-preview")).toBeTruthy());
  return onConfirm;
}

function expectAllSuspect(testId: (row: number) => string) {
  for (let row = 1; row <= ROW_COUNT; row += 1) {
    const node = screen.getByTestId(testId(row));
    expect(node).toHaveTextContent(/suspect/i);
    expect(node).not.toHaveTextContent(/\bok\b/i);
    expect(node.getAttribute("aria-label") ?? "").toMatch(/suspect/i);
  }
}

describe("whole-column stuck CSV preview row quality", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => {
        throw new Error("fetch must not be called from CSV preview");
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([0, 100] as const)(
    "public preview labels every row suspect when humidity is stuck at %s",
    async (value) => {
      render(<SensorCsvPreview />);
      dropFile(publicHumidityCsv(value), `humidity-stuck-${value}.csv`);
      await waitFor(() => {
        expect(screen.getByTestId("csv-preview-timeline")).toBeInTheDocument();
      });
      expect(screen.getByTestId("csv-preview-flag-humidity_stuck")).toBeInTheDocument();
      expect(
        screen.queryByTestId("csv-preview-flag-saturated_reading_run"),
      ).not.toBeInTheDocument();
      expect(screen.queryByTestId("csv-preview-review-gate")).not.toBeInTheDocument();
      expectAllSuspect((row) => `csv-preview-row-quality-${row}`);
    },
  );

  it.each([0, 100] as const)(
    "public preview labels every row suspect when soil moisture is stuck at %s",
    async (value) => {
      render(<SensorCsvPreview />);
      dropFile(publicSoilCsv(value), `soil-stuck-${value}.csv`);
      await waitFor(() => {
        expect(screen.getByTestId("csv-preview-timeline")).toBeInTheDocument();
      });
      expect(screen.getByTestId("csv-preview-flag-vwc_stuck")).toBeInTheDocument();
      expect(
        screen.queryByTestId("csv-preview-flag-saturated_reading_run"),
      ).not.toBeInTheDocument();
      expectAllSuspect((row) => `csv-preview-row-quality-${row}`);
    },
  );

  it.each([0, 100] as const)(
    "signed-in preview labels every row suspect when humidity is stuck at %s",
    async (value) => {
      const onConfirm = await openSignedIn(signedInHumidityCsv(value));
      expect(screen.getByTestId("csv-import-confirm")).not.toBeDisabled();
      expect(onConfirm).not.toHaveBeenCalled();
      expectAllSuspect((row) => `csv-import-row-quality-${row}`);
    },
  );

  it.each([0, 100] as const)(
    "signed-in preview labels every row suspect when soil moisture is stuck at %s",
    async (value) => {
      const onConfirm = await openSignedIn(signedInSoilCsv(value));
      expect(screen.getByTestId("csv-import-confirm")).not.toBeDisabled();
      expect(onConfirm).not.toHaveBeenCalled();
      expectAllSuspect((row) => `csv-import-row-quality-${row}`);
    },
  );
});
