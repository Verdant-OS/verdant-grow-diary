import { useEffect, useSyncExternalStore } from "react";

/**
 * Keeps the analytics consent banner tappable while a Quick Log sheet is open.
 *
 * A modal Radix sheet sets `pointer-events: none` on <body>, so the fixed
 * banner (outside the sheet) cannot be answered and a tap on it falls
 * through to whatever lies underneath (VER-543). Only the Quick Log sheet
 * holds this, and it ignores banner taps as outside interactions, so every
 * other dialog keeps today's behaviour.
 */
let holders = 0;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = (): boolean => holders > 0;
const getServerSnapshot = (): boolean => false;

/** True while at least one open Quick Log sheet keeps the banner reachable. */
export function useAnalyticsConsentBannerReachable(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Holds the banner reachable while `active` is true; releases on close or unmount. */
export function useKeepAnalyticsConsentBannerReachable(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    holders += 1;
    emit();
    return () => {
      holders -= 1;
      emit();
    };
  }, [active]);
}
