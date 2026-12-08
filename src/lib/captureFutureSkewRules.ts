/**
 * One clock-skew allowance for a capture stamped in the future.
 *
 * Matthew's call on #3171: a capture dated more than this allowance after now
 * is never current, so the plant page's Current Environment and the Dashboard
 * tent card both render it Stale. The value is the existing 5-minute
 * `MANUAL_SNAPSHOT_FUTURE_SKEW_MS`, the same allowance the ingest gates
 * (EcoWitt custom upload, Pi bridge, live-source gate) and the sensor-truth
 * contract use, so a row ingest accepts as on time is never shown Stale for
 * being early. Pure: no clock, no I/O.
 */
import { MANUAL_SNAPSHOT_FUTURE_SKEW_MS } from "@/constants/sensorTiming";

export const CAPTURE_FUTURE_SKEW_MS = MANUAL_SNAPSHOT_FUTURE_SKEW_MS;

/**
 * True when `capturedAt` is more than {@link CAPTURE_FUTURE_SKEW_MS} after
 * `nowMs`. Missing or unparseable times return false; callers already treat
 * those as no reading.
 */
export function isCapturedBeyondFutureSkew(
  capturedAt: string | null | undefined,
  nowMs: number,
): boolean {
  if (capturedAt == null || capturedAt === "") return false;
  const t = Date.parse(capturedAt);
  if (!Number.isFinite(t) || !Number.isFinite(nowMs)) return false;
  return t - nowMs > CAPTURE_FUTURE_SKEW_MS;
}
