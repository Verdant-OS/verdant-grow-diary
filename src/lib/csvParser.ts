/**
 * csvParser — CSV Drop parser for historical environment data.
 *
 * Scope: hardware-neutral environmental CSV (AC Infinity, Spider Farmer, etc.).
 * Pure, no I/O besides reading the supplied File. No alerts, no Action Queue,
 * no device control, no automation. Every parsed row carries source_tag "csv" —
 * CSV data is historical context, NEVER live.
 *
 * Output:
 *  - validRows: canonicalized + raw-preserving rows ready for confirm-insert
 *  - skippedRows: structured per-row reasons
 *  - rowWarnings: row-level dispositions that do not drop an otherwise readable row
 *  - dateRange, detectedColumns, isAmbiguous (unit)
 *  - errors: file-level structured codes (wrong_file_type, file_too_large, ...)
 */

import { CsvImportVendorIdentity } from "@/lib/csvImportVendorIdentity";
import {
  interpretCsvTimestamp,
  isValidIanaTimeZone,
  type CsvTimeBasis,
} from "@/lib/csvTimestampRules";

export const CSV_SOURCE_TAG = "csv" as const;
export const MAX_CSV_BYTES = 25 * 1024 * 1024; // 25 MB

export type ParseErrorCode =
  | "wrong_file_type"
  | "file_too_large"
  | "empty_file"
  | "damaged_file"
  | "no_sensor_data"
  | "invalid_time_zone";

export interface ParseError {
  code: ParseErrorCode;
  message: string;
}

export type SkippedReason =
  | "invalid_timestamp"
  | "missing_timestamp"
  | "invalid_temperature"
  | "invalid_humidity"
  | "invalid_soil_ec"
  | "no_metrics";

export interface SkippedRow {
  rowNumber: number; // 1-based, header-excluded
  reason: SkippedReason;
}

export type CsvRowWarningReason = "ambiguous_comma_grouping";

export interface CsvRowWarning {
  rowNumber: number; // 1-based, header-excluded
  reason: CsvRowWarningReason;
  field: "soil_ec";
}

/**
 * Why a row with a readable timestamp and metrics still has no observation
 * instant. These rows are never write-eligible.
 *  - needs_source_time_zone: wall-clock time and no source zone was chosen
 *  - ambiguous_local_time: the wall time happened twice in the chosen zone (DST fold)
 *  - nonexistent_local_time: the wall time never happened in the chosen zone (DST gap)
 */
export type UnresolvedTimeReason =
  "needs_source_time_zone" | "ambiguous_local_time" | "nonexistent_local_time";

export interface UnresolvedTimeRow {
  rowNumber: number; // 1-based, header-excluded
  sourceText: string;
  reason: UnresolvedTimeReason;
}

/** How a row's captured_at was derived from the file's own text. */
export interface CsvTimeProvenance {
  source_text: string;
  basis: CsvTimeBasis;
  /** IANA zone the grower confirmed; null when the text carried its own offset. */
  source_time_zone: string | null;
  /** Offset applied to this row, e.g. "-05:00". */
  utc_offset: string;
}

export interface ParseEnvironmentCsvOptions {
  /** IANA zone the grower explicitly confirmed for wall-clock timestamps. */
  sourceTimeZone?: string | null;
}

export type RawTempUnit = "F" | "C" | "unknown";

export interface DetectedColumns {
  timestamp: string | null;
  date: string | null;
  time: string | null;
  temperature: string | null;
  humidity: string | null;
  vpd: string | null;
  co2: string | null;
  ppfd: string | null;
}

export interface ParsedEnvironmentRow {
  rowNumber: number;
  captured_at: string; // ISO UTC
  // canonical
  temperature_c: number | null;
  humidity_pct: number | null;
  vpd_kpa: number | null;
  co2_ppm: number | null;
  ppfd: number | null;
  /**
   * Root-zone readings. Optional only for rows built elsewhere; the parser
   * always sets them (null when the file has no such column or the cell is
   * blank or out of range). Never derived from or mixed with air metrics.
   */
  soil_temp_c?: number | null;
  /** The controller's own moisture %, not calibrated water content. */
  soil_moisture_pct?: number | null;
  /** Soil EC in mS/cm. A µS/cm header is converted; an unreadable cell is null. */
  soil_ec?: number | null;
  // raw preserved
  raw_temperature: number | null;
  raw_temp_unit: RawTempUnit;
  raw_payload: Record<string, string>;
  vpd_source: "csv" | "derived" | null;
  /** Set on every parser-built row. Optional only for rows built elsewhere. */
  time_provenance?: CsvTimeProvenance;
  // source — hardcoded
  source_tag: typeof CSV_SOURCE_TAG;
  /** Presentation vendor. Never written to sensor_readings.source. */
  source_app?: "ac_infinity" | "spider_farmer" | "vivosun" | null;
  import_file_name?: string | null;
}

export interface ParseEnvironmentCsvResult {
  validRows: ParsedEnvironmentRow[];
  skippedRows: SkippedRow[];
  dateRange: { start: string; end: string } | null;
  isAmbiguous: boolean;
  detectedColumns: DetectedColumns;
  /**
   * Header names this parser recognizes but does not import (today: soil
   * columns other than soil temperature, soil moisture and soil EC, and every
   * target/setpoint/goal or limit/alarm/threshold column), in file order. They are never mapped to an air metric. Always
   * set by the parser; absent only on results built elsewhere.
   */
  unsupportedColumns?: readonly string[];
  /**
   * Rows whose metrics are readable but whose observation instant is not
   * established. While any exist the file is not write-eligible.
   */
  unresolvedTimeRows?: readonly UnresolvedTimeRow[];
  /** The source zone this result was parsed with, or null. */
  sourceTimeZone?: string | null;
  /**
   * Soil EC cells that were not a number. The row still imports when another
   * metric is readable. A row that imports is never also a skipped row.
   */
  unreadableSoilEcCells?: number;
  /**
   * Row-level dispositions that leave the row importable when another metric
   * is readable. Ambiguous comma grouping is never silently rewritten.
   */
  rowWarnings?: readonly CsvRowWarning[];
  errors: ParseError[];
}

/** Shown when a file's only readable metrics are soil columns. */
export const CSV_SOIL_ONLY_MESSAGE =
  "This file has soil readings only. CSV import reads air temperature, humidity, VPD, CO₂ and PPFD; soil columns aren’t imported." as const;

// ---------- public API ----------

export async function parseEnvironmentCSV(
  file: File,
  options: ParseEnvironmentCsvOptions = {},
): Promise<ParseEnvironmentCsvResult> {
  const empty = emptyResult();

  if (!file || typeof file.name !== "string") {
    return withError(empty, "damaged_file", "Could not read file.");
  }
  if (!/\.csv$/i.test(file.name)) {
    return withError(empty, "wrong_file_type", "That’s not a CSV file.");
  }
  if (typeof file.size === "number" && file.size > MAX_CSV_BYTES) {
    return withError(
      empty,
      "file_too_large",
      "File is too large to import safely. Try a shorter date range.",
    );
  }

  let text: string;
  try {
    text = await readFileAsText(file);
  } catch {
    return withError(empty, "damaged_file", "This CSV looks empty or damaged.");
  }
  return stampCsvVendor(parseEnvironmentCSVText(text, options), file.name);
}

function stampCsvVendor(
  result: ParseEnvironmentCsvResult,
  fileName: string | null,
): ParseEnvironmentCsvResult {
  const headers = new Set<string>();
  for (const row of result.validRows) {
    for (const key of Object.keys(row.raw_payload)) headers.add(key);
  }
  const sourceApp = CsvImportVendorIdentity.detect(fileName, [...headers]);
  if (!sourceApp && !fileName) return result;
  return {
    ...result,
    validRows: result.validRows.map((row) => ({
      ...row,
      source_app: sourceApp,
      import_file_name: fileName,
    })),
  };
}

async function readFileAsText(file: File): Promise<string> {
  if (typeof (file as { text?: unknown }).text === "function") {
    try {
      const t = await file.text();
      if (typeof t === "string") return t;
    } catch {
      /* fall through */
    }
  }
  if (typeof (file as { arrayBuffer?: unknown }).arrayBuffer === "function") {
    const buf = await file.arrayBuffer();
    return new TextDecoder("utf-8").decode(buf);
  }
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

export function parseEnvironmentCSVText(
  text: string,
  options: ParseEnvironmentCsvOptions = {},
): ParseEnvironmentCsvResult {
  const empty = emptyResult();
  const sourceTimeZone = options.sourceTimeZone ?? null;
  if (sourceTimeZone !== null && !isValidIanaTimeZone(sourceTimeZone)) {
    return withError(empty, "invalid_time_zone", "That time zone isn’t recognized.");
  }
  empty.sourceTimeZone = sourceTimeZone;
  if (!text || !text.trim()) {
    return withError(empty, "empty_file", "This CSV looks empty or damaged.");
  }

  let parsed: { headers: string[]; rows: string[][] };
  try {
    parsed = parseCsvText(text);
  } catch {
    return withError(empty, "damaged_file", "This CSV looks empty or damaged.");
  }
  const { headers, rows } = parsed;
  if (headers.length === 0) {
    return withError(empty, "empty_file", "This CSV looks empty or damaged.");
  }

  const { detected, unsupported, soilUnsupported, soil } = detectColumns(headers);
  empty.unsupportedColumns = unsupported;
  const soilOnlyMessage = soilUnsupported.length > 0 ? CSV_SOIL_ONLY_MESSAGE : null;
  const standaloneDateTime =
    detected.timestamp === null &&
    detected.date === null &&
    detected.time !== null &&
    CsvStandaloneTimeColumn.holdsDateTime(rows, headers, detected.time);
  const hasTimeCol =
    detected.timestamp !== null ||
    (detected.date !== null && detected.time !== null) ||
    detected.date !== null ||
    standaloneDateTime;
  const hasMetricCol =
    detected.temperature !== null ||
    detected.humidity !== null ||
    detected.vpd !== null ||
    detected.co2 !== null ||
    detected.ppfd !== null ||
    soil.temperature !== null ||
    soil.moisture !== null ||
    soil.ec !== null;
  if (!hasTimeCol || !hasMetricCol) {
    return withError(
      empty,
      "no_sensor_data",
      hasTimeCol && soilOnlyMessage
        ? soilOnlyMessage
        : "We couldn’t read sensor data from this file.",
    );
  }

  // Unit detection: header-driven first, then sample values.
  const tempHeader = detected.temperature;
  let inferredUnit: RawTempUnit = "unknown";
  let isAmbiguous = false;
  if (tempHeader) {
    const hdrUnit = unitFromHeader(tempHeader);
    if (hdrUnit !== "unknown") {
      inferredUnit = hdrUnit;
    } else {
      const sample = collectTemperatureSample(rows, headers, tempHeader);
      const valueUnit = unitFromValues(sample);
      inferredUnit = valueUnit.unit;
      isAmbiguous = valueUnit.ambiguous;
    }
  }

  const validRows: ParsedEnvironmentRow[] = [];
  const skipped: SkippedRow[] = [];
  const unresolvedTime: UnresolvedTimeRow[] = [];
  const rowWarnings: CsvRowWarning[] = [];
  let unreadableSoilEcCells = 0;
  let minTs = Number.POSITIVE_INFINITY;
  let maxTs = Number.NEGATIVE_INFINITY;

  rows.forEach((cells, idx) => {
    const rowNumber = idx + 1;
    const rec = rowRecord(headers, cells);

    const timeText = readTimestampText(rec, detected);
    // A later full datetime can enable a standalone Time column. A date-only
    // or other non-datetime cell in that column is still not a clock time.
    if (
      standaloneDateTime &&
      timeText !== null &&
      !CsvStandaloneTimeColumn.looksLikeDateTime(timeText)
    ) {
      skipped.push({ rowNumber, reason: "invalid_timestamp" });
      return;
    }
    const time = timeText ? interpretCsvTimestamp(timeText, sourceTimeZone) : null;
    if (!timeText || !time || time.kind === "invalid") {
      skipped.push({
        rowNumber,
        reason: timeText ? "invalid_timestamp" : "missing_timestamp",
      });
      return;
    }

    let rawTemp: number | null = null;
    let tempC: number | null = null;
    if (tempHeader) {
      const cell = (rec[tempHeader] ?? "").trim();
      if (cell !== "") {
        const n = parseNumber(cell);
        if (n == null) {
          skipped.push({ rowNumber, reason: "invalid_temperature" });
          return;
        }
        rawTemp = n;
        tempC = inferredUnit === "F" ? (n - 32) * (5 / 9) : n;
        if (tempC < -40 || tempC > 80) {
          skipped.push({ rowNumber, reason: "invalid_temperature" });
          return;
        }
      }
    }

    let rh: number | null = null;
    if (detected.humidity) {
      const cell = (rec[detected.humidity] ?? "").trim();
      if (cell !== "") {
        let n = parseNumber(CsvExplicitPercentColumn.numericText(cell));
        if (n == null) {
          skipped.push({ rowNumber, reason: "invalid_humidity" });
          return;
        }
        n = CsvExplicitPercentColumn.readingAsPercent(detected.humidity, cell, n);
        if (n < 0 || n > 100) {
          skipped.push({ rowNumber, reason: "invalid_humidity" });
          return;
        }
        rh = n;
      }
    }

    const csvVpd = detected.vpd ? parseMetric(rec[detected.vpd], 0, 10) : null;
    const vpd =
      csvVpd != null
        ? csvVpd
        : tempC != null && rh != null && Number.isFinite(tempC) && Number.isFinite(rh)
          ? computeVpdKpa(tempC, rh)
          : null;
    const co2Ppm = detected.co2 ? parseMetric(rec[detected.co2], 0, 10_000) : null;
    // Soil bounds: soil_temp_c matches the DB trigger (-20..80 °C).
    const soilTempC = soil.temperature
      ? soil.temperatureUnit === "F"
        ? fToCInRange(rec[soil.temperature])
        : parseMetric(rec[soil.temperature], -20, 80)
      : null;
    const soilMoisture = soil.moisture ? parseMetric(rec[soil.moisture], 0, 100) : null;
    const soilEcCell = soil.ec ? (rec[soil.ec] ?? "") : "";
    const soilEcRead = CsvSoilEcCell.read(soil.ec, soilEcCell);
    let soilEc: number | null = null;
    let soilEcUnreadable = false;
    switch (soilEcRead.kind) {
      case "absent":
        break;
      case "value":
        soilEc = soilEcRead.mSPerCm;
        break;
      case "unreadable":
        soilEcUnreadable = true;
        unreadableSoilEcCells += 1;
        if (CsvNumericText.hasAmbiguousCommaGrouping(soilEcCell)) {
          rowWarnings.push({
            rowNumber,
            reason: "ambiguous_comma_grouping",
            field: "soil_ec",
          });
        }
        break;
      case "out_of_range":
        skipped.push({ rowNumber, reason: "invalid_soil_ec" });
        return;
      default: {
        const unknown: never = soilEcRead;
        return unknown;
      }
    }
    const ppfd = detected.ppfd ? parseMetric(rec[detected.ppfd], 0, 2_500) : null;

    if (
      tempC == null &&
      rh == null &&
      vpd == null &&
      co2Ppm == null &&
      ppfd == null &&
      soilTempC == null &&
      soilMoisture == null &&
      soilEc == null
    ) {
      skipped.push({
        rowNumber,
        reason: soilEcUnreadable ? "invalid_soil_ec" : "no_metrics",
      });
      return;
    }

    if (time.kind !== "resolved") {
      unresolvedTime.push({
        rowNumber,
        sourceText: timeText,
        reason:
          time.kind === "needs_zone"
            ? "needs_source_time_zone"
            : time.kind === "ambiguous"
              ? "ambiguous_local_time"
              : "nonexistent_local_time",
      });
      return;
    }
    const captured = time.iso;

    const tMs = Date.parse(captured);
    if (Number.isFinite(tMs)) {
      if (tMs < minTs) minTs = tMs;
      if (tMs > maxTs) maxTs = tMs;
    }

    validRows.push({
      rowNumber,
      captured_at: captured,
      temperature_c: tempC,
      humidity_pct: rh,
      vpd_kpa: vpd,
      co2_ppm: co2Ppm,
      ppfd,
      soil_temp_c: soilTempC,
      soil_moisture_pct: soilMoisture,
      soil_ec: soilEc,
      raw_temperature: rawTemp,
      raw_temp_unit: tempHeader ? inferredUnit : "unknown",
      raw_payload: rec,
      vpd_source: csvVpd != null ? "csv" : vpd != null ? "derived" : null,
      time_provenance: {
        source_text: timeText,
        basis: time.basis,
        source_time_zone: time.zone,
        utc_offset: time.offset,
      },
      source_tag: CSV_SOURCE_TAG,
    });
  });

  if (validRows.length === 0 && unresolvedTime.length === 0) {
    const onlySoilHadValues =
      soilOnlyMessage !== null &&
      skipped.length > 0 &&
      skipped.every((s) => s.reason === "no_metrics");
    return withError(
      {
        ...empty,
        skippedRows: skipped,
        unreadableSoilEcCells,
        rowWarnings,
        detectedColumns: detected,
      },
      "no_sensor_data",
      onlySoilHadValues ? soilOnlyMessage : "We couldn’t read sensor data from this file.",
    );
  }

  return {
    validRows,
    skippedRows: skipped,
    unreadableSoilEcCells,
    rowWarnings,
    unsupportedColumns: unsupported,
    unresolvedTimeRows: unresolvedTime,
    sourceTimeZone,
    dateRange:
      minTs <= maxTs
        ? { start: new Date(minTs).toISOString(), end: new Date(maxTs).toISOString() }
        : null,
    isAmbiguous,
    detectedColumns: detected,
    errors: [],
  };
}

/**
 * Re-normalize a previously parsed result using a user-chosen temperature unit.
 * Used after the ambiguity confirm screen — recomputes temperature_c + vpd_kpa
 * without re-parsing the file. If a CSV VPD column existed, it remains the
 * source of truth instead of being overwritten by derived VPD.
 */
export function renormalizeWithUnit(
  result: ParseEnvironmentCsvResult,
  unit: "F" | "C",
): ParseEnvironmentCsvResult {
  if (!result.isAmbiguous) return result;
  const validRows = result.validRows.map((r) => {
    if (r.raw_temperature == null) return { ...r, raw_temp_unit: unit };
    const tempC = unit === "F" ? (r.raw_temperature - 32) * (5 / 9) : r.raw_temperature;
    const vpd =
      r.vpd_source === "csv"
        ? r.vpd_kpa
        : tempC != null && r.humidity_pct != null
          ? computeVpdKpa(tempC, r.humidity_pct)
          : null;
    return {
      ...r,
      temperature_c: tempC,
      vpd_kpa: vpd,
      raw_temp_unit: unit,
    };
  });
  return { ...result, validRows, isAmbiguous: false };
}

// ---------- VPD ----------

export function computeVpdKpa(tempC: number, rhPct: number): number {
  const svp = 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
  const avp = svp * (rhPct / 100);
  const vpd = svp - avp;
  return Math.round(vpd * 1000) / 1000;
}

// ---------- internals ----------

function emptyResult(): ParseEnvironmentCsvResult {
  return {
    validRows: [],
    skippedRows: [],
    dateRange: null,
    isAmbiguous: false,
    detectedColumns: {
      timestamp: null,
      date: null,
      time: null,
      temperature: null,
      humidity: null,
      vpd: null,
      co2: null,
      ppfd: null,
    },
    unsupportedColumns: [],
    unresolvedTimeRows: [],
    sourceTimeZone: null,
    unreadableSoilEcCells: 0,
    rowWarnings: [],
    errors: [],
  };
}

function withError(
  base: ParseEnvironmentCsvResult,
  code: ParseErrorCode,
  message: string,
): ParseEnvironmentCsvResult {
  return { ...base, errors: [...base.errors, { code, message }] };
}

function rowRecord(headers: string[], cells: string[]): Record<string, string> {
  const rec: Record<string, string> = {};
  headers.forEach((h, i) => {
    rec[h] = cells[i] ?? "";
  });
  return rec;
}

// Minimal RFC4180-ish parser: handles quotes, escaped quotes, CRLF.
function parseCsvText(text: string): { headers: string[]; rows: string[][] } {
  const all: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      all.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    all.push(row);
  }
  const nonEmpty = all.filter((r) => !(r.length === 1 && r[0].trim() === ""));
  if (nonEmpty.length === 0) return { headers: [], rows: [] };
  const headers = nonEmpty[0].map((h) => h.replace(/^\uFEFF/, "").trim());
  return { headers, rows: nonEmpty.slice(1) };
}

/**
 * Soil columns (soil temperature, moisture, EC) are recognized but not
 * imported. They are set aside before any air-metric matching, so their
 * position in the file can never decide what counts as air temperature or
 * air humidity (CSV QA F2).
 */
function isSoilHeader(normalized: string): boolean {
  return /soil/.test(normalized);
}

/**
 * Target, setpoint and goal columns record what the grower wants, and limit,
 * alarm, alert, threshold and trigger columns record a configured boundary;
 * neither is what a sensor measured. They are set aside before any soil or air
 * matching, so they can never be saved as a reading, whatever their position
 * in the file. Aggregates (min, max, avg) may be real readings and still import.
 */
export function isTargetHeader(normalized: string): boolean {
  // Standalone "sp"/"set" also match before a digit ("SP1"): ambiguous, so the
  // column is set aside (listed as not imported) rather than risk a setpoint.
  return (
    /target|goal|desired|ideal|set[\s_.-]?p(oin)?t/.test(normalized) ||
    /limit|alarm|alert|threshold|trigger/.test(normalized) ||
    /(^|[^a-z])(tgt|sp|s\.p\.?|set|setting)([^a-z]|$)/.test(normalized)
  );
}

interface SoilColumns {
  temperature: string | null;
  temperatureUnit: "C" | "F";
  moisture: string | null;
  ec: string | null;
}

/**
 * Soil headers are matched only against soil metrics, never air ones. A °C
 * soil temperature column wins over a °F duplicate; the duplicate is still a
 * recognized column, not an unsupported one.
 */
function classifySoilHeaders(soilHeaders: readonly string[]): {
  soil: SoilColumns;
  unsupported: string[];
} {
  const soil: SoilColumns = { temperature: null, temperatureUnit: "C", moisture: null, ec: null };
  let tempC: string | null = null;
  let tempF: string | null = null;
  const unsupported: string[] = [];
  for (const h of soilHeaders) {
    const k = normalizeHeader(h);
    if (/temp/.test(k)) {
      // The unit must be stated in the header. A soil temperature column
      // with no unit is never guessed as Celsius; it stays not imported.
      const unit = soilTempUnitFromHeader(k);
      if (unit === "F" && tempF == null) tempF = h;
      else if (unit === "C" && tempC == null) tempC = h;
      else unsupported.push(h);
    } else if (soil.moisture == null && /humidity|moisture|vwc|water|^humi/.test(k)) {
      soil.moisture = h;
    } else if (soil.ec == null && /(^|[^a-z])ec(soil)?([^a-z]|$)|conductiv/.test(k)) {
      soil.ec = h;
    } else {
      unsupported.push(h);
    }
  }
  soil.temperature = tempC ?? tempF;
  soil.temperatureUnit = tempC ? "C" : "F";
  return { soil, unsupported };
}

export function soilTempUnitFromHeader(k: string): "C" | "F" | null {
  if (/°f|℉|\(f\)|_f\b|[\s_-]f$|fahrenheit/.test(k)) return "F";
  if (/°c|℃|\(c\)|_c\b|[\s_-]c$|celsius/.test(k)) return "C";
  return null;
}

function fToCInRange(input: string | undefined): number | null {
  const f = parseNumber(input ?? "");
  if (f == null) return null;
  const c = Math.round(((f - 32) * 5 * 10) / 9) / 10;
  return c >= -20 && c <= 80 ? c : null;
}

function detectColumns(headers: string[]): {
  detected: DetectedColumns;
  unsupported: string[];
  soilUnsupported: string[];
  soil: SoilColumns;
} {
  const soilHeaders: string[] = [];
  const targets: string[] = [];
  const out: DetectedColumns = {
    timestamp: null,
    date: null,
    time: null,
    temperature: null,
    humidity: null,
    vpd: null,
    co2: null,
    ppfd: null,
  };

  const temperatureCandidates: string[] = [];

  for (const h of headers) {
    const k = normalizeHeader(h);
    if (isTargetHeader(k)) {
      targets.push(h);
      continue;
    }
    if (isSoilHeader(k)) {
      soilHeaders.push(h);
      continue;
    }
    if (
      out.timestamp == null &&
      /(^|[^a-z])timestamp([^a-z]|$)|^created.?at$|^recorded.?at$/.test(k)
    ) {
      out.timestamp = h;
      continue;
    }
    if (out.date == null && /^date$/.test(k)) {
      out.date = h;
      continue;
    }
    if (out.time == null && /^time$/.test(k)) {
      out.time = h;
      continue;
    }
    if (/temp/.test(k) && !/setpoint|target/.test(k)) {
      temperatureCandidates.push(h);
      continue;
    }
    if (out.humidity == null && /(humidity|^rh\b|^rh[^a-z]|^humi$)/.test(k)) {
      out.humidity = h;
      continue;
    }
    if (out.vpd == null && /(^|[^a-z])vpd([^a-z]|$)/.test(k)) {
      out.vpd = h;
      continue;
    }
    if (out.co2 == null && /(co2|co₂|carbon.?dioxide)/.test(k)) {
      out.co2 = h;
      continue;
    }
    // "par" must stand alone ("PAR", "par_umol"), not sit inside a word ("compare").
    if (out.ppfd == null && /ppfd|(^|[^a-z])par([^a-z]|$)|photosynthetic/.test(k)) {
      out.ppfd = h;
      continue;
    }
  }

  out.temperature = chooseTemperatureColumn(temperatureCandidates);
  const { soil, unsupported: soilUnsupported } = classifySoilHeaders(soilHeaders);
  // File order, so the preview lists columns as the grower sees them.
  const unsupported = headers.filter((h) => targets.includes(h) || soilUnsupported.includes(h));
  return { detected: out, unsupported, soilUnsupported, soil };
}

function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .trim();
}

function chooseTemperatureColumn(candidates: readonly string[]): string | null {
  if (candidates.length === 0) return null;
  const celsius = candidates.find((h) => unitFromHeader(h) === "C");
  if (celsius) return celsius;
  const fahrenheit = candidates.find((h) => unitFromHeader(h) === "F");
  if (fahrenheit) return fahrenheit;
  return candidates[0];
}

function unitFromHeader(header: string): RawTempUnit {
  const k = header.toLowerCase();
  if (/(°?f\b|fahrenheit|temp_f|tempf)/.test(k)) return "F";
  if (/(°?c\b|celsius|temp_c|tempc)/.test(k)) return "C";
  return "unknown";
}

function collectTemperatureSample(
  rows: string[][],
  headers: string[],
  tempHeader: string,
): number[] {
  const idx = headers.indexOf(tempHeader);
  if (idx < 0) return [];
  const out: number[] = [];
  for (const r of rows) {
    const n = parseNumber((r[idx] ?? "").trim());
    if (n != null) out.push(n);
    if (out.length >= 50) break;
  }
  return out;
}

/** Grow-plausible raw temperatures covering both °C and °F. Values outside this
 * band (for example 999) are outliers and must not decide the column unit. */
const TEMP_UNIT_PLAUSIBLE_MIN = -40;
const TEMP_UNIT_PLAUSIBLE_MAX = 140;

function unitFromValues(sample: number[]): { unit: RawTempUnit; ambiguous: boolean } {
  if (sample.length === 0) return { unit: "unknown", ambiguous: false };
  const plausible = sample.filter(
    (n) => Number.isFinite(n) && n >= TEMP_UNIT_PLAUSIBLE_MIN && n <= TEMP_UNIT_PLAUSIBLE_MAX,
  );
  // When every sampled value is outside the band, fall back to the raw
  // min/max so an all-high Fahrenheit column (141–176) is not read as °C.
  const decided = plausible.length > 0 ? plausible : sample.filter((n) => Number.isFinite(n));
  if (decided.length === 0) return { unit: "unknown", ambiguous: true };
  const max = Math.max(...decided);
  const min = Math.min(...decided);
  if (max > 45) return { unit: "F", ambiguous: false };
  // 0–45: ambiguous overlap range (could be °C or low °F)
  if (min >= 0 && max <= 45) return { unit: "C", ambiguous: true };
  return { unit: "C", ambiguous: false };
}

/** The row's raw timestamp text, or null when the time cell is blank. */
function readTimestampText(rec: Record<string, string>, detected: DetectedColumns): string | null {
  if (detected.timestamp) {
    const v = (rec[detected.timestamp] ?? "").trim();
    return v || null;
  }
  if (detected.date && detected.time) {
    const d = (rec[detected.date] ?? "").trim();
    const t = (rec[detected.time] ?? "").trim();
    return d ? `${d} ${t}`.trim() : null;
  }
  if (detected.date) {
    const d = (rec[detected.date] ?? "").trim();
    return d || null;
  }
  if (detected.time) {
    const t = (rec[detected.time] ?? "").trim();
    // Return the original non-empty text so a bad standalone Time cell is
    // reported as invalid_timestamp. The row loop still requires a full
    // datetime before interpreting a standalone Time value.
    return t || null;
  }
  return null;
}

/** A humidity header or a cell that already says percent is not a 0–1 fraction. */
export class CsvExplicitPercentColumn {
  static headerIsPercent(header: string): boolean {
    const key = header.toLowerCase();
    return key.includes("%") || key.includes("percent") || /(^|[^a-z])pct($|[^a-z])/.test(key);
  }

  static cellStatesPercent(cell: string): boolean {
    return cell.includes("%");
  }

  static numericText(cell: string): string {
    return cell.replace(/%$/, "");
  }

  static readingAsPercent(header: string, cell: string, value: number): number {
    if (
      CsvExplicitPercentColumn.headerIsPercent(header) ||
      CsvExplicitPercentColumn.cellStatesPercent(cell)
    ) {
      return value;
    }
    if (value > 0 && value <= 1) return value * 100;
    return value;
  }
}

/** Soil EC headers in µS/cm convert into the app unit, mS/cm. */
export class CsvSoilEcUnit {
  static headerIsMicrosiemensPerCentimeter(header: string): boolean {
    const key = header.toLowerCase().replace(/[µμ]/g, "u");
    return /(?:^|[^a-z])us\/cm/.test(key) || key.includes("microsiemen");
  }

  static toMilliSiemensPerCentimeter(header: string, value: number): number {
    return CsvSoilEcUnit.headerIsMicrosiemensPerCentimeter(header) ? value / 1000 : value;
  }
}

export type CsvSoilEcRead =
  | { kind: "absent" }
  | { kind: "value"; mSPerCm: number }
  | { kind: "unreadable" }
  | { kind: "out_of_range" };

/** An unreadable soil EC cell is not a skipped row. An out-of-range value is. */
export class CsvSoilEcCell {
  static read(header: string | null, cell: string): CsvSoilEcRead {
    if (!header) return { kind: "absent" };
    const text = cell.trim();
    if (text === "") return { kind: "absent" };
    const n = parseNumber(text);
    if (n == null) return { kind: "unreadable" };
    const ms = CsvSoilEcUnit.toMilliSiemensPerCentimeter(header, n);
    if (ms < 0 || ms > 20) return { kind: "out_of_range" };
    return { kind: "value", mSPerCm: ms };
  }
}

/**
 * A `Time` column is a clock time when a `Date` column is also present.
 * GGS app exports have no Date or Timestamp column: `Time` holds the full
 * wall-clock datetime. A clock-only cell stays unrecognized.
 */
export class CsvStandaloneTimeColumn {
  static looksLikeDateTime(value: string): boolean {
    return /^\d{4}-\d{1,2}-\d{1,2}[T ]\d{1,2}:\d{2}/.test(value.trim());
  }

  static holdsDateTime(
    rows: readonly string[][],
    headers: readonly string[],
    timeHeader: string,
  ): boolean {
    const idx = headers.indexOf(timeHeader);
    if (idx < 0) return false;
    for (const row of rows) {
      const cell = (row[idx] ?? "").trim();
      if (cell === "") continue;
      if (CsvStandaloneTimeColumn.looksLikeDateTime(cell)) return true;
    }
    return false;
  }
}

/**
 * Comma grouping is thousands only when the first group is 1–3 digits with no
 * leading zero, and every later group has exactly three digits. A leading
 * `+` or `-` is allowed. A group such as `1,5` or `0,015` is ambiguous and
 * is rejected.
 */
export class CsvNumericText {
  static readonly THOUSANDS_GROUPED = /^[+-]?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/;

  static hasAmbiguousCommaGrouping(input: string): boolean {
    const text = `${input ?? ""}`.trim();
    return text.includes(",") && !CsvNumericText.THOUSANDS_GROUPED.test(text);
  }
}

function parseNumber(input: string): number | null {
  const trimmed = `${input ?? ""}`.trim();
  if (trimmed === "") return null;
  if (trimmed.includes(",")) {
    if (!CsvNumericText.THOUSANDS_GROUPED.test(trimmed)) return null;
    const grouped = Number(trimmed.replace(/,/g, ""));
    return Number.isFinite(grouped) ? grouped : null;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function parseMetric(input: string | undefined, min: number, max: number): number | null {
  const n = parseNumber(input ?? "");
  if (n == null) return null;
  return n >= min && n <= max ? n : null;
}
