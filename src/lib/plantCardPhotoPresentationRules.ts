/**
 * /plants card photo availability (#3177).
 *
 * A missing display URL is not the same fact as "this plant has no photo".
 * Signing and the diary fallback query are in flight before either finishes.
 * Callers pass those flags; this class only classifies them.
 */

export type PlantCardPhotoPhase = "loading" | "ready" | "empty" | "error";

export interface PlantCardPhotoInputs {
  readonly profileDisplayUrl: string | null;
  readonly profileLoading: boolean;
  readonly profileError: boolean;
  readonly fallbackDisplayUrl: string | null;
  /** Diary rows or this card's signed fallback URL are not settled yet. */
  readonly fallbackPending: boolean;
  /** Caller says the fallback read failed. This class does not detect that. */
  readonly fallbackError: boolean;
  /**
   * False only in the frame after a profile sign fails and before the caller
   * has recorded that failure. Loading, not the unavailable caption.
   */
  readonly fallbackKnown?: boolean;
}

export interface PlantCardPhotoDecision {
  readonly phase: PlantCardPhotoPhase;
  readonly src: string | null;
}

function displayUrl(value: string | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export class PlantCardPhotoPresentation {
  static readonly emptyCaption = "No plant photo yet";
  static readonly emptyCta = "Add photo";
  static readonly errorCaption = "Photo unavailable";
  static readonly loadingLabel = "Loading plant photo";

  static resolve(input: PlantCardPhotoInputs): PlantCardPhotoDecision {
    const profileUrl = displayUrl(input.profileDisplayUrl);
    if (profileUrl) return { phase: "ready", src: profileUrl };

    const fallbackUrl = displayUrl(input.fallbackDisplayUrl);
    if (fallbackUrl) return { phase: "ready", src: fallbackUrl };

    const fallbackKnown = input.fallbackKnown !== false;
    if (input.profileLoading || input.fallbackPending || (input.profileError && !fallbackKnown)) {
      return { phase: "loading", src: null };
    }

    if (input.profileError || input.fallbackError) return { phase: "error", src: null };
    return { phase: "empty", src: null };
  }

  static plantIdFromDiaryRow(row: unknown): string | null {
    if (!row || typeof row !== "object") return null;
    const record = row as Record<string, unknown>;
    const id = record.plant_id ?? record.plantId;
    return typeof id === "string" && id.length > 0 ? id : null;
  }
}
