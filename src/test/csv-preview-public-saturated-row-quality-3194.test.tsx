/**
 * Public /sensors/csv-preview must show a per-row quality label for a
 * saturated 0/100 run. Reuses the existing detector; does not mount the
 * review gate (that surface stays absent on this page).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import SensorCsvPreview from "@/pages/SensorCsvPreview";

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
    "timestamp,temperature,humidity",
    ...values.map((value, index) => `${minute(index)},24.0,${value}`),
  ].join("\n");
}

function soilCsv(): string {
  const values = [...Array(5).fill(40), ...Array(14).fill(0), ...Array(7).fill(41)];
  return [
    "timestamp,temperature,humidity,soil_moisture",
    ...values.map((value, index) => `${minute(index)},24.0,55,${value}`),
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

function qualityNodes() {
  return screen.getAllByTestId(/csv-preview-row-quality-/);
}

describe("public CSV preview per-row saturated-run quality", () => {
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

  it("labels exactly the 100% humidity run rows suspect and the rest ok", async () => {
    render(<SensorCsvPreview />);
    dropFile(humidityCsv(), "humidity-dome.csv");

    await waitFor(() => {
      expect(screen.getByTestId("csv-preview-timeline")).toBeInTheDocument();
    });

    expect(screen.getByTestId("csv-preview-flag-saturated_reading_run")).toBeInTheDocument();
    expect(screen.queryByTestId("csv-preview-review-gate")).not.toBeInTheDocument();

    const labels = qualityNodes();
    expect(labels).toHaveLength(ROW_COUNT);

    for (let fileRow = 1; fileRow <= ROW_COUNT; fileRow += 1) {
      const node = screen.getByTestId(`csv-preview-row-quality-${fileRow}`);
      const inRun = fileRow >= RUN_START && fileRow <= RUN_END;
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
    render(<SensorCsvPreview />);
    dropFile(soilCsv(), "soil-dry.csv");

    await waitFor(() => {
      expect(screen.getByTestId("csv-preview-timeline")).toBeInTheDocument();
    });

    expect(screen.getByTestId("csv-preview-flag-saturated_reading_run")).toBeInTheDocument();

    const labels = qualityNodes();
    expect(labels).toHaveLength(ROW_COUNT);

    for (let fileRow = 1; fileRow <= ROW_COUNT; fileRow += 1) {
      const node = screen.getByTestId(`csv-preview-row-quality-${fileRow}`);
      const inRun = fileRow >= RUN_START && fileRow <= RUN_END;
      expect(node).toHaveTextContent(inRun ? /suspect/i : /\bok\b/i);
      if (inRun) {
        expect(node).not.toHaveTextContent(/\bok\b/i);
      } else {
        expect(node).not.toHaveTextContent(/suspect/i);
      }
    }
  });
});
