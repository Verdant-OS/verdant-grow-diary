/**
 * Durable reconciliation for a Quick Log reading whose reply was lost.
 * Reload plus a matching manual resubmit reuses the original idempotency
 * key so the server returns the first save instead of writing a duplicate.
 * Pending records are keyed by full submission identity so one confirmed
 * reading cannot clear another still-unconfirmed reading.
 */

export const QUICK_LOG_READING_RECOVERY_WINDOW_MS = 10 * 60_000;

export interface PendingQuickLogReading {
  ownerId: string;
  plantId: string;
  signature: string;
  key: string;
  savedAt: number;
}

function storageKey(ownerId: string): string {
  return `verdant:quick-log:pending-reading:v1:${ownerId}`;
}

function isPendingRecord(value: unknown, ownerId: string): value is PendingQuickLogReading {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    record.ownerId === ownerId &&
    typeof record.plantId === "string" &&
    typeof record.signature === "string" &&
    typeof record.key === "string" &&
    typeof record.savedAt === "number"
  );
}

function readAll(ownerId: string): PendingQuickLogReading[] {
  if (typeof window === "undefined" || !ownerId) return [];
  try {
    const raw = window.sessionStorage.getItem(storageKey(ownerId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) return parsed.filter((row) => isPendingRecord(row, ownerId));
    if (isPendingRecord(parsed, ownerId)) return [parsed];
    return [];
  } catch {
    return [];
  }
}

function writeAll(ownerId: string, records: PendingQuickLogReading[]): void {
  if (typeof window === "undefined" || !ownerId) return;
  try {
    if (records.length === 0) {
      window.sessionStorage.removeItem(storageKey(ownerId));
      return;
    }
    window.sessionStorage.setItem(storageKey(ownerId), JSON.stringify(records));
  } catch {
    // Recovery is best-effort; the in-memory key still covers this mount.
  }
}

export class QuickLogReadingLostReplyRecovery {
  static signature(input: { plantId: string; readings: Record<string, unknown> }): string {
    return JSON.stringify({
      plantId: input.plantId,
      readings: input.readings,
    });
  }

  static remember(record: PendingQuickLogReading): void {
    if (!record.ownerId || !record.plantId || !record.signature || !record.key) return;
    const next = [
      record,
      ...readAll(record.ownerId).filter((row) => row.signature !== record.signature),
    ].slice(0, 20);
    writeAll(record.ownerId, next);
  }

  static read(ownerId: string): PendingQuickLogReading | null {
    return readAll(ownerId)[0] ?? null;
  }

  static clear(ownerId: string, signature?: string): void {
    if (!ownerId) return;
    if (typeof signature !== "string" || signature.length === 0) {
      writeAll(ownerId, []);
      return;
    }
    writeAll(
      ownerId,
      readAll(ownerId).filter((row) => row.signature !== signature),
    );
  }

  static matchingKey(input: {
    ownerId: string;
    plantId: string;
    signature: string;
    nowMs: number;
  }): string | null {
    const pending = readAll(input.ownerId).find(
      (row) => row.plantId === input.plantId && row.signature === input.signature,
    );
    if (!pending) return null;
    if (!Number.isFinite(input.nowMs) || !Number.isFinite(pending.savedAt)) return null;
    if (Math.abs(input.nowMs - pending.savedAt) > QUICK_LOG_READING_RECOVERY_WINDOW_MS) {
      return null;
    }
    return pending.key;
  }
}
