/**
 * Timeline card readback for diary `details`.
 *
 * `diary_entries.details` is jsonb and usually arrives as an object. The
 * no-recent-sensor badge and the card's sensor resolution both read keys off
 * that object. When details, or the nested `sensor_context` marker, arrive as
 * a JSON object string, those readers see no marker and the gray
 * "No recent sensor data" badge stays hidden even though the save recorded it.
 *
 * This class parses a JSON object string back to a record. Timeline applies
 * it when diary rows load, before page projection, photo display rows,
 * linked-id collection, and snapshot attach.
 * It does not invent a marker, does not treat a status string as a marker,
 * and leaves a real object unchanged. Pure: no React, no I/O, no clock.
 */

export class TimelineDiaryDetailsReadback {
  /** Parse a details blob or a nested JSON object string into a record. */
  static record(value: unknown): Record<string, unknown> | null {
    if (value == null) return null;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed.length === 0) return null;
      try {
        return TimelineDiaryDetailsReadback.record(JSON.parse(trimmed) as unknown);
      } catch {
        return null;
      }
    }
    if (typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return null;
  }

  /**
   * Details the Timeline card can read. A JSON-string `sensor_context` that
   * parses to an object is replaced with that object. A status string stays
   * a string, so a malformed marker still shows nothing.
   */
  static forCard(details: unknown): Record<string, unknown> | null {
    const record = TimelineDiaryDetailsReadback.record(details);
    if (!record) return null;
    const context = record.sensor_context;
    if (typeof context !== "string") return record;
    const parsed = TimelineDiaryDetailsReadback.record(context);
    if (!parsed) return record;
    return { ...record, sensor_context: parsed };
  }

  /**
   * The diary row the card renders. Unreadable details stay on the original
   * row so a malformed blob still surfaces instead of vanishing.
   */
  static withCardDetails<T extends { details?: unknown }>(row: T): T {
    const details = TimelineDiaryDetailsReadback.forCard(row.details);
    if (!details || details === row.details) return row;
    return { ...row, details };
  }
}
