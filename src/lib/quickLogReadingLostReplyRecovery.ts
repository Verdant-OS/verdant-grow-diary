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
  photoPath?: string;
  note?: string;
  confirmed?: boolean;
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
    typeof record.savedAt === "number" &&
    (record.photoPath === undefined || typeof record.photoPath === "string") &&
    (record.note === undefined || typeof record.note === "string") &&
    (record.confirmed === undefined || typeof record.confirmed === "boolean")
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

function writeAll(ownerId: string, records: PendingQuickLogReading[]): boolean {
  if (typeof window === "undefined" || !ownerId) return false;
  try {
    if (records.length === 0) {
      window.sessionStorage.removeItem(storageKey(ownerId));
      return true;
    }
    window.sessionStorage.setItem(storageKey(ownerId), JSON.stringify(records));
    return true;
  } catch {
    // Callers decide whether a failed cleanup must fence the next save.
    return false;
  }
}

export class QuickLogReadingLostReplyRecovery {
  static signature(input: { plantId: string; readings: Record<string, unknown> }): string {
    return JSON.stringify({
      plantId: input.plantId,
      readings: input.readings,
    });
  }

  static remember(record: PendingQuickLogReading): boolean {
    if (!record.ownerId || !record.plantId || !record.signature || !record.key) return false;
    const nowMs = record.savedAt;
    const preserved = readAll(record.ownerId).filter((row) => {
      if (row.signature === record.signature) return false;
      if (row.confirmed === true) return false;
      if (!Number.isFinite(row.savedAt)) return false;
      return Math.abs(nowMs - row.savedAt) <= QUICK_LOG_READING_RECOVERY_WINDOW_MS;
    });
    return writeAll(record.ownerId, [record, ...preserved]);
  }

  static forgetPhotoPath(ownerId: string, signature: string): boolean {
    if (!ownerId || !signature) return false;
    const records = readAll(ownerId);
    const index = records.findIndex((row) => row.signature === signature);
    if (index < 0) return true;
    const current = records[index];
    if (!current) return true;
    const next = { ...current };
    delete next.photoPath;
    records[index] = next;
    return writeAll(ownerId, records);
  }

  static read(ownerId: string): PendingQuickLogReading | null {
    return readAll(ownerId)[0] ?? null;
  }

  static clear(ownerId: string, signature?: string): boolean {
    if (!ownerId) return false;
    if (typeof signature !== "string" || signature.length === 0) {
      return writeAll(ownerId, []);
    }
    return writeAll(
      ownerId,
      readAll(ownerId).filter((row) => row.signature !== signature),
    );
  }

  static markConfirmed(ownerId: string, signature: string): boolean {
    if (!ownerId || !signature) return false;
    const records = readAll(ownerId);
    const index = records.findIndex((row) => row.signature === signature);
    if (index < 0) return true;
    const current = records[index];
    if (!current) return true;
    records[index] = { ...current, confirmed: true };
    return writeAll(ownerId, records);
  }

  static matchingRecord(input: {
    ownerId: string;
    plantId: string;
    signature: string;
    nowMs: number;
  }): PendingQuickLogReading | null {
    const pending = readAll(input.ownerId).find(
      (row) =>
        row.plantId === input.plantId &&
        row.signature === input.signature &&
        row.confirmed !== true,
    );
    if (!pending) return null;
    if (!Number.isFinite(input.nowMs) || !Number.isFinite(pending.savedAt)) return null;
    if (Math.abs(input.nowMs - pending.savedAt) > QUICK_LOG_READING_RECOVERY_WINDOW_MS) {
      return null;
    }
    return pending;
  }

  static matchingKey(input: {
    ownerId: string;
    plantId: string;
    signature: string;
    nowMs: number;
  }): string | null {
    return QuickLogReadingLostReplyRecovery.matchingRecord(input)?.key ?? null;
  }

  static settleConfirmed(ownerId: string, signature: string): boolean {
    const marked = QuickLogReadingLostReplyRecovery.markConfirmed(ownerId, signature);
    const cleared = QuickLogReadingLostReplyRecovery.clear(ownerId, signature);
    return marked || cleared;
  }
}
