/**
 * Presentation-only vendor identity for historical CSV imports.
 * The stored sensor source stays "csv".
 */
import { getCsvVendorLineage, type CsvSourceApp } from "@/lib/sensorReadingVendorLineage";

/** AC Infinity, including spaced or punctuated forms, except a leading "not". */
function mentionsAcInfinity(haystack: string): boolean {
  const re = /ac[\s._-]*infinity\b/g;
  for (const match of haystack.matchAll(re)) {
    const before = haystack.slice(0, match.index ?? 0);
    if (before.length > 0 && /[a-z0-9]$/.test(before)) continue;
    if (/not[\s._-]*$/i.test(before)) continue;
    return true;
  }
  return false;
}

const VENDOR_LABEL: Record<CsvSourceApp, string> = {
  ac_infinity: "AC Infinity",
  spider_farmer: "Spider Farmer",
  vivosun: "Vivosun",
};

const SPIDER_FARMER_DEVICE_METRIC_HEADERS = [
  "temperature(°c)",
  "temperature(°f)",
  "humidity",
  "vpd",
  "co2",
  "ppfd",
  "temperature_soil(°c)",
  "temperature_soil_f(°f)",
  "humidity_soil",
  "ec_soil",
] as const;

export class CsvImportVendorIdentity {
  static detect(
    fileName: string | null | undefined,
    headers: readonly string[],
  ): CsvSourceApp | null {
    const haystack = `${fileName ?? ""}\n${headers.join("\n")}`.toLowerCase();
    // A leading "not" is a negative fixture name, not the vendor.
    if (mentionsAcInfinity(haystack)) return "ac_infinity";
    if (/spider[\s._-]*farmer/.test(haystack)) return "spider_farmer";
    if (/\bvivosun\b/.test(haystack)) return "vivosun";
    if (CsvImportVendorIdentity.matchesGgsAppExport(headers)) return "spider_farmer";
    if (CsvImportVendorIdentity.matchesSpiderFarmerDeviceExport(headers)) return "spider_farmer";
    return null;
  }

  /**
   * Spider Farmer GGS app export: short headers and a `Time` column that
   * holds the datetime. Filenames from the app are hashes, so the header
   * signature is the identity. `humidity_soil` / `Timestamp` exports are a
   * different dialect and are not this signature.
   */
  static matchesGgsAppExport(headers: readonly string[]): boolean {
    const keys = new Set(
      headers.map((header) =>
        header
          .replace(/^\uFEFF/, "")
          .trim()
          .toLowerCase(),
      ),
    );
    const hasTime = keys.has("time");
    const hasTemp = keys.has("temp(f)") || keys.has("tempsoil(f)");
    const hasMoisture = keys.has("humi") || keys.has("humisoil");
    return hasTime && hasTemp && hasMoisture;
  }

  /**
   * Spider Farmer THP/GGS device and sensor export dialect: carries
   * `deviceSerialnum`, `Timestamp`, and at least one Spider Farmer air or soil
   * metric header (for example `humidity_soil`, `ec_soil`, `temperature(°C)`).
   */
  static matchesSpiderFarmerDeviceExport(headers: readonly string[]): boolean {
    const keys = new Set(
      headers.map((header) =>
        header
          .replace(/^\uFEFF/, "")
          .trim()
          .toLowerCase(),
      ),
    );
    if (!keys.has("deviceserialnum") || !keys.has("timestamp")) return false;
    return SPIDER_FARMER_DEVICE_METRIC_HEADERS.some((header) => keys.has(header));
  }

  static vpdSource(row: { vpd_source?: unknown; raw_payload?: unknown }): "derived" | "csv" | null {
    if (row.vpd_source === "derived" || row.vpd_source === "csv") return row.vpd_source;
    const payload =
      row.raw_payload && typeof row.raw_payload === "object" && !Array.isArray(row.raw_payload)
        ? (row.raw_payload as { vpd_source?: unknown })
        : null;
    if (payload?.vpd_source === "derived" || payload?.vpd_source === "csv") {
      return payload.vpd_source;
    }
    return null;
  }

  static label(sourceApp: CsvSourceApp | null | undefined): string | null {
    if (!sourceApp) return null;
    return VENDOR_LABEL[sourceApp] ?? null;
  }

  /** "CSV" or "CSV · AC Infinity". Never replaces the stored source value. */
  static sourceBadge(vendorLabel: string | null | undefined): string {
    return vendorLabel ? `CSV · ${vendorLabel}` : "CSV";
  }

  static fromStoredRow(row: { source?: string | null; raw_payload?: unknown }): string | null {
    const lineage = getCsvVendorLineage(row);
    if (lineage) return lineage.vendorLabel;
    const payload =
      row.raw_payload && typeof row.raw_payload === "object" && !Array.isArray(row.raw_payload)
        ? (row.raw_payload as Record<string, unknown>)
        : null;
    const fileName =
      typeof payload?.import_file_name === "string" ? payload.import_file_name : null;
    const rawRow = payload?.raw_row;
    const headers =
      rawRow && typeof rawRow === "object" && !Array.isArray(rawRow)
        ? Object.keys(rawRow as Record<string, unknown>)
        : [];
    return CsvImportVendorIdentity.label(CsvImportVendorIdentity.detect(fileName, headers));
  }

  static badgeForRows(
    rows: ReadonlyArray<{ source?: string | null; raw_payload?: unknown }>,
  ): string {
    const labels = new Set<string>();
    for (const row of rows) {
      if ((row.source ?? "").toLowerCase() !== "csv") continue;
      const label = CsvImportVendorIdentity.fromStoredRow(row);
      if (label) labels.add(label);
    }
    if (labels.size === 1) return CsvImportVendorIdentity.sourceBadge([...labels][0]);
    if (labels.size > 1) return "CSV · Multiple sources";
    return "CSV";
  }
}
