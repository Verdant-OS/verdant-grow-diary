/**
 * Durable reconciliation for a Quick Log reading whose reply was lost.
 * Reload plus a matching manual resubmit reuses the original idempotency
 * key so the server returns the first save instead of writing a duplicate.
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

function readStore(ownerId: string): PendingQuickLogReading | null {
  if (typeof window === "undefined" || !ownerId) return null;
  try {
    const raw = window.sessionStorage.getItem(storageKey(ownerId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (
      record.ownerId !== ownerId ||
      typeof record.plantId !== "string" ||
      typeof record.signature !== "string" ||
      typeof record.key !== "string" ||
      typeof record.savedAt !== "number"
    ) {
      return null;
    }
    return {
      ownerId,
      plantId: record.plantId,
      signature: record.signature,
      key: record.key,
      savedAt: record.savedAt,
    };
  } catch {
    return null;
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
    if (typeof window === "undefined") return;
    if (!record.ownerId || !record.plantId || !record.signature || !record.key) return;
    try {
      window.sessionStorage.setItem(storageKey(record.ownerId), JSON.stringify(record));
    } catch {
      // Recovery is best-effort; the in-memory key still covers this mount.
    }
  }

  static read(ownerId: string): PendingQuickLogReading | null {
    return readStore(ownerId);
  }

  static clear(ownerId: string): void {
    if (typeof window === "undefined" || !ownerId) return;
    try {
      window.sessionStorage.removeItem(storageKey(ownerId));
    } catch {
      // Ignore storage failures after a confirmed save.
    }
  }

  static matchingKey(input: {
    ownerId: string;
    plantId: string;
    signature: string;
    nowMs: number;
  }): string | null {
    const pending = readStore(input.ownerId);
    if (!pending) return null;
    if (pending.plantId !== input.plantId) return null;
    if (pending.signature !== input.signature) return null;
    if (!Number.isFinite(input.nowMs) || !Number.isFinite(pending.savedAt)) return null;
    if (Math.abs(input.nowMs - pending.savedAt) > QUICK_LOG_READING_RECOVERY_WINDOW_MS) {
      return null;
    }
    return pending.key;
  }
}
