import { describe, expect, it } from "vitest";
import { buildPlanFromPreview } from "@/components/CsvPreviewReviewGate";
import { parseDelimitedSensorPreview } from "@/lib/csvSensorPreviewRules";

function planFor(csv: string, fileName: string) {
  const preview = parseDelimitedSensorPreview(csv, { fileName, delimiter: "," });
  return buildPlanFromPreview(
    preview,
    "preview-grow",
    "preview-tent",
    "",
    new Date("2026-06-02T00:00:00Z"),
  ).plan;
}

function humidityCsv(values: readonly number[]): string {
  return [
    "timestamp,humidity",
    ...values.map((value, index) => `2026-06-01T00:${String(index).padStart(2, "0")}:00Z,${value}`),
  ].join("\n");
}

describe("saturated run import plan boundaries", () => {
  it("saves a 12-reading 100% humidity dome as accepted suspect rows at 0.6", () => {
    const plan = planFor(humidityCsv([55, ...Array(12).fill(100), 56]), "humidity-dome.csv");
    const humidity = plan.acceptedWrites.filter((write) => write.metric === "humidity");
    const dome = humidity.filter((write) => write.value === 100);
    const normal = humidity.filter((write) => write.value !== 100);
    expect(plan.blockedRows).toHaveLength(0);
    expect(dome).toHaveLength(12);
    expect(dome.every((write) => write.quality === "suspect")).toBe(true);
    expect(dome.every((write) => write.raw_payload.confidence === 0.6)).toBe(true);
    expect(normal).toHaveLength(2);
    expect(normal.every((write) => write.quality === "ok")).toBe(true);
    expect(normal.every((write) => write.raw_payload.confidence === 1)).toBe(true);
  });

  it("keeps an 11-reading 100% humidity stretch accepted at quality=ok", () => {
    const plan = planFor(humidityCsv([55, ...Array(11).fill(100), 56]), "short-rail.csv");
    const humidity = plan.acceptedWrites.filter((write) => write.metric === "humidity");
    expect(plan.blockedRows).toHaveLength(0);
    expect(humidity).toHaveLength(13);
    expect(humidity.every((write) => write.quality === "ok")).toBe(true);
    expect(humidity.every((write) => write.raw_payload.confidence === 1)).toBe(true);
  });

  it("marks a newest-first 12-reading humidity rail suspect on the import plan", () => {
    const csv = [
      "timestamp,humidity",
      "2026-06-01T00:12:00Z,55",
      ...Array.from({ length: 12 }, (_, index) => {
        const minute = 11 - index;
        return `2026-06-01T00:${String(minute).padStart(2, "0")}:00Z,100`;
      }),
    ].join("\n");
    const plan = planFor(csv, "reversed-rail.csv");
    const humidity = plan.acceptedWrites.filter((write) => write.metric === "humidity");
    const rail = humidity.filter((write) => write.value === 100);
    const normal = humidity.filter((write) => write.value === 55);
    expect(plan.blockedRows).toHaveLength(0);
    expect(rail).toHaveLength(12);
    expect(rail.every((write) => write.quality === "suspect")).toBe(true);
    expect(normal).toHaveLength(1);
    expect(normal.every((write) => write.quality === "ok")).toBe(true);
    expect(rail.every((write) => write.raw_payload.confidence === 0.6)).toBe(true);
  });

  it("does not mark humidity rows suspect when a normal reading splits two short rails", () => {
    const plan = planFor(
      humidityCsv([...Array(6).fill(100), 40, ...Array(6).fill(100)]),
      "gapped-rail.csv",
    );
    const humidity = plan.acceptedWrites.filter((write) => write.metric === "humidity");
    expect(plan.blockedRows).toHaveLength(0);
    expect(humidity).toHaveLength(13);
    expect(humidity.every((write) => write.quality === "ok")).toBe(true);
  });

  it("leaves VPD rows quality=ok inside a 12-reading humidity run", () => {
    const csv = [
      "timestamp,humidity,vpd",
      "2026-06-01T00:12:00Z,55,0.9",
      ...Array.from(
        { length: 12 },
        (_, index) => `2026-06-01T00:${String(index).padStart(2, "0")}:00Z,100,1.2`,
      ),
    ].join("\n");
    const plan = planFor(csv, "humidity-and-vpd.csv");
    const humidity = plan.acceptedWrites.filter((write) => write.metric === "humidity");
    const vpd = plan.acceptedWrites.filter((write) => write.metric === "vpd");
    const rail = humidity.filter((write) => write.value === 100);
    expect(plan.blockedRows).toHaveLength(0);
    expect(rail).toHaveLength(12);
    expect(rail.every((write) => write.quality === "suspect")).toBe(true);
    expect(vpd).toHaveLength(13);
    expect(vpd.every((write) => write.quality === "ok")).toBe(true);
    expect(vpd.every((write) => write.raw_payload.confidence === 1)).toBe(true);
  });
});
