/**
 * One freshness decision for an environment capture.
 *
 * The tents list, the tent Environment block, and the Dashboard header and
 * strip all ask this class which capture is newest and whether that capture
 * is still current. Surfaces do not keep a second window or a second "latest".
 */
import { snapshotFromReadings } from "@/lib/sensorSnapshot";
import { resolveSensorObservationTime } from "@/lib/sensorObservationTimeRules";
import { isCurrentStateStale } from "@/lib/sensorTruthCanon";

export interface SameCaptureClimate {
  tempC: number;
  rh: number;
  capturedAt: string;
  source: string;
}

export interface CaptureFreshnessReading {
  ts?: string | null;
  capturedAt?: string | null;
  captured_at?: string | null;
  source?: string | null;
}

export interface EnvironmentHeaderFreshness {
  capturedAt: string | null;
  stale: boolean;
  sourceLabel: string | null;
}

export class CaptureFreshness {
  /** Source-aware current-state window. Manual and diary stay current for 24 hours. */
  static stale(
    capturedAt: string | null | undefined,
    nowMs: number,
    source?: string | null,
  ): boolean {
    return isCurrentStateStale(capturedAt, { now: nowMs, source });
  }

  /**
   * Newest observation in `primary` when it has any row, otherwise in
   * `fallback`. Equal timestamps keep the later row, matching an
   * ascending series' last point.
   */
  static newestReading<T extends CaptureFreshnessReading>(
    primary: readonly T[] | null | undefined,
    fallback?: readonly T[] | null,
  ): T | null {
    const pool = primary && primary.length > 0 ? primary : (fallback ?? []);
    let best: T | null = null;
    let bestMs = Number.NEGATIVE_INFINITY;
    for (const row of pool) {
      const iso = resolveSensorObservationTime(row);
      const ms = iso ? Date.parse(iso) : Number.NaN;
      if (!Number.isFinite(ms) || ms < bestMs) continue;
      best = row;
      bestMs = ms;
    }
    return best;
  }

  /**
   * The tent Environment header. Both climate metrics from the displayed
   * capture use that capture's time and source window. Otherwise the header
   * keeps the sensor header's own captured time and stale flag.
   */
  static environmentHeaderForDisplayedClimate(input: {
    sensorCapturedAt: string | null;
    sensorStale: boolean;
    sensorSourceLabel: string | null;
    manualTemp: boolean;
    manualRh: boolean;
    displayedCapturedAt: string | null;
    displayedSource: string | null;
    nowMs: number;
  }): EnvironmentHeaderFreshness {
    const bothClimateFromDisplayedCapture = input.manualTemp && input.manualRh;
    return CaptureFreshness.environmentHeader({
      sensorCapturedAt: input.sensorCapturedAt,
      sensorStale: input.sensorStale,
      sensorSourceLabel: input.sensorSourceLabel,
      displayedCapturedAt: bothClimateFromDisplayedCapture ? input.displayedCapturedAt : null,
      displayedSource: bothClimateFromDisplayedCapture ? (input.displayedSource ?? "manual") : null,
      bothClimateFromDisplayedCapture,
      nowMs: input.nowMs,
    });
  }

  static environmentHeader(input: {
    sensorCapturedAt: string | null;
    sensorStale: boolean;
    sensorSourceLabel: string | null;
    displayedCapturedAt: string | null;
    displayedSource: string | null;
    bothClimateFromDisplayedCapture: boolean;
    nowMs: number;
  }): EnvironmentHeaderFreshness {
    if (input.bothClimateFromDisplayedCapture && input.displayedCapturedAt) {
      const source = input.displayedSource ?? "manual";
      return {
        capturedAt: input.displayedCapturedAt,
        stale: CaptureFreshness.stale(input.displayedCapturedAt, input.nowMs, source),
        sourceLabel: source === "manual" ? "Manual reading" : input.sensorSourceLabel,
      };
    }
    return {
      capturedAt: input.sensorCapturedAt,
      stale: input.sensorStale,
      sourceLabel: input.sensorSourceLabel,
    };
  }

  /**
   * Rows for a canonical climate capture that is strictly newer than the
   * stored cohort. Null leaves the caller on its existing rows.
   */
  static rowsForNewerClimate(
    rows: readonly {
      ts?: string | null;
      captured_at?: string | null;
      capturedAt?: string | null;
    }[],
    climate: SameCaptureClimate | null | undefined,
    tentId: string | null,
    rejected?: boolean,
  ): Array<Record<string, unknown>> | null {
    if (!climate || rejected) return null;
    const cohort = snapshotFromReadings(rows as never);
    const cohortMs = cohort?.ts ? Date.parse(cohort.ts) : Number.NaN;
    const nextMs = Date.parse(climate.capturedAt);
    if (!Number.isFinite(nextMs)) return null;
    if (Number.isFinite(cohortMs) && nextMs <= cohortMs) return null;
    const at = climate.capturedAt;
    const source = climate.source;
    const base = {
      tent_id: tentId,
      ts: at,
      captured_at: at,
      source,
      quality: "ok",
    };
    return [
      { ...base, id: `fresh-temp-${at}`, metric: "temperature_c", value: climate.tempC },
      { ...base, id: `fresh-rh-${at}`, metric: "humidity_pct", value: climate.rh },
    ];
  }
}
