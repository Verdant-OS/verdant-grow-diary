/**
 * importedSensorHistoryViewModel
 *
 * Pure read-only view model for the Tent Detail "Imported sensor history"
 * panel. Given the tent's dedicated imported-history rows, it keeps only the
 * explicit, bounded CSV source allowlist and summarizes count / earliest / latest / metrics
 * plus a capped list of safe display rows. Supports a local, read-only
 * metric filter (no query params, no new fetches).
 *
 * Safety contract:
 *   - Only rows with an explicitly permitted CSV source are surfaced.
 *   - This view model does not read `raw_payload`. The panel vendor badge
 *     reads `source_app` (and legacy `import_file_name` / `raw_row` headers)
 *     and does not render the payload.
 *   - No automation, no alerts, no Action Queue, no AI calls.
 *   - Deterministic ordering (captured_at desc, ties broken by metric asc).
 *   - Stable, null-safe output shape — usable from JSX without
 *     additional transforms.
 */

import { isCsvHistoryRow } from "@/lib/aiDoctorCsvHistoryContextRules";
import {
  CONTROLLER_SOIL_LABEL,
  SOIL_PROBE_SCOPE_CONTROLLER,
  isSoilMetric,
  type SoilProbeScope,
} from "@/lib/csvImportConflictRules";
import { CSV_DERIVED_VPD_LABEL } from "@/lib/environmentCsvTimelineContextViewModel";
import {
  AIR_TEMP_C_RANGE,
  HUMIDITY_RANGE,
  SUBSTRATE_TEMP_C_RANGE,
  VWC_RANGE,
} from "@/constants/csvValidationRanges";
import { VPD_REALISTIC_RANGE } from "@/lib/manualSensorSnapshotQualityRules";
import {
  convertCelsiusForDisplay,
  getTemperatureUnitSymbol,
  type TemperatureUnitPreference,
} from "@/lib/temperatureUnitPreference";

export const IMPORTED_SENSOR_HISTORY_SOURCE = "csv" as const;
export const IMPORTED_SENSOR_HISTORY_DEFAULT_LIMIT = 25;
export const IMPORTED_SENSOR_HISTORY_ALL_METRICS = "all" as const;

export type ImportedSensorHistoryMetricFilter = typeof IMPORTED_SENSOR_HISTORY_ALL_METRICS | string;

export type ImportedSensorHistoryReadStatus = "loading" | "paused" | "error" | "success";

/**
 * Keep unresolved first reads and cached-empty refreshes distinct from an
 * established empty result, including reads paused while offline.
 * Existing non-empty history remains visible while React Query refreshes it.
 */
export function resolveImportedSensorHistoryReadStatus(input: {
  isError: boolean;
  isFetching: boolean;
  hasRows: boolean;
  isPending?: boolean;
  isPaused?: boolean;
}): ImportedSensorHistoryReadStatus {
  if (input.isError) return "error";
  if (!input.hasRows) {
    if (input.isPaused) return "paused";
    if (input.isPending || input.isFetching) return "loading";
  }
  return "success";
}

export interface ImportedSensorHistoryInputRow {
  tent_id: string | null;
  source: string | null;
  metric: string | null;
  /** Canonical ts column on sensor_readings. */
  ts?: string | null;
  /** Optional captured_at (CSV imports populate this). */
  captured_at?: string | null;
  created_at?: string | null;
  value?: number | null;
  /** Optional validity flag used by historical-review eligibility. */
  quality?: string | null;
  /** Provenance already extracted by the caller. Calculated VPD is never labeled as a measured reading. */
  vpd_source?: "derived" | "csv" | null;
  /** Provenance already extracted by the caller. Older rows have none and stay unlabeled. */
  soil_probe_scope?: SoilProbeScope | null;
}

export interface ImportedSensorHistoryDisplayRow {
  capturedAt: string;
  metric: string;
  /** User-facing label; the canonical metric remains the stable filter key. */
  metricLabel: string;
  value: number | null;
  /** Display-only rounded value; `value` retains the stored precision. Units are known CSV keys only. */
  displayValue: string;
  /** Plain-language row warning when the stored value is outside plausibility bounds. */
  outOfRangeNote: string | null;
  /** Says when a soil value is the controller's, not one probe's. */
  soilScopeNote: string | null;
}

export interface ImportedSensorHistoryMetricOption {
  /** Stable id used as selection value. "all" for the all-metrics option. */
  id: ImportedSensorHistoryMetricFilter;
  /** Display label. */
  label: string;
  /** Count of CSV rows matching this option (across the full imported set). */
  count: number;
}

export interface ImportedSensorHistoryViewModel {
  isEmpty: boolean;
  totalCount: number;
  /** Count of rows matching the active metric filter (across full set). */
  visibleCount: number;
  earliestCapturedAt: string | null;
  latestCapturedAt: string | null;
  metrics: string[];
  metricOptions: ImportedSensorHistoryMetricOption[];
  selectedMetric: ImportedSensorHistoryMetricFilter;
  recentRows: ImportedSensorHistoryDisplayRow[];
}

function pickCapturedAt(row: ImportedSensorHistoryInputRow): string | null {
  const candidate = row.captured_at ?? row.ts ?? null;
  if (candidate == null) return null;
  const trimmed = typeof candidate === "string" ? candidate.trim() : "";
  if (trimmed.length === 0) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

function normalizeSelected(
  selected: ImportedSensorHistoryMetricFilter | null | undefined,
  metrics: string[],
): ImportedSensorHistoryMetricFilter {
  if (
    !selected ||
    selected === IMPORTED_SENSOR_HISTORY_ALL_METRICS ||
    !metrics.includes(selected)
  ) {
    return IMPORTED_SENSOR_HISTORY_ALL_METRICS;
  }
  return selected;
}

export const IMPORTED_CALCULATED_VPD_LABEL = CSV_DERIVED_VPD_LABEL;

const IMPORTED_METRIC_LABELS: Record<string, string> = {
  humidity_pct: "Humidity",
  vpd_kpa: "VPD",
  co2_ppm: "CO₂",
  ppfd: "PPFD",
  soil_moisture_pct: "Soil moisture",
  ec: "EC",
};

function formatMetricLabel(
  metric: string,
  temperatureUnit: TemperatureUnitPreference,
  vpdSource?: "derived" | "csv" | null,
): string {
  if (metric === "temperature_c")
    return `Temperature (${getTemperatureUnitSymbol(temperatureUnit)})`;
  if (metric === "soil_temp_c")
    return `Soil temperature (${getTemperatureUnitSymbol(temperatureUnit)})`;
  if (metric === "vpd_kpa" && vpdSource === "derived") return IMPORTED_CALCULATED_VPD_LABEL;
  return IMPORTED_METRIC_LABELS[metric] ?? metric;
}

function formatImportedValue(
  metric: string,
  value: number | null,
  temperatureUnit: TemperatureUnitPreference,
): string {
  if (value === null) return "—";
  switch (metric) {
    case "temperature_c":
    case "soil_temp_c": {
      const displayed = convertCelsiusForDisplay(value, temperatureUnit);
      return displayed === null
        ? "—"
        : `${Number(displayed.toFixed(1))} ${getTemperatureUnitSymbol(temperatureUnit)}`;
    }
    case "humidity_pct":
    case "soil_moisture_pct":
      return `${Number(value.toFixed(1))}%`;
    case "vpd_kpa":
      return `${Number(value.toFixed(2))} kPa`;
    case "co2_ppm":
      return `${Math.round(value)} ppm`;
    case "ppfd":
      return `${Math.round(value)} µmol/m²/s`;
    case "ec":
      return `${value} mS/cm`;
    default:
      // An unfamiliar imported key cannot establish a unit.
      return String(value);
  }
}

function resolveOutOfRangeNote(metric: string, value: number | null): string | null {
  if (value === null) return null;
  switch (metric) {
    case "temperature_c":
      return value < AIR_TEMP_C_RANGE.min || value > AIR_TEMP_C_RANGE.max
        ? "Temperature is out of range."
        : null;
    case "soil_temp_c":
      return value < SUBSTRATE_TEMP_C_RANGE.min || value > SUBSTRATE_TEMP_C_RANGE.max
        ? "Soil temperature is out of range."
        : null;
    case "humidity_pct":
      return value < HUMIDITY_RANGE.min || value > HUMIDITY_RANGE.max
        ? "Humidity is out of range."
        : null;
    case "soil_moisture_pct":
      return value < VWC_RANGE.min || value > VWC_RANGE.max
        ? "Soil moisture is out of range."
        : null;
    case "vpd_kpa":
      return value < VPD_REALISTIC_RANGE.min || value > VPD_REALISTIC_RANGE.max
        ? "VPD is out of range."
        : null;
    default:
      return null;
  }
}

export function buildImportedSensorHistoryViewModel(args: {
  readings: ReadonlyArray<ImportedSensorHistoryInputRow>;
  limit?: number;
  selectedMetric?: ImportedSensorHistoryMetricFilter | null;
  /** Explicit display unit. Omitted callers retain canonical Celsius; no storage reads here. */
  temperatureUnit?: TemperatureUnitPreference;
}): ImportedSensorHistoryViewModel {
  const temperatureUnit = args.temperatureUnit ?? "celsius";
  const limit = Math.max(1, Math.floor(args.limit ?? IMPORTED_SENSOR_HISTORY_DEFAULT_LIMIT));
  const csvRows = (args.readings ?? []).filter((r) => r && isCsvHistoryRow(r));

  if (csvRows.length === 0) {
    return {
      isEmpty: true,
      totalCount: 0,
      visibleCount: 0,
      earliestCapturedAt: null,
      latestCapturedAt: null,
      metrics: [],
      metricOptions: [],
      selectedMetric: IMPORTED_SENSOR_HISTORY_ALL_METRICS,
      recentRows: [],
    };
  }

  const metricsSet = new Set<string>();
  const metricCounts = new Map<string, number>();
  let minMs: number | null = null;
  let maxMs: number | null = null;
  for (const r of csvRows) {
    if (r.metric && typeof r.metric === "string") {
      metricsSet.add(r.metric);
      metricCounts.set(r.metric, (metricCounts.get(r.metric) ?? 0) + 1);
    }
    const iso = pickCapturedAt(r);
    if (iso == null) continue;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) continue;
    if (minMs === null || ms < minMs) minMs = ms;
    if (maxMs === null || ms > maxMs) maxMs = ms;
  }

  const metrics = Array.from(metricsSet).sort();
  const selectedMetric = normalizeSelected(args.selectedMetric, metrics);

  const metricOptions: ImportedSensorHistoryMetricOption[] = [
    {
      id: IMPORTED_SENSOR_HISTORY_ALL_METRICS,
      label: "All metrics",
      count: csvRows.length,
    },
    ...metrics.map((m) => {
      const vpdRows = m === "vpd_kpa" ? csvRows.filter((r) => r.metric === "vpd_kpa") : [];
      const allCalculated = vpdRows.length > 0 && vpdRows.every((r) => r.vpd_source === "derived");
      return {
        id: m,
        label: allCalculated
          ? IMPORTED_CALCULATED_VPD_LABEL
          : formatMetricLabel(m, temperatureUnit),
        count: metricCounts.get(m) ?? 0,
      };
    }),
  ];

  const matchingRows =
    selectedMetric === IMPORTED_SENSOR_HISTORY_ALL_METRICS
      ? csvRows
      : csvRows.filter((r) => r.metric === selectedMetric);

  // Deterministic sort: latest captured_at first, ties broken by metric asc.
  const sorted = [...matchingRows].sort((a, b) => {
    const aMs = Date.parse(pickCapturedAt(a) ?? "") || 0;
    const bMs = Date.parse(pickCapturedAt(b) ?? "") || 0;
    if (aMs !== bMs) return bMs - aMs;
    return (a.metric ?? "").localeCompare(b.metric ?? "");
  });

  const recentRows: ImportedSensorHistoryDisplayRow[] = [];
  for (const r of sorted) {
    if (recentRows.length >= limit) break;
    const capturedAt = pickCapturedAt(r);
    if (capturedAt == null) continue;
    if (!r.metric) continue;
    const value = typeof r.value === "number" && Number.isFinite(r.value) ? r.value : null;
    recentRows.push({
      capturedAt,
      metric: r.metric,
      metricLabel: formatMetricLabel(r.metric, temperatureUnit, r.vpd_source),
      value,
      displayValue: formatImportedValue(r.metric, value, temperatureUnit),
      outOfRangeNote: resolveOutOfRangeNote(r.metric, value),
      soilScopeNote:
        isSoilMetric(r.metric) && r.soil_probe_scope === SOIL_PROBE_SCOPE_CONTROLLER
          ? CONTROLLER_SOIL_LABEL
          : null,
    });
  }

  return {
    isEmpty: false,
    totalCount: csvRows.length,
    visibleCount: matchingRows.length,
    earliestCapturedAt: minMs !== null ? new Date(minMs).toISOString() : null,
    latestCapturedAt: maxMs !== null ? new Date(maxMs).toISOString() : null,
    metrics,
    metricOptions,
    selectedMetric,
    recentRows,
  };
}

export const IMPORTED_SENSOR_HISTORY_ANCHOR_ID = "imported-history" as const;
export const IMPORTED_SENSOR_HISTORY_EMPTY_COPY =
  "No CSV readings are available for this tent in the current history view." as const;
export const IMPORTED_SENSOR_HISTORY_NOT_LIVE_COPY = "Not live data" as const;
