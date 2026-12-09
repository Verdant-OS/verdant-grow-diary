/**
 * The CSV import modal enumerates IANA zones only when the confirmation
 * picker is on screen. Synthetic fixtures. Not live observations.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EnvironmentCsvImportModal } from "@/components/EnvironmentCsvImportModal";
import {
  CSV_FALLBACK_TIME_ZONES,
  buildCsvImportTimeZoneChoices,
  clearCsvImportTimeZoneChoiceCache,
  isValidIanaTimeZone,
  listSourceTimeZones,
  readCsvImportTimeZoneChoices,
} from "@/lib/csvTimestampRules";
import { parseEnvironmentCSVText } from "@/lib/csvParser";
import {
  persistCsvEnvironmentRows,
  type InsertClient,
} from "@/lib/environmentCsvImportPersistence";

const HEADER =
  "deviceSerialnum,temperature(°C),humidity,vpd,temperature(°F),co2,Timestamp,temperature_soil_f(°F),temperature_soil(°C),humidity_soil,ec_soil,ppfd";
const row = (ts: string) =>
  `SYNTHETIC-ALPHA,25.0,60,1.27,77.0,420,${ts},71.6,22.0,45,0.50,500`;
const NAIVE = [HEADER, row("2026-09-03 23:00:00")].join("\n");
const EXPLICIT = [HEADER, row("2026-09-03T23:00:00Z")].join("\n");

function makeFile(text: string) {
  const file = new File([text], "synthetic.csv", { type: "text/csv" });
  Object.defineProperty(file, "text", { value: async () => text });
  return file;
}

function upload(text: string) {
  const input = screen.getByTestId("csv-import-file-input") as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [makeFile(text)] });
  fireEvent.change(input);
}

function legacyOrder(deviceZone: string | null, runtimeZones: readonly string[] | null): string[] {
  const base =
    runtimeZones && runtimeZones.length > 0 ? runtimeZones : CSV_FALLBACK_TIME_ZONES;
  return [...new Set([...(deviceZone ? [deviceZone] : []), ...base, "UTC"])].filter(
    isValidIanaTimeZone,
  );
}

describe("CSV time-zone list stays lazy", () => {
  beforeEach(() => {
    clearCsvImportTimeZoneChoiceCache();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    clearCsvImportTimeZoneChoiceCache();
  });

  it("does not enumerate zones while the modal is closed", () => {
    const spy = vi.spyOn(Intl, "supportedValuesOf");
    render(
      <EnvironmentCsvImportModal open={false} onOpenChange={() => {}} onConfirm={vi.fn()} />,
    );
    expect(spy).not.toHaveBeenCalled();
    expect(screen.queryByTestId("csv-import-time-zone-select")).toBeNull();
  });

  it("does not enumerate zones while the modal is open and idle", () => {
    const spy = vi.spyOn(Intl, "supportedValuesOf");
    render(<EnvironmentCsvImportModal open onOpenChange={() => {}} onConfirm={vi.fn()} />);
    expect(screen.getByTestId("csv-import-entry")).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
  });

  it("does not enumerate zones when the CSV already carries an explicit zone", async () => {
    const spy = vi.spyOn(Intl, "supportedValuesOf");
    render(<EnvironmentCsvImportModal open onOpenChange={() => {}} onConfirm={vi.fn()} />);
    upload(EXPLICIT);
    await screen.findByTestId("csv-import-preview");
    expect(screen.queryByTestId("csv-import-time-confirm")).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("enumerates once when the confirmation picker is shown, then reuses the list", async () => {
    const spy = vi.spyOn(Intl, "supportedValuesOf");
    render(<EnvironmentCsvImportModal open onOpenChange={() => {}} onConfirm={vi.fn()} />);
    upload(NAIVE);
    const select = await screen.findByTestId("csv-import-time-zone-select");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("timeZone");
    expect(select.querySelectorAll("option").length).toBeGreaterThan(1);
    fireEvent.click(screen.getByTestId("csv-import-time-cancel"));
    expect(screen.getByTestId("csv-import-entry")).toBeTruthy();
    upload(NAIVE);
    await screen.findByTestId("csv-import-time-zone-select");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("does not enumerate when a file read finishes after the modal closes", async () => {
    const spy = vi.spyOn(Intl, "supportedValuesOf");
    let release: (text: string) => void = () => {};
    const pending = new Promise<string>((resolve) => {
      release = resolve;
    });
    const { rerender } = render(
      <EnvironmentCsvImportModal open onOpenChange={() => {}} onConfirm={vi.fn()} />,
    );
    const input = screen.getByTestId("csv-import-file-input") as HTMLInputElement;
    const file = new File([NAIVE], "synthetic.csv", { type: "text/csv" });
    Object.defineProperty(file, "text", { value: () => pending });
    Object.defineProperty(input, "files", { value: [file] });
    fireEvent.change(input);
    rerender(<EnvironmentCsvImportModal open={false} onOpenChange={() => {}} onConfirm={vi.fn()} />);
    await act(async () => {
      release(NAIVE);
      await pending;
    });
    expect(spy).not.toHaveBeenCalled();
    expect(screen.queryByTestId("csv-import-time-zone-select")).toBeNull();
  });
});

describe("CSV time-zone choice order", () => {
  it("matches the previous picker order for the runtime list", () => {
    const runtime = Intl.supportedValuesOf("timeZone");
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
    const legacy = legacyOrder(device, runtime);
    const next = buildCsvImportTimeZoneChoices(device, runtime);
    expect(next).toEqual(legacy);
    expect(next).toHaveLength(legacy.length);
    expect(next[0]).toBe(device);
  });

  it("keeps the device zone, an alias, and the fallback list in the old order", () => {
    expect(isValidIanaTimeZone("US/Central")).toBe(true);
    const runtime = Intl.supportedValuesOf("timeZone");
    const withAlias = buildCsvImportTimeZoneChoices("US/Central", runtime);
    expect(withAlias).toEqual(legacyOrder("US/Central", runtime));
    expect(withAlias[0]).toBe("US/Central");
    expect(withAlias).toContain("America/Chicago");

    const fallback = buildCsvImportTimeZoneChoices("Pacific/Honolulu", null);
    expect(fallback).toEqual(listSourceTimeZones("Pacific/Honolulu", null));
    expect(fallback).toEqual(legacyOrder("Pacific/Honolulu", null));
    expect(fallback[0]).toBe("Pacific/Honolulu");
    expect(fallback).toContain("Europe/London");
    expect(fallback.at(-1)).toBe("UTC");
  });

  it("checks the device zone with one formatter and does not format every runtime zone", async () => {
    vi.resetModules();
    const { buildCsvImportTimeZoneChoices: buildFresh } = await import("@/lib/csvTimestampRules");
    const runtime = Intl.supportedValuesOf("timeZone");
    const RealDateTimeFormat = Intl.DateTimeFormat;
    let zonedCalls = 0;
    const spy = vi.spyOn(Intl, "DateTimeFormat").mockImplementation(function zoneSpy(
      this: unknown,
      locales?: Intl.LocalesArgument,
      options?: Intl.DateTimeFormatOptions,
    ) {
      if (options?.timeZone) zonedCalls += 1;
      return new RealDateTimeFormat(locales, options);
    });
    const zones = buildFresh("US/Eastern", runtime);
    const duringBuild = zonedCalls;
    spy.mockRestore();
    expect(duringBuild).toBe(1);
    expect(duringBuild).toBeLessThan(runtime.length);
    expect(zones[0]).toBe("US/Eastern");
    expect(zones).toEqual(legacyOrder("US/Eastern", runtime));
  });

  it("still rejects an unsupported zone", () => {
    expect(isValidIanaTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidIanaTimeZone("")).toBe(false);
    expect(isValidIanaTimeZone("  UTC")).toBe(false);
    const zones = buildCsvImportTimeZoneChoices("Mars/Olympus", ["America/Chicago", "UTC"]);
    expect(zones).toEqual(["America/Chicago", "UTC"]);
    expect(zones).not.toContain("Mars/Olympus");
  });
});

describe("saved CSV import time provenance", () => {
  it("keeps observation time, source zone, and provenance on one fixture import", async () => {
    const parsed = parseEnvironmentCSVText(NAIVE, { sourceTimeZone: "America/Chicago" });
    expect(parsed.validRows).toHaveLength(1);
    const insertSensorReadings = vi.fn(async (rows: unknown[]) => ({
      error: null,
      insertedCount: rows.length,
    }));
    const res = await persistCsvEnvironmentRows(
      parsed.validRows,
      { user_id: "u-1", grow_id: "g-1", tent_id: "t-1" },
      { insertSensorReadings } as InsertClient,
    );
    expect(res.error).toBeNull();
    const sent = insertSensorReadings.mock.calls[0][0] as Array<{
      captured_at: string;
      raw_payload: {
        time_provenance?: {
          basis?: string;
          source_time_zone?: string | null;
          utc_offset?: string;
          source_text?: string;
        };
      };
    }>;
    expect(sent[0].captured_at).toBe("2026-09-04T04:00:00.000Z");
    expect(sent[0].raw_payload.time_provenance).toEqual({
      basis: "source_time_zone",
      source_time_zone: "America/Chicago",
      utc_offset: "-05:00",
      source_text: "2026-09-03 23:00:00",
    });
  });
});

describe("cached picker read", () => {
  afterEach(() => {
    clearCsvImportTimeZoneChoiceCache();
  });

  it("enumerates once and returns the same choices", () => {
    clearCsvImportTimeZoneChoiceCache();
    const spy = vi.spyOn(Intl, "supportedValuesOf");
    const first = readCsvImportTimeZoneChoices();
    const second = readCsvImportTimeZoneChoices();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);
    const runtime = spy.mock.results[0]?.value as readonly string[];
    expect(first.zones).toEqual(legacyOrder(first.deviceZone, runtime));
    spy.mockRestore();
  });
});
