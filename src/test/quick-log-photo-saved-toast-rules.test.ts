/**
 * #3112 item 1: a confirmed Photo panel save announces itself with a toast,
 * the way a Note panel save already does. Only a confirmed photo save, and
 * never a recovered earlier write, gets it.
 */
import { describe, expect, it } from "vitest";
import {
  QUICK_LOG_PHOTO_SAVED_TOAST_TITLE,
  buildQuickLogPhotoSavedToast,
} from "@/lib/quickLogPhotoSavedToastRules";

describe("buildQuickLogPhotoSavedToast", () => {
  it("announces a confirmed photo save", () => {
    expect(buildQuickLogPhotoSavedToast({ activityId: "photo" })).toEqual({
      title: "Photo saved",
    });
    expect(QUICK_LOG_PHOTO_SAVED_TOAST_TITLE).toBe("Photo saved");
  });

  it("stays quiet for every other activity, which has its own confirmation", () => {
    for (const activityId of ["note", "water", "feed", "harvest", "issue_observation", ""]) {
      expect(buildQuickLogPhotoSavedToast({ activityId })).toBeNull();
    }
  });

  it("stays quiet for a recovered earlier write that this press did not make", () => {
    expect(buildQuickLogPhotoSavedToast({ activityId: "photo", recovered: true })).toBeNull();
    expect(buildQuickLogPhotoSavedToast({ activityId: "photo", recovered: false })).toEqual({
      title: "Photo saved",
    });
  });

  it("is null-safe", () => {
    expect(buildQuickLogPhotoSavedToast(null)).toBeNull();
    expect(buildQuickLogPhotoSavedToast(undefined)).toBeNull();
  });

  it("returns the same answer for the same input", () => {
    const input = { activityId: "photo" };
    expect(buildQuickLogPhotoSavedToast(input)).toEqual(buildQuickLogPhotoSavedToast(input));
  });
});
