/**
 * Timeline card: say plainly when a log was saved without a sensor reading.
 *
 * The Quick Log save step (#3233, the owner of attaching a reading) records
 * `details.sensor_context = { status: "no_recent_sensor_data", window_minutes }`
 * when a snapshot was in hand but none fell inside the attach window. The card
 * then shows a calm gray "No recent sensor data" badge, instead of a blank
 * space a grower could read as "conditions were fine".
 *
 * Older entries have no marker. For them nothing is shown, because the app
 * cannot tell whether a reading existed when they were saved.
 *
 * Any reading the card resolved suppresses the badge, including a reading the
 * grower typed (manual or structured soil readings): a saved reading of any
 * kind means the note was not saved "without a reading".
 *
 * Pure: no React, no Supabase, no clock.
 */

export const TIMELINE_NO_SENSOR_DATA_LABEL = "No recent sensor data" as const;

/** Marker status written by the Quick Log save step when nothing attached. */
export const NO_RECENT_SENSOR_DATA_STATUS = "no_recent_sensor_data" as const;

/** Longest window the detail line will quote; anything else reads generically. */
const MAX_QUOTED_WINDOW_MINUTES = 24 * 60;

const GENERIC_DETAIL = "No sensor reading was attached when this was saved.";

export interface TimelineNoSensorBadge {
  label: typeof TIMELINE_NO_SENSOR_DATA_LABEL;
  /** Plain-language detail, from the marker recorded at save time. */
  detail: string;
}

function windowDetail(windowMinutes: unknown): string {
  if (
    typeof windowMinutes !== "number" ||
    !Number.isInteger(windowMinutes) ||
    windowMinutes <= 0 ||
    windowMinutes > MAX_QUOTED_WINDOW_MINUTES
  ) {
    return GENERIC_DETAIL;
  }
  const span = windowMinutes === 1 ? "1 minute" : `${windowMinutes} minutes`;
  return `No sensor reading from within ${span} of this log's time was saved with it.`;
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
  const { status, window_minutes } = context as { status?: unknown; window_minutes?: unknown };
  if (status !== NO_RECENT_SENSOR_DATA_STATUS) return null;
  return { label: TIMELINE_NO_SENSOR_DATA_LABEL, detail: windowDetail(window_minutes) };
}
