/**
 * dashboardEnvironmentSnapshotViewModel — pure helper that turns a tent's
 * raw `sensor_readings` rows into a labeled, display-ready snapshot view
 * for the Dashboard Environment Snapshot strip.
 *
 * Responsibilities:
 *  - Resolve verified source label (Ecowitt / Manual / CSV / Stale /
 *    Invalid / Unknown). Never promotes unknown → Live.
 *  - Derive per-metric status (ok / stale / invalid / unknown) using
 *    existing helpers: `isStale`, `evaluateSensorQuality`. No JSX-local
 *    thresholds.
 *  - Resolve the verified `captured_at` for the latest reading and never
 *    invent a timestamp when it is missing/invalid.
 *
 * No I/O, no React, no automation, no device control.
 */
import {
  captureRefIn,
  captureRefsKnown,
  captureRefsMatch,
  rowCaptureRef,
} from "@/lib/sensorCaptureRefRules";
import { format } from "date-fns";
import { calculateVPD } from "@/lib/sensors/calculateVPD";
import { CaptureFreshness, type SameCaptureClimate } from "@/lib/captureFreshnessRules";
import { isStale, snapshotFromReadings, type SensorReadingLike } from "@/lib/sensorSnapshot";
import { isCapturedBeyondFutureSkew } from "@/lib/captureFutureSkewRules";
import { evaluateSensorQuality } from "@/lib/sensorQuality";
import { classifyManualMetric } from "@/lib/sensorTruthRules";
import { resolveSensorSourceLabel } from "@/lib/sensorSourceLabelRules";
import {
  classifyRhAgainstStage,
  classifyTempAgainstStage,
  environmentMetricChipStatus,
} from "@/lib/environmentStageTargetRules";
import { classifyVpdAgainstStage, vpdMetricChipStatus } from "@/lib/stageAwareVpdTargets";
import { formatSensorChartDisplayNumber } from "@/lib/sensorChartAxisRules";
import { tempFFromC } from "@/lib/temperatureUnits";
import type { TemperatureUnitPreference } from "@/lib/temperatureUnitPreference";
import type { SensorReadingSource } from "@/mock";
import { isDiagnosticSensorProvenanceRow } from "@/lib/sensorProvenanceFenceRules";
import { resolveSensorObservationTime } from "@/lib/sensorObservationTimeRules";
import { isClimateMetric } from "@/lib/tonightTentHomeViewModel";

export type MetricStatus = "ok" | "stale" | "invalid" | "degraded" | "unknown";

export interface MetricView {
  key: "temp" | "rh" | "vpd";
  label: string;
  /** Display value without unit; "—" when unknown. */
  display: string;
  unit: string;
  /**
   * Chip color, capped by metric status: an invalid metric renders "bad"
   * and a stale/degraded metric never renders the healthy "ok" green,
   * so a flagged value cannot look healthy beside its status label.
   */
  chipStatus: "ok" | "warn" | "bad";
  status: MetricStatus;
  /** "Stale" | "Invalid" | "Degraded" | "Unknown" or null when ok. */
  statusLabel: string | null;
  /**
   * VPD only, and only when a number is shown: whether that number is a
   * stored vpd_kpa reading or was calculated from temperature and RH. The
   * Tents list labels it and shows the calculated value beside a stored one
   * (core-loop walk, 2026-11-18). Omitted when unknown or not a VPD.
   */
  origin?: VpdOrigin;
  /**
   * VPD only: set when a VPD from another record (it keeps its own source and
   * age) has the latest cohort's capture instant and source, and the cohort is
   * one capture. A Quick Log reading is such a case: Tonight reads it from the
   * diary snapshot, but the cohort rows carry no diary identity. Omitted
   * otherwise.
   */
  cohortInstant?: true;
  /**
   * The unrounded number shown, in °C, % or kPa. Set only when the caller asks
   * for it (`includeGradingValues`) and the metric is ok and from a live or
   * manual capture, the only sources the alerts compare with a target.
   */
  gradingValue?: number;
}

/**
 * True only for the one proven equivalence between a canonical VPD and a
 * cohort whose capture refs never match: a Quick Log reading. Its canonical
 * VPD names one diary entry (`diary:<id>`) and its cohort rows are synthetic
 * manual sensor rows of one capture (`sensor:<ms>:manual`). A canonical VPD
 * that names a sensor row, or a cohort of another family or of several
 * captures, is another capture and stays off the card (Codex P2 on #3110 at
 * f403ea8d).
 */
function isQuickLogDiaryCapture(
  canonicalRefs: readonly (string | null)[] | null | undefined,
  cohortRefs: readonly (string | null)[],
): boolean {
  if (!captureRefsKnown(canonicalRefs) || !captureRefsKnown(cohortRefs)) return false;
  if (!canonicalRefs.every((ref) => ref.startsWith("diary:"))) return false;
  // One diary entry: a canonical VPD that names several entries is not the one
  // Quick Log capture (Seat A P3-2 on #3122 at 640810cd).
  if (!canonicalRefs.every((ref) => captureRefsMatch(ref, canonicalRefs[0]))) return false;
  if (!cohortRefs.every((ref) => /^sensor:\d+:manual(?::dev:.+)?$/.test(ref))) return false;
  return cohortRefs.every((ref) => captureRefsMatch(ref, cohortRefs[0]));
}

/** Where a shown VPD number came from. */
export type VpdOrigin = "stored" | "calculated";

export interface TentSnapshotView {
  hasReading: boolean;
  /** Verified source label for the badge (never "Live" for unknown). */
  sourceLabel: string;
  /** ISO timestamp of the verified captured time, or null when missing. */
  lastUpdatedIso: string | null;
  /** Human-readable last-updated string, or "Unknown" when missing. */
  lastUpdatedDisplay: string;
  stale: boolean;
  invalid: boolean;
  /** True only for one coherent live/manual/CSV latest-source cohort. */
  provenanceEligible: boolean;
  /** Fresh, valid, provenance-eligible evidence may receive stage guidance. */
  canAssessStage: boolean;
  metrics: MetricView[];
  /**
   * Set only when the shown VPD is the latest cohort's own stored reading,
   * so its source and age are the cohort's. The Tents list names them beside
   * that VPD, as it already does for a VPD from another capture. Omitted
   * otherwise.
   */
  cohortVpdProvenance?: TentSnapshotProvenance;
  /**
   * Set when the shown stored VPD belongs to the latest cohort's own capture,
   * whichever label describes it: the cohort's stored reading, or Tonight's
   * value for that same capture shown with its own source (a live capture
   * that aged into "stale"). Capture identity only, never a caption: the
   * Tents list's calculated companion keys on it (Copilot on #3135).
   */
  cohortVpdCapture?: true;
}

export interface BuildTentSnapshotInput extends SensorReadingLike {
  captured_at?: string | null;
  raw_payload?: unknown;
  /**
   * Raw `sensor_readings.quality` intake-validation flag. Authoritative
   * downgrade signal: "invalid"/"stale" here must never render as
   * OK/fresh (mirrors aiDoctorContextCompiler.classifySource — explicit
   * flags win over value plausibility and age). Never an upgrade.
   */
  quality?: string | null;
  /** Capture identity when the row stands in for another record (`sensorCaptureRefRules`). */
  capture_ref?: string | null;
}

/**
 * Explicit per-row downgrade flag: intake `quality` wins ("ok" | "degraded"
 * | "stale" | "invalid" is the persisted vocabulary), then a canonical
 * "invalid"/"stale" source value. Returns null when the row carries no
 * explicit flag. Only ever downgrades — an "ok"/unknown flag grants nothing.
 */
function explicitRowFlag(r: BuildTentSnapshotInput): "invalid" | "stale" | "degraded" | null {
  const q = (r.quality ?? "").toString().toLowerCase().trim();
  if (q === "invalid") return "invalid";
  if (q === "stale") return "stale";
  if (q === "degraded") return "degraded";
  const s = (r.source ?? "").toString().toLowerCase().trim();
  if (s === "invalid") return "invalid";
  if (s === "stale") return "stale";
  return null;
}

/** Reading metric key that feeds each MetricView slot. */
const METRIC_READING_KEY: Record<"temp" | "rh" | "vpd", string> = {
  temp: "temperature_c",
  rh: "humidity_pct",
  vpd: "vpd_kpa",
};

const EMPTY: TentSnapshotView = {
  hasReading: false,
  sourceLabel: "Unknown",
  lastUpdatedIso: null,
  lastUpdatedDisplay: "Unknown",
  stale: false,
  invalid: false,
  provenanceEligible: false,
  canAssessStage: false,
  metrics: [],
};

export type TentSnapshotProvenance = "live" | "manual" | "csv" | "demo" | "unverified";

function classifyRowProvenance(row: BuildTentSnapshotInput): TentSnapshotProvenance {
  if (isDiagnosticSensorProvenanceRow(row)) return "demo";
  const source = typeof row.source === "string" ? row.source.trim().toLowerCase() : "";
  if (source === "live" || source === "pi_bridge") return "live";
  if (source === "manual") return "manual";
  if (source === "csv" || source === "import") return "csv";
  if (source === "demo" || source === "sim") return "demo";
  return "unverified";
}

/**
 * Resolve only a source-coherent latest group. Mixing source classes is
 * unverified even when each individual row looks plausible.
 */
function classifyLatestGroupProvenance(
  rows: readonly BuildTentSnapshotInput[],
): TentSnapshotProvenance {
  const classes = new Set(rows.map(classifyRowProvenance));
  if (classes.size !== 1) return "unverified";
  return classes.values().next().value ?? "unverified";
}

function pickVendor(rows: BuildTentSnapshotInput[]): string | null {
  for (const r of rows) {
    const p = r.raw_payload;
    if (p && typeof p === "object") {
      const direct = (p as { vendor?: unknown }).vendor;
      if (typeof direct === "string" && direct) return direct;
      const meta = (p as { metadata?: unknown }).metadata;
      if (meta && typeof meta === "object") {
        const v = (meta as { vendor?: unknown }).vendor;
        if (typeof v === "string" && v) return v;
      }
    }
  }
  return null;
}

function resolveCapturedAt(
  rows: BuildTentSnapshotInput[],
  fallbackTs: string | null,
): string | null {
  for (const r of rows) {
    const c = r.captured_at;
    if (typeof c === "string" && c) {
      const t = new Date(c).getTime();
      if (Number.isFinite(t)) return c;
    }
  }
  if (fallbackTs) {
    const t = new Date(fallbackTs).getTime();
    if (Number.isFinite(t)) return fallbackTs;
  }
  return null;
}

function formatNumber(v: number | null, metric: "temp" | "rh" | "vpd"): string {
  if (v === null || !Number.isFinite(v)) return "—";
  return formatSensorChartDisplayNumber(v, metric);
}

export interface BuildTentSnapshotViewOptions {
  /**
   * Temperature display unit. Stored sensor values are canonical Celsius;
   * the default ("fahrenheit") preserves the Dashboard strip's existing
   * display. Callers honoring the grower's saved unit preference (e.g. the
   * Tents list) resolve it themselves and pass it in — this module stays
   * pure and never reads storage.
   */
  temperatureUnit?: TemperatureUnitPreference;
  /**
   * Grade a capture dated beyond the shared clock-skew allowance
   * (`CAPTURE_FUTURE_SKEW_MS`) as Stale, as the plant page's Current
   * Environment does (#3171). The Dashboard tent card passes true. Omitted,
   * future captures keep the caller's own handling: the Tents list grades a
   * manual card by its own boundary (tentEnvironmentSnapshotFallbackRules).
   */
  staleBeyondFutureSkew?: boolean;
  /**
   * The tent's canonical VPD, as the Dashboard's Tonight card derives it
   * (VER-189, docs/specs/dashboard-canonical-tent-vpd.md; #2268). It replaces
   * the latest-cohort stored vpd_kpa. From the cohort's own capture it is
   * graded like the cohort's other metrics. From any other capture it is
   * graded and labelled with its own source and age, never the cohort's
   * (Codex P1 on #2303). Omitted, the stored value is used.
   */
  canonicalVpd?: CanonicalTentVpd | null;
  /** Set when rows were replaced by this canonical VPD's newer climate. */
  adoptedNewestClimate?: boolean;
  /** Add `gradingValue` to each metric that may be compared with a target. */
  includeGradingValues?: boolean;
}

/** The Dashboard Tonight VPD for a tent, with its own provenance. */
export interface CanonicalTentVpd {
  /** Null only on a rejected result whose capture Tonight withheld as invalid. */
  kpa: number | null;
  capturedAt: string | null;
  /** Canonical source of the VPD's own capture (live / manual / csv / demo / stale / invalid). */
  source: string | null;
  sourceLabel: string | null;
  ageText: string | null;
  /**
   * True when the capture behind this VPD failed the capture gate (an
   * unrealistic or quality-flagged same-instant temperature or RH, or
   * unrealistic contributors). The value is never shown as the canonical VPD;
   * at the cohort's own instant the cohort's stored VPD is withheld as Invalid
   * too (Codex P1 on #2303 at 108e3eab).
   */
  rejected?: boolean;
  /**
   * True when the raw rows behind the cohort failed to refresh. Tonight then
   * ignores them, so its rejection stands whatever the cached cohort's age
   * (Copilot P1 on #2407 at e66265eb).
   */
  rowsReadFailed?: boolean;
  /**
   * True when Tonight could not read this tent's VPD at all (raw refresh and
   * snapshot read both failed). The stored VPD is then withheld rather than
   * restored as a healthy value (Copilot on #2303 at b49c32ae).
   */
  unavailable?: boolean;
  /**
   * True when Tonight has no VPD for this tent. The rows' own stored or
   * fallback VPD is then withheld too, so a list card never shows a value the
   * Dashboard does not (Copilot on #2442 at e50d6087).
   */
  missing?: boolean;
  /**
   * The stored records behind the VPD (`sensorCaptureRefRules`); null entries
   * are unknown. Decides whether it is the cohort's own capture.
   */
  captureRefs?: readonly (string | null)[];
  /** True when Tonight calculated this VPD from temperature and RH (no stored vpd_kpa). */
  calculated?: boolean;
  /**
   * Temperature and RH of this VPD's own capture, when that capture is newer
   * than the stored sensor cohort. The list card adopts it so T/RH/VPD and
   * freshness describe one reading (#3166).
   */
  sameCaptureClimate?: SameCaptureClimate | null;
}

/**
 * Sources whose canonical VPD may read healthy. CSV is historical context and
 * never turns a badge or stage target green (`isDashboardSnapshotEligibleForHealthyCues`
 * in dashboardSensorEvidenceRules; Codex P1 on #2303 at d6ef3a20).
 */
const CANONICAL_HEALTHY_SOURCES = new Set(["live", "manual"]);

function sameInstant(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const aMs = Date.parse(a);
  return Number.isFinite(aMs) && aMs === Date.parse(b);
}

/** True when `a` is a known instant strictly before `b`; unknown is never older. */
function olderThan(a: string | null | undefined, b: string | null | undefined): boolean {
  const aMs = a ? Date.parse(a) : Number.NaN;
  const bMs = b ? Date.parse(b) : Number.NaN;
  return Number.isFinite(aMs) && Number.isFinite(bMs) && aMs < bMs;
}

function ownCaptureVpdMetric(
  canonical: CanonicalTentVpd & { kpa: number },
  stage: string | null | undefined,
  now: number,
): MetricView {
  const chipStatus = vpdMetricChipStatus(classifyVpdAgainstStage({ value: canonical.kpa, stage }));
  let status: MetricStatus = "ok";
  let word: string | null = null;
  // The shared realism range, as the Tent Detail resolver uses, so a VPD from
  // another capture cannot read as current when sensor truth rejects it
  // (Codex P1 on #2303 at 69de43db).
  if (!classifyManualMetric("vpd_kpa", canonical.kpa).valid || canonical.source === "invalid") {
    status = "invalid";
    word = "Invalid";
  } else if (
    canonical.source === "stale" ||
    canonical.capturedAt === null ||
    isStale(canonical.capturedAt, now, undefined, canonical.source ?? undefined)
  ) {
    status = "stale";
    word = "Stale";
  } else if (canonical.source === "csv" || canonical.source === "diary") {
    // CSV and generic diary snapshots are historical context, never a
    // healthy cue (Codex P1 on #2303 at d6ef3a20 and 4bd3fae7).
    status = "degraded";
    word = "Historical";
  } else if (canonical.source === null || !CANONICAL_HEALTHY_SOURCES.has(canonical.source)) {
    status = "degraded";
    word = "Needs verification";
  }
  // The status word joins the VPD's own source rather than replacing it: the
  // strip's footer badge describes the temperature/RH cohort, so a CSV, diary
  // or demo VPD must still name its source (Codex P1 on #2422 at bcdf2ea6).
  const statusLabel = [
    word,
    canonical.sourceLabel ?? (word ? null : "Unknown source"),
    canonical.ageText,
  ]
    .filter((part): part is string => !!part)
    .join(" · ");
  return {
    key: "vpd",
    label: "VPD",
    display: formatNumber(canonical.kpa, "vpd"),
    unit: " kPa",
    chipStatus:
      status === "invalid"
        ? "bad"
        : (status === "stale" || status === "degraded") && chipStatus === "ok"
          ? "warn"
          : chipStatus,
    status,
    statusLabel,
    origin: canonical.calculated === true ? "calculated" : "stored",
  };
}

function withGradingValues(
  metrics: readonly MetricView[],
  provenance: TentSnapshotProvenance,
  values: Record<MetricView["key"], number | null>,
): MetricView[] {
  return metrics.map((metric) => {
    const value = values[metric.key];
    if (metric.status !== "ok" || value === null || !Number.isFinite(value)) return metric;
    if (provenance !== "live" && provenance !== "manual") return metric;
    return { ...metric, gradingValue: value };
  });
}

export function buildTentSnapshotView(
  rows: BuildTentSnapshotInput[] | null | undefined,
  stage: string | null | undefined,
  now: number = Date.now(),
  options: BuildTentSnapshotViewOptions = {},
): TentSnapshotView {
  const adopted = CaptureFreshness.rowsForNewerClimate(
    rows ?? [],
    options.canonicalVpd?.sameCaptureClimate,
    rows?.[0]?.tent_id ?? null,
    options.canonicalVpd?.rejected,
  );
  if (adopted) {
    return buildTentSnapshotView(adopted as unknown as BuildTentSnapshotInput[], stage, now, {
      ...options,
      adoptedNewestClimate: true,
      canonicalVpd: options.canonicalVpd
        ? { ...options.canonicalVpd, sameCaptureClimate: null }
        : options.canonicalVpd,
    });
  }
  if (!rows || rows.length === 0) return EMPTY;
  const snap = snapshotFromReadings(rows);
  if (!snap) return EMPTY;
  const latestRows = rows.filter((r) => resolveSensorObservationTime(r) === snap.ts);
  const canonical =
    options.canonicalVpd != null &&
    (Number.isFinite(options.canonicalVpd.kpa) ||
      options.canonicalVpd.rejected === true ||
      options.canonicalVpd.unavailable === true ||
      options.canonicalVpd.missing === true)
      ? options.canonicalVpd
      : null;
  // Source resolution is strict across the whole latest timestamp. A mixed
  // or unknown cohort stays visible but is never promoted to healthy/live.
  // `pi_bridge` remains the one explicit legacy alias for physical live
  // readings; diagnostics carrying that label are classified as demo first.
  const provenance = classifyLatestGroupProvenance(latestRows);
  const canonicalRejected = canonical?.rejected === true;
  const latestVpdRowAt =
    rows
      .filter((r) => r.metric === "vpd_kpa" && typeof r.value === "number")
      .map((r) => resolveSensorObservationTime(r))
      .filter((at): at is string => !!at && Number.isFinite(Date.parse(at)))
      .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
  // The canonical VPD is the cohort's own capture only when it comes from one
  // of the cohort's own records (Codex P1 on #2303 at fa8edcff). With an
  // unknown identity on either side it must share both the instant and the
  // source (Codex P1 at be0fe2f5); a matching timestamp alone never makes it
  // the cohort's capture.
  const cohortRefs = latestRows.map(rowCaptureRef);
  const sameCapture =
    canonical !== null &&
    sameInstant(canonical.capturedAt, snap.ts) &&
    (options.adoptedNewestClimate === true ||
      (captureRefsKnown(canonical.captureRefs) && captureRefsKnown(cohortRefs)
        ? canonical.captureRefs.some((ref) => captureRefIn(ref, cohortRefs))
        : canonical.source !== null && canonical.source === provenance));
  // Cohort grading describes the VPD only when the cohort's provenance is the
  // VPD's own: a live VPD beside a stale-flagged manual temperature, or a CSV
  // VPD beside manual readings, keeps its own source and age instead (Codex
  // and Copilot on #2437 at 9ddaa0ae). Rejection handling still keys on
  // `sameCapture`.
  // With identities known on both sides, every cohort record must belong to the
  // VPD's capture too: a live temperature from another device flagged stale
  // must not grade this device's VPD (Copilot on #2451 at 6d0fa53c).
  const cohortIsVpdCapture =
    canonical !== null &&
    (options.adoptedNewestClimate === true ||
      !captureRefsKnown(canonical.captureRefs) ||
      !captureRefsKnown(cohortRefs) ||
      cohortRefs.every((ref) => captureRefIn(ref, canonical.captureRefs ?? [])));
  const useCanonicalVpd =
    sameCapture &&
    !canonicalRejected &&
    canonical !== null &&
    canonical.source === provenance &&
    cohortIsVpdCapture;
  // The capture gate rejected the cohort's own capture: its stored VPD is the
  // rejected reading and must not fall back to "ok" (Codex P1 at 108e3eab).
  const cohortVpdRejected = sameCapture && canonicalRejected;
  const vpdKpa =
    canonical?.unavailable === true || canonical?.missing === true
      ? null
      : useCanonicalVpd && canonical
        ? canonical.kpa
        : snap.vpd;
  // A rejected capture's VPD keeps its Invalid label but never its number,
  // matching Tonight and Tent Detail (Copilot on #2459 at de8c1b27).
  // This snapshot is one cohort, so stored VPD and the temperature/RH pair
  // share one timestamp. Cross-time replacement of an older stored VPD is
  // Tonight's canonical value, passed in by the caller. Here, a current
  // cohort that stored temperature and humidity but no VPD is calculated.
  // A stale missing VPD stays unknown.
  const cohortAtMs = snap.ts ? Date.parse(snap.ts) : Number.NaN;
  const cohortCurrent =
    Number.isFinite(cohortAtMs) &&
    !isStale(new Date(cohortAtMs).toISOString(), now, undefined, provenance);
  const cohortDerivedKpa =
    typeof snap.vpd === "number" || !cohortCurrent
      ? null
      : calculateVPD(
          typeof snap.temp === "number" ? snap.temp : null,
          typeof snap.rh === "number" ? snap.rh : null,
        );
  const vpdShownKpa = cohortVpdRejected
    ? null
    : vpdKpa !== null
      ? vpdKpa
      : canonical?.unavailable === true || canonical?.missing === true || canonicalRejected
        ? null
        : cohortDerivedKpa;
  const canonicalSource: SensorReadingSource | null =
    provenance === "live" || provenance === "manual" || provenance === "csv"
      ? provenance
      : provenance === "demo"
        ? "demo"
        : null;
  const provenanceEligible =
    provenance === "live" || provenance === "manual" || provenance === "csv";

  const vendor = pickVendor(latestRows);
  const resolved = resolveSensorSourceLabel({
    source: canonicalSource,
    vendor,
  });

  const capturedAt = resolveCapturedAt(latestRows, snap.ts);
  const quality = evaluateSensorQuality(useCanonicalVpd ? { ...snap, vpd: vpdKpa } : snap, now);
  // Explicit intake flags on the contributing rows are authoritative
  // downgrades: flagged-invalid data must never render OK/Live and
  // flagged-stale data must never render fresh, regardless of how
  // plausible the values look or how recent the timestamp is.
  const flaggedInvalid = latestRows.some((r) => explicitRowFlag(r) === "invalid");
  const flaggedStale = latestRows.some((r) => explicitRowFlag(r) === "stale");
  const flaggedDegraded = latestRows.some((r) => explicitRowFlag(r) === "degraded");
  const stale =
    flaggedStale ||
    (!!capturedAt &&
      // On the Dashboard, a capture dated beyond the shared clock-skew
      // allowance is never current, matching the plant page (#3171).
      ((options.staleBeyondFutureSkew === true && isCapturedBeyondFutureSkew(capturedAt, now)) ||
        isStale(capturedAt, now, undefined, canonicalSource ?? provenance)));
  // Beyond explicit flags, "Invalid" is reserved for present-but-implausible
  // values. evaluateSensorQuality also marks an absent VPD as suspicious
  // (review hint for the quality card), but a missing metric is
  // unknown/no-data — it must not relabel an otherwise-honest
  // Stale/Manual/CSV snapshot as Invalid.
  // A canonical VPD from the cohort's own capture is graded here, not in
  // ownCaptureVpdMetric, so it needs the same shared realism range: 3–5 kPa
  // passes evaluateSensorQuality's 0..5 but sensor truth rejects it
  // (Codex P1 on #2303 at 85ec1e78).
  const canonicalVpdInvalid =
    useCanonicalVpd && typeof vpdKpa === "number" && !classifyManualMetric("vpd_kpa", vpdKpa).valid;
  // A VPD Tonight derived from a CSV capture is historical context on this
  // path too, never a healthy cue (Codex P1 on #2303 at 3d1e5800).
  const canonicalVpdHistorical =
    useCanonicalVpd && (canonical?.source === "csv" || canonical?.source === "diary");
  const invalid =
    flaggedInvalid ||
    canonicalVpdInvalid ||
    (cohortVpdRejected && typeof vpdKpa === "number") ||
    quality.suspiciousFields.some((f) => typeof snap[f as keyof typeof snap] === "number");
  const canAssessStage =
    provenanceEligible && capturedAt !== null && !stale && !invalid && !flaggedDegraded;

  // Stale/invalid override the source label per requirement #2/#6.
  let sourceLabel = resolved.label;
  if (invalid) sourceLabel = "Invalid";
  else if (stale) sourceLabel = "Stale";

  const lastUpdatedDisplay = capturedAt
    ? format(new Date(capturedAt), "MMM d, yyyy, h:mm a")
    : "Unknown";

  const temperatureUnit = options.temperatureUnit ?? "fahrenheit";
  const tempDisplayValue =
    temperatureUnit === "celsius" ? (snap.temp ?? null) : tempFFromC(snap.temp);
  const tempUnitSymbol = temperatureUnit === "celsius" ? "°C" : "°F";

  const mkMetric = (
    key: "temp" | "rh" | "vpd",
    label: string,
    value: number | null,
    unit: string,
    chipStatus: "ok" | "warn" | "bad",
    suspiciousKey: string,
  ): MetricView => {
    // Explicit intake flag on the row that contributed this metric (same
    // first-match-at-latest-ts selection as snapshotFromReadings).
    const contributingRow = latestRows.find((r) => r.metric === METRIC_READING_KEY[key]);
    const rowFlag = contributingRow ? explicitRowFlag(contributingRow) : null;
    let status: MetricStatus = "ok";
    let statusLabel: string | null = null;
    // A VPD the canonical selector rejected stays Invalid even with no value:
    // a rejected calculated VPD carries `kpa: null` (Codex P2 on #2422 at
    // bcdf2ea6).
    if (key === "vpd" && (canonicalVpdInvalid || cohortVpdRejected)) {
      status = "invalid";
      statusLabel = "Invalid";
    } else if (value === null) {
      status = "unknown";
      statusLabel = "Unknown";
    } else if (rowFlag === "invalid" || quality.suspiciousFields.includes(suspiciousKey)) {
      status = "invalid";
      statusLabel = "Invalid";
    } else if (stale || rowFlag === "stale") {
      status = "stale";
      statusLabel = "Stale";
    } else if (key === "vpd" && canonicalVpdHistorical) {
      status = "degraded";
      statusLabel = "Historical";
    } else if (rowFlag === "degraded") {
      status = "degraded";
      statusLabel = "Degraded";
    } else if (!provenanceEligible || capturedAt === null) {
      status = "degraded";
      statusLabel = "Needs verification";
    }
    // Cap the chip color by status so a flagged metric can never render
    // as a healthy green chip beside an Invalid/Stale/Degraded label.
    const cappedChipStatus: "ok" | "warn" | "bad" =
      status === "invalid"
        ? "bad"
        : (status === "stale" || status === "degraded") && chipStatus === "ok"
          ? "warn"
          : chipStatus;
    return {
      key,
      label,
      display: formatNumber(value, key),
      unit,
      chipStatus: cappedChipStatus,
      status,
      statusLabel,
    };
  };

  const metrics: MetricView[] = [
    mkMetric(
      "temp",
      "Temperature",
      tempDisplayValue,
      tempUnitSymbol,
      environmentMetricChipStatus(classifyTempAgainstStage(snap.temp ?? null, { stage })),
      "temp",
    ),
    mkMetric(
      "rh",
      "Humidity",
      snap.rh,
      "%",
      environmentMetricChipStatus(classifyRhAgainstStage(snap.rh ?? null, { stage })),
      "rh",
    ),
    mkMetric(
      "vpd",
      "VPD",
      vpdShownKpa,
      " kPa",
      vpdMetricChipStatus(classifyVpdAgainstStage({ value: vpdShownKpa ?? null, stage })),
      "vpd",
    ),
  ];

  // Where the shown VPD number came from: Tonight's own canonical value keeps
  // its own origin, the cohort's stored vpd_kpa is a stored reading, and the
  // cohort's temperature/RH fallback is calculated.
  if (vpdShownKpa !== null) {
    metrics[2] = {
      ...metrics[2],
      origin:
        useCanonicalVpd && canonical?.calculated === true
          ? "calculated"
          : vpdKpa !== null
            ? "stored"
            : "calculated",
    };
  }

  // A canonical VPD from another capture, or from a mixed-source one, keeps
  // its own source and age.
  let vpdReplaced = false;
  let vpdGradingKpa = vpdShownKpa;
  // Replaced only for its label: Tonight's value is the cohort's own capture
  // (for example a live capture now read as stale), not another capture.
  let replacedBySameCapture = false;
  if (canonical !== null && !canonicalRejected && !useCanonicalVpd && canonical.kpa !== null) {
    // Companion identity reads only the displayed climate rows: a CO2 or soil
    // row from another device at the same instant does not make the stored
    // VPD another capture (Seat C on #3135 at 7d2acec1, P2-2).
    const climateRefs = ["temperature_c", "humidity_pct", "vpd_kpa"]
      .map((metric) => latestRows.find((row) => row.metric === metric))
      .filter(
        (row): row is BuildTentSnapshotInput => row !== undefined && isClimateMetric(row.metric),
      )
      .map(rowCaptureRef);
    replacedBySameCapture =
      sameCapture &&
      (!captureRefsKnown(canonical.captureRefs) ||
        !captureRefsKnown(climateRefs) ||
        climateRefs.every((ref) => captureRefIn(ref, canonical.captureRefs ?? [])));
    const cohortInstant =
      sameInstant(canonical.capturedAt, snap.ts) &&
      canonical.source === provenance &&
      isQuickLogDiaryCapture(canonical.captureRefs, cohortRefs);
    metrics[2] = {
      ...ownCaptureVpdMetric({ ...canonical, kpa: canonical.kpa }, stage, now),
      ...(cohortInstant ? { cohortInstant: true as const } : {}),
    };
    vpdReplaced = true;
    vpdGradingKpa = canonical.kpa;
  }
  // A rejected canonical VPD from a capture no older than the cohort is the
  // tent's latest VPD evidence: the cohort's older stored VPD must not stand
  // in for it as a healthy value (Codex P1 on #2303 at 3e689090).
  if (
    canonical !== null &&
    canonicalRejected &&
    !sameCapture &&
    // Only a newer VPD supersedes the rejection; a newer CO2-only row is not VPD
    // evidence (Copilot on #2451 at 6d0fa53c).
    (canonical.rowsReadFailed === true ||
      latestVpdRowAt === null ||
      !olderThan(canonical.capturedAt, latestVpdRowAt))
  ) {
    metrics[2] = {
      key: "vpd",
      label: "VPD",
      display: formatNumber(null, "vpd"),
      unit: " kPa",
      chipStatus: "bad",
      status: "invalid",
      statusLabel: ["Invalid", canonical.ageText]
        .filter((part): part is string => !!part)
        .join(" · "),
    };
    vpdReplaced = true;
  }

  return {
    hasReading: true,
    sourceLabel,
    lastUpdatedIso: capturedAt,
    lastUpdatedDisplay,
    stale,
    invalid,
    provenanceEligible,
    // A VPD from another capture decides the stage prompt by its own grade:
    // the cohort's health says nothing about it (Codex P2 on #2437 at 9ddaa0ae).
    // A rejected cohort VPD never sits beside a stage prompt, even when the
    // snapshot held no VPD number (Copilot on #2459 at de8c1b27).
    canAssessStage:
      canAssessStage && !cohortVpdRejected && (!vpdReplaced || metrics[2].status === "ok"),
    metrics: options.includeGradingValues
      ? withGradingValues(metrics, provenance, {
          temp: snap.temp,
          rh: snap.rh,
          vpd: vpdGradingKpa,
        })
      : metrics,
    ...(!vpdReplaced &&
    (metrics[2].origin === "stored" || options.adoptedNewestClimate === true)
      ? { cohortVpdProvenance: provenance }
      : {}),
    ...(metrics[2].origin === "stored" && (!vpdReplaced || replacedBySameCapture)
      ? { cohortVpdCapture: true as const }
      : {}),
  };
}
