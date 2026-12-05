/**
 * Session copy of the missing `soil_moisture_calibrations` marker (#2009).
 *
 * The QueryClient copy dies on a hard load, a new tab, or sign-in. This one
 * lives in sessionStorage so those loads skip the PGRST205 request.
 *
 * `ttlMs` is 30 minutes: long enough to cover a reload in the same sitting,
 * short enough that the request returns on its own once the table exists.
 * A throwing or missing sessionStorage (SSR, privacy mode) is ignored and
 * the in-memory QueryClient marker remains the fallback.
 */
export class SoilCalibrationTableAvailability {
  static readonly ttlMs = 30 * 60 * 1000;
  static readonly storageKey = "verdant.soilCalibrationTableMissing";

  static isMissing(now: number = Date.now()): boolean {
    const markedAt = this.read();
    if (markedAt === null) return false;
    if (now - markedAt >= this.ttlMs) {
      this.clear();
      return false;
    }
    return true;
  }

  static markMissing(now: number = Date.now()): void {
    this.write(now);
  }

  static clear(): void {
    try {
      sessionStorage.removeItem(this.storageKey);
    } catch {
      /* in-memory marker remains */
    }
  }

  private static read(): number | null {
    try {
      const raw = sessionStorage.getItem(this.storageKey);
      if (!raw) return null;
      const markedAt = (JSON.parse(raw) as { markedAt?: unknown }).markedAt;
      return typeof markedAt === "number" && Number.isFinite(markedAt) ? markedAt : null;
    } catch {
      return null;
    }
  }

  private static write(markedAt: number): void {
    try {
      sessionStorage.setItem(this.storageKey, JSON.stringify({ markedAt }));
    } catch {
      /* SSR, privacy mode, or a throwing storage */
    }
  }
}
