/**
 * Phone Quick Log keeps Save in a footer outside the scrolling form.
 * Pure class: no React, no I/O. The sheet applies these class names and
 * the keyboard offset; it does not invent a second save path.
 */
export class QuickLogSheetSaveFooterRules {
  /** Sheet content stacks above the floating + (z-40) and the mobile nav (z-30). */
  static readonly SHEET_Z_INDEX = 50;
  static readonly FLOATING_ACTION_Z_INDEX = 40;

  static sheetClassName(): string {
    return "flex max-h-[92vh] flex-col overflow-hidden text-base";
  }

  static scrollClassName(): string {
    return "min-h-0 flex-1 overflow-y-auto overscroll-contain";
  }

  /** Pinned under the scroll region. Safe-area padding stays on the footer. */
  static footerClassName(): string {
    return "shrink-0 sticky bottom-0 z-20 border-t border-border/60 bg-background pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]";
  }

  /**
   * Pixels of the layout viewport covered by the on-screen keyboard.
   * Zero when the visual viewport fills the layout viewport.
   */
  static keyboardOcclusionPx(
    layoutHeight: number,
    visualHeight: number,
    visualOffsetTop: number,
  ): number {
    if (![layoutHeight, visualHeight, visualOffsetTop].every((value) => Number.isFinite(value))) {
      return 0;
    }
    const covered = layoutHeight - (visualOffsetTop + visualHeight);
    if (covered <= 0) return 0;
    return Math.round(covered);
  }

  static saveClearsFloatingAction(): boolean {
    return this.SHEET_Z_INDEX > this.FLOATING_ACTION_Z_INDEX;
  }

  /**
   * While the keyboard covers the layout viewport, pin the sheet to the
   * visual viewport so its top stays on screen. No keyboard, no override.
   */
  static sheetFrameStyle(
    keyboardOcclusionPx: number,
    visualViewportHeight: number | null,
  ): { bottom: number; maxHeight: number } | undefined {
    if (!Number.isFinite(keyboardOcclusionPx) || keyboardOcclusionPx <= 0) return undefined;
    if (visualViewportHeight === null || !Number.isFinite(visualViewportHeight)) return undefined;
    if (visualViewportHeight <= 0) return undefined;
    return { bottom: keyboardOcclusionPx, maxHeight: Math.round(visualViewportHeight) };
  }
}
