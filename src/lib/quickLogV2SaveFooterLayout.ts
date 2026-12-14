/**
 * Layout-only classes that keep the Quick Log sheet's Save in reach.
 *
 * Dec 12 friction pass item 1 / zero-defect board D17: on a phone, Save sat
 * one to two screens below the photo, video and sensor sections, so every log
 * needed a scroll before it could be saved. The save area (error and retry,
 * save state, helper, Cancel / target / Save, and the saved card) now sticks
 * to the bottom of the sheet's own scroll region.
 *
 * Nothing here decides whether Save is allowed, what it sends or when it
 * runs: those stay in the save guard and payload rules. These strings only
 * place the existing controls.
 */
/**
 * The sheet's scroll container. Same as before except the bottom padding,
 * which moves onto the footer: a sticky footer stops at the scroller's
 * padding edge, so padding left on the scroller would let entries show
 * through the gap under Save.
 */
export const QUICK_LOG_V2_SHEET_CONTENT_CLASS =
  "max-h-[92vh] overflow-y-auto pb-0 text-base" as const;

/**
 * The pinned save area. `bottom` follows the consent banner's published
 * height (0px when there is no banner), so Save sits above an unanswered
 * banner instead of under it. The negative inline margin with matching
 * padding lets the opaque background span the sheet's full width, so fields
 * scrolling underneath never show through beside the buttons.
 *
 * Tailwind only generates classes it finds written out in full, so the
 * banner variable name is spelled here rather than interpolated. A test pins
 * it to ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY.
 */
export const QUICK_LOG_V2_SAVE_FOOTER_CLASS =
  "sticky bottom-[var(--analytics-consent-banner-offset,0px)] z-10 -mx-6 space-y-3 border-t border-border/60 bg-background px-6 pb-6 pt-3" as const;

export const QUICK_LOG_V2_SAVE_FOOTER_TEST_ID = "qlv2-save-footer" as const;
