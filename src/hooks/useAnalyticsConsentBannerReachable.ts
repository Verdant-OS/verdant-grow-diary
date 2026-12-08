import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Keeps the analytics consent banner tappable while a Quick Log sheet is the
 * topmost modal layer.
 *
 * A modal Radix sheet sets `pointer-events: none` on <body>, so the fixed
 * banner (outside the sheet) cannot be answered and a tap on it falls
 * through to whatever lies underneath (VER-543). Only the Quick Log sheet
 * holds this, and it ignores banner taps as outside interactions, so every
 * other dialog keeps today's behaviour. When another modal opens above the
 * Quick Log sheet (for example the Ctrl/Cmd+K search), Radix marks the sheet
 * `pointer-events: none` and the hold is released, so the banner stays as it
 * is today for that dialog too.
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

/**
 * True when the layer is the topmost pointer-enabled layer. Radix gives a
 * modal layer under a newer modal an inline `pointer-events: none`.
 */
export function isTopmostModalLayer(inlinePointerEvents: string | null | undefined): boolean {
  return inlinePointerEvents !== "none";
}

/** True while at least one open, topmost Quick Log sheet keeps the banner reachable. */
export function useAnalyticsConsentBannerReachable(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Holds the banner reachable while `active` is true and `layer` (the sheet's
 * content element, when known) is the topmost modal layer; releases on close,
 * when another modal covers the layer, or on unmount.
 */
export function useKeepAnalyticsConsentBannerReachable(
  active: boolean,
  layer?: HTMLElement | null,
): void {
  const [topmost, setTopmost] = useState(true);

  useEffect(() => {
    if (!active || !layer || typeof MutationObserver === "undefined") {
      setTopmost(true);
      return;
    }
    const read = () => setTopmost(isTopmostModalLayer(layer.style.pointerEvents));
    read();
    const observer = new MutationObserver(read);
    observer.observe(layer, { attributes: true, attributeFilter: ["style"] });
    return () => observer.disconnect();
  }, [active, layer]);

  const hold = active && topmost;
  useEffect(() => {
    if (!hold) return;
    holders += 1;
    emit();
    return () => {
      holders -= 1;
      emit();
    };
  }, [hold]);
}
