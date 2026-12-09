/**
 * Timeline card: say plainly when a log was saved without a sensor reading.
 *
 * Quick Log V2 records `details.sensor_context` on every new Note (see
 * quickLogV2SensorContextRules). When that marker says `none`, the card shows
 * a calm gray "No recent sensor data" badge with the recorded reason, instead
 * of a blank space a grower could read as "conditions were fine".
 *
 * Older entries have no marker. For them nothing is shown, because the app
 * cannot tell whether a reading existed when they were saved.
 *
 * Pure: no React, no Supabase, no clock.
 */

export const TIMELINE_NO_SENSOR_DATA_LABEL = "No recent sensor data" as const;

const REASON_DETAIL: Readonly<Record<string, string>> = Object.freeze({
  no_tent: "This log is not linked to a tent.",
  not_loaded: "The tent reading had not loaded when this was saved.",
  no_data: "The tent had no sensor readings when this was saved.",
  stale: "The tent's latest reading was too old to count as current.",
  invalid: "The tent's latest reading failed its checks.",
  not_attachable: "The tent's latest reading could not be trusted as current.",
});

const UNKNOWN_REASON_DETAIL = "No sensor reading was attached when this was saved.";

export interface TimelineNoSensorBadge {
  label: typeof TIMELINE_NO_SENSOR_DATA_LABEL;
  /** Plain-language reason, from the marker recorded at save time. */
  detail: string;
}

/**
 * Returns the badge when the entry has no resolved reading and its saved
 * marker explicitly says none was attached; otherwise null.
 */
export function resolveTimelineNoSensorBadge(input: {
  details: Record<string, unknown> | null | undefined;
  hasResolvedSensor: boolean;
}): TimelineNoSensorBadge | null {
  if (input.hasResolvedSensor) return null;
  const context = input.details?.sensor_context;
  if (!context || typeof context !== "object" || Array.isArray(context)) return null;
  const { status, reason } = context as { status?: unknown; reason?: unknown };
  if (status !== "none") return null;
  const detail =
    typeof reason === "string" && Object.prototype.hasOwnProperty.call(REASON_DETAIL, reason)
      ? REASON_DETAIL[reason]
      : UNKNOWN_REASON_DETAIL;
  return { label: TIMELINE_NO_SENSOR_DATA_LABEL, detail };
}
