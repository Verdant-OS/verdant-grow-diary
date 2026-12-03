/**
 * Photo-saved confirmation for the Quick Log dialog's "All activity types"
 * Photo panel (#3112, item 1).
 *
 * A Note saved from that panel already raises a "Note saved" toast; a Photo
 * saved there only grew the small inline "What was saved" list, so growers
 * on both phone and desktop saw no confirmation at all. This decides when the
 * dialog announces a photo save. Pure: no React, no toast, no I/O.
 *
 * The decision only ever runs on the section's confirmed-success callback,
 * which fires after the diary row is written. An upload failure, a database
 * rejection or an unconfirmed (ambiguous) insert never reaches it, so a
 * failed photo save gets nothing success-like.
 */

/** Title of the toast shown when the Photo panel confirms a save. */
export const QUICK_LOG_PHOTO_SAVED_TOAST_TITLE = "Photo saved" as const;

export interface QuickLogPhotoSavedToast {
  title: string;
}

export interface QuickLogPhotoSavedToastInput {
  readonly activityId: string;
  /** Set when an earlier uncertain write was confirmed later, not by this press. */
  readonly recovered?: boolean;
}

/**
 * Toast for a confirmed Photo panel save, or null when this save should not
 * announce a photo: another activity, or a recovered earlier write.
 */
export function buildQuickLogPhotoSavedToast(
  result: QuickLogPhotoSavedToastInput | null | undefined,
): QuickLogPhotoSavedToast | null {
  if (!result) return null;
  if (result.recovered === true) return null;
  if (result.activityId !== "photo") return null;
  return { title: QUICK_LOG_PHOTO_SAVED_TOAST_TITLE };
}
