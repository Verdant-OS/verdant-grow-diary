/**
 * Size and position rules for the Action Queue decision pop-ups.
 *
 * Pure: no React, no DOM. The pop-up is capped below the screen height, its
 * middle scrolls, and the title and buttons stay put. While a phone keyboard
 * covers part of the screen, the pop-up is centred in the space left above it.
 */
import { QuickLogSheetSaveFooterRules } from "@/lib/quickLogSheetSaveFooterRules";

/**
 * The shared pop-up sets a duration for its open animation, which also makes
 * every size change glide. Resizing at once lets the focused note be scrolled
 * back into view against the final size when a keyboard opens.
 */
export const ACTION_DECISION_DIALOG_CLASS =
  "flex max-h-[85dvh] flex-col overflow-hidden transition-none";

/** Negative margin and padding keep the focus ring from being clipped. */
export const ACTION_DECISION_BODY_CLASS =
  "-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain rounded-sm px-1 py-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

export const ACTION_DECISION_FOOTER_CLASS = "shrink-0 gap-2 sm:gap-0";

/** 16px text on phones: iOS zooms the page when a smaller field takes focus. */
export const ACTION_DECISION_NOTE_CLASS = "text-base sm:text-sm";

const FRAME_MARGIN_PX = 16;

export interface ActionDecisionFrameStyle {
  top: number;
  maxHeight: number;
}

export function actionDecisionFrameStyle(input: {
  layoutHeight: number;
  visualHeight: number;
  visualOffsetTop: number;
  /** Pinch zoom also shrinks the visual viewport; it is not a keyboard. */
  scale?: number;
}): ActionDecisionFrameStyle | undefined {
  const { layoutHeight, visualHeight, visualOffsetTop, scale = 1 } = input;
  if (scale > 1.01) return undefined;
  const covered = QuickLogSheetSaveFooterRules.keyboardOcclusionPx(
    layoutHeight,
    visualHeight,
    visualOffsetTop,
  );
  if (covered <= 0 || visualHeight <= FRAME_MARGIN_PX) return undefined;
  return {
    top: Math.round(visualOffsetTop + visualHeight / 2),
    maxHeight: Math.round(visualHeight - FRAME_MARGIN_PX),
  };
}
