/**
 * Which grow the Timeline opens on when the route does not name one.
 *
 * Order: the URL grow, then the newest session mark (a viewed grow, a
 * confirmed log, or an explicit active-grow choice), then the stored
 * active grow,
 * then the newest created grow (id ascending breaks a timestamp tie).
 * An explicit URL id that is not in the settled grow list does not fall
 * through to another grow.
 */

export type TimelineOpenedGrowReason = "route" | "log" | "choice";

export interface TimelineOpenedGrowVisit {
  growId: string;
  atMs: number;
  reason: TimelineOpenedGrowReason;
}

export interface TimelineOpenedGrowCandidate {
  id: string;
  createdAt: string | null;
}

export interface TimelineVisitStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface TimelineOpenedGrowResolveInput {
  urlGrowId: string | null;
  visits: readonly TimelineOpenedGrowVisit[];
  storeGrowId: string | null;
  grows: readonly TimelineOpenedGrowCandidate[];
  growsSettled: boolean;
}

export interface TimelineOpenedGrowChoice {
  growId: string | null;
  source: "url" | "visit" | "store" | "fallback" | "none";
}

const STORAGE_PREFIX = "verdant.timelineOpenedGrow.";

export class TimelineOpenedGrow {
  static browserSessionStorage(): TimelineVisitStorage | null {
    try {
      if (typeof window === "undefined") return null;
      return window.sessionStorage;
    } catch {
      return null;
    }
  }

  static isReason(value: unknown): value is TimelineOpenedGrowReason {
    return value === "route" || value === "log" || value === "choice";
  }

  static forgetReason(input: {
    storage: TimelineVisitStorage | null;
    ownerId: string | null | undefined;
    reason: TimelineOpenedGrowReason;
  }): void {
    if (!input.storage || !TimelineOpenedGrow.isReason(input.reason)) return;
    const key = TimelineOpenedGrow.storageKey(input.ownerId);
    if (!key) return;
    const current = TimelineOpenedGrow.read(input.storage, input.ownerId).filter(
      (visit) => visit.reason !== input.reason,
    );
    try {
      input.storage.setItem(key, JSON.stringify(current));
    } catch {
      // A blocked session store leaves the previous marks in place.
    }
  }

  static storageKey(ownerId: string | null | undefined): string | null {
    const owner = typeof ownerId === "string" ? ownerId.trim() : "";
    return owner.length > 0 ? `${STORAGE_PREFIX}${owner}` : null;
  }

  static record(input: {
    storage: TimelineVisitStorage | null;
    ownerId: string | null | undefined;
    growId: string | null | undefined;
    reason: TimelineOpenedGrowReason;
    atMs: number;
  }): void {
    if (!input.storage) return;
    const key = TimelineOpenedGrow.storageKey(input.ownerId);
    const growId = typeof input.growId === "string" ? input.growId.trim() : "";
    if (!key || growId.length === 0) return;
    if (!TimelineOpenedGrow.isReason(input.reason)) return;
    if (!Number.isFinite(input.atMs)) return;
    const current = TimelineOpenedGrow.read(input.storage, input.ownerId).filter(
      (visit) => visit.reason !== input.reason,
    );
    current.push({ growId, atMs: input.atMs, reason: input.reason });
    try {
      input.storage.setItem(key, JSON.stringify(current));
    } catch {
      // Session storage can be full or blocked. The Timeline still has the
      // URL and the stored active grow.
    }
  }

  static read(
    storage: TimelineVisitStorage | null,
    ownerId: string | null | undefined,
  ): TimelineOpenedGrowVisit[] {
    if (!storage) return [];
    const key = TimelineOpenedGrow.storageKey(ownerId);
    if (!key) return [];
    let raw: string | null = null;
    try {
      raw = storage.getItem(key);
    } catch {
      return [];
    }
    if (!raw) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    const visits: TimelineOpenedGrowVisit[] = [];
    for (const row of parsed) {
      if (!row || typeof row !== "object") continue;
      const record = row as Record<string, unknown>;
      const growId = typeof record.growId === "string" ? record.growId.trim() : "";
      const atMs = typeof record.atMs === "number" ? record.atMs : Number.NaN;
      const reason = record.reason;
      if (growId.length === 0 || !Number.isFinite(atMs)) continue;
      if (!TimelineOpenedGrow.isReason(reason)) continue;
      visits.push({ growId, atMs, reason });
    }
    return visits;
  }

  static resolve(input: TimelineOpenedGrowResolveInput): TimelineOpenedGrowChoice {
    const urlGrowId = trimId(input.urlGrowId);
    const storeGrowId = trimId(input.storeGrowId);
    const grows = Array.isArray(input.grows) ? input.grows : [];
    const known = new Set(
      grows
        .map((grow) => (typeof grow?.id === "string" ? grow.id.trim() : ""))
        .filter((id) => id.length > 0),
    );
    const usable = (id: string | null): id is string => {
      if (!id) return false;
      if (!input.growsSettled) return true;
      return known.has(id);
    };

    if (urlGrowId) {
      return usable(urlGrowId)
        ? { growId: urlGrowId, source: "url" }
        : { growId: null, source: "none" };
    }

    const visit = newestUsableVisit(input.visits, usable);
    if (visit) return { growId: visit, source: "visit" };
    if (usable(storeGrowId)) return { growId: storeGrowId, source: "store" };
    if (!input.growsSettled || known.size === 0) return { growId: null, source: "none" };

    const fallback = [...grows]
      .filter((grow) => typeof grow?.id === "string" && grow.id.trim().length > 0)
      .sort((left, right) => compareCreatedThenId(left, right))[0];
    return fallback
      ? { growId: fallback.id.trim(), source: "fallback" }
      : { growId: null, source: "none" };
  }
}

function trimId(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function newestUsableVisit(
  visits: readonly TimelineOpenedGrowVisit[] | null | undefined,
  usable: (id: string | null) => id is string,
): string | null {
  if (!Array.isArray(visits)) return null;
  let best: TimelineOpenedGrowVisit | null = null;
  for (const visit of visits) {
    const growId = trimId(visit?.growId);
    if (!usable(growId)) continue;
    if (!best || visit.atMs > best.atMs) best = { ...visit, growId };
  }
  return best?.growId ?? null;
}

function compareCreatedThenId(
  left: TimelineOpenedGrowCandidate,
  right: TimelineOpenedGrowCandidate,
): number {
  const leftAt = typeof left.createdAt === "string" ? left.createdAt : "";
  const rightAt = typeof right.createdAt === "string" ? right.createdAt : "";
  if (leftAt !== rightAt) return leftAt < rightAt ? 1 : -1;
  const leftId = left.id.trim();
  const rightId = right.id.trim();
  if (leftId === rightId) return 0;
  return leftId < rightId ? -1 : 1;
}
