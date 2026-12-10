import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  buildPlanFromPreview,
  CsvPreviewReviewGate,
} from "@/components/CsvPreviewReviewGate";
import { parseDelimitedSensorPreview } from "@/lib/csvSensorPreviewRules";

/**
 * Spider Farmer GGS exports mix normal readings with long rails.
 * 8 normal, then 130 identical 0 or 100, then 6 normal.
 */
function ggsStyleFile(header: "humidity" | "vwc", rail: 0 | 100): string {
  const normal = header === "humidity" ? 55 : 40;
  const values = [...Array(8).fill(normal), ...Array(130).fill(rail), ...Array(6).fill(normal + 3)];
  const lines = values.map(
    (value, index) =>
      `2026-06-01T${String(Math.floor(index / 60)).padStart(2, "0")}:${String(index % 60).padStart(2, "0")}:00Z,${value}`,
  );
  return [`timestamp,${header}`, ...lines].join("\n");
}

function sampleLines(header: "humidity" | "vwc", rail: 0 | 100): string[] {
  const preview = parseDelimitedSensorPreview(ggsStyleFile(header, rail), {
    fileName: "ggs-saturated.csv",
    delimiter: ",",
  });
  render(
    <CsvPreviewReviewGate
      previewResult={preview}
      hasHardBlockedRows={false}
      hasAcceptedRows={true}
      now={new Date("2026-06-02T00:00:00Z")}
    />,
  );
  fireEvent.click(screen.getByTestId("csv-gate-toggle-sensor-sample"));
  return screen.getAllByTestId(/csv-gate-sensor-sample-item-/).map((node) => node.textContent ?? "");
}

describe("saturated run rows are suspect", () => {
  afterEach(() => {
    cleanup();
  });

  it("marks a 130-reading humidity rail at 100 suspect and leaves the normal rows ok", () => {
    const lines = sampleLines("humidity", 100);
    const rail = lines.find((line) => line.includes("humidity = 100"));
    const normal = lines.find((line) => line.includes("humidity = 55"));
    expect(rail).toContain("quality=suspect");
    expect(rail).toContain("conf=0.6");
    expect(normal).toContain("quality=ok");
    expect(screen.getByTestId("csv-import-plan-blocked")).toHaveTextContent("Blocked: 0");

    const preview = parseDelimitedSensorPreview(ggsStyleFile("humidity", 100), {
      fileName: "ggs-saturated.csv",
      delimiter: ",",
    });
    const { plan } = buildPlanFromPreview(
      preview,
      "preview-grow",
      "preview-tent",
      "",
      new Date("2026-06-02T00:00:00Z"),
    );
    const humidity = plan.acceptedWrites.filter((write) => write.metric === "humidity");
    const railWrites = humidity.filter((write) => write.value === 100);
    const normalWrites = humidity.filter((write) => write.value !== 100);
    expect(railWrites).toHaveLength(130);
    expect(railWrites.every((write) => write.quality === "suspect")).toBe(true);
    expect(railWrites.every((write) => write.raw_payload.confidence === 0.6)).toBe(true);
    expect(normalWrites).toHaveLength(14);
    expect(normalWrites.every((write) => write.quality === "ok")).toBe(true);
  });

  it("marks a 130-reading humidity rail at 0 suspect", () => {
    const lines = sampleLines("humidity", 0);
    const rail = lines.find((line) => line.includes("humidity = 0 @"));
    const normal = lines.find((line) => line.includes("humidity = 55"));
    expect(rail).toContain("quality=suspect");
    expect(normal).toContain("quality=ok");
  });

  it("marks a 130-reading soil-moisture rail at 100 suspect", () => {
    const lines = sampleLines("vwc", 100);
    const rail = lines.find((line) => line.includes("vwc = 100"));
    const normal = lines.find((line) => line.includes("vwc = 40"));
    expect(rail).toContain("quality=suspect");
    expect(normal).toContain("quality=ok");
  });

  it("marks a 130-reading soil-moisture rail at 0 suspect", () => {
    const lines = sampleLines("vwc", 0);
    const rail = lines.find((line) => line.includes("vwc = 0 @"));
    const normal = lines.find((line) => line.includes("vwc = 40"));
    expect(rail).toContain("quality=suspect");
    expect(normal).toContain("quality=ok");
  });
});
