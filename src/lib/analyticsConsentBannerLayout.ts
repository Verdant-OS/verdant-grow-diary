/**
 * Layout-only offset for the analytics consent banner.
 *
 * The banner is position:fixed, so it covers content unless the document
 * reserves its measured height. Consent storage and analytics loading do
 * not live here.
 */
export const ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY = "--analytics-consent-banner-offset";

/** CSS length for the reserved strip, or null when there is nothing to reserve. */
export function analyticsConsentBannerOffsetValue(heightPx: number): string | null {
  if (!Number.isFinite(heightPx) || heightPx <= 0) return null;
  return `${Math.ceil(heightPx)}px`;
}

/**
 * Bottom margin for the phone shell's fixed chrome (bottom nav and Quick Log
 * FAB) while the banner is visible. Margin moves a bottom-anchored fixed box
 * up by the banner's height, so the banner sits under the menu instead of
 * covering it. The `0px` fallback leaves every layout unchanged when the
 * banner is gone or never rendered. Both elements are hidden from `md` up.
 */
export const ANALYTICS_CONSENT_BANNER_LIFT_CLASS =
  "mb-[var(--analytics-consent-banner-offset,0px)]" as const;

/**
 * Empty strip at the end of the phone More sheet's scroll region, as tall as
 * the banner, so the last destinations can scroll above it.
 */
export const ANALYTICS_CONSENT_BANNER_SPACER_CLASS =
  "h-[var(--analytics-consent-banner-offset,0px)] shrink-0" as const;

/**
 * Marks the banner's root element, so a modal sheet can tell a tap on the
 * banner from a tap on its own backdrop.
 */
export const ANALYTICS_CONSENT_BANNER_ATTRIBUTE = "data-analytics-consent-banner" as const;

/**
 * True when an outside-interaction target sits inside the consent banner.
 * Null-safe: anything that is not an Element is not the banner.
 */
export function isInsideAnalyticsConsentBanner(target: unknown): boolean {
  if (typeof Element === "undefined" || !(target instanceof Element)) return false;
  return target.closest(`[${ANALYTICS_CONSENT_BANNER_ATTRIBUTE}]`) !== null;
}
