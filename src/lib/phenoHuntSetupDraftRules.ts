/**
 * Pure rules for the unsaved pheno hunt setup draft (/pheno-hunts/new).
 *
 * Audit finding (2026-12-14 QA run): "Resumed your unsaved setup from this
 * device." showed when the grower had nothing unsaved. Opening the page fills
 * the hunt name in by itself ("<grow name> Pheno Hunt"). That name alone was
 * counted as unsaved work and stored, so the next visit offered to resume it:
 * right after a hunt was created, and right after "Discard draft and start
 * over".
 *
 * Rule: a draft is unsaved work only when the grower entered something. Notes,
 * a picked candidate, or a name that differs from the page's own default name.
 *
 * No React, no storage, no I/O, no clock.
 */

export interface PhenoHuntSetupDraftContent {
  name?: string | null;
  notes?: string | null;
  /** How many candidate plants are picked. */
  selectedCount?: number | null;
}

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * True when the draft holds something the grower entered.
 *
 * `defaultName` is the name the page fills in by itself for this grow. Pass
 * null while the grow is still loading: the default is not known yet, so any
 * name counts and nothing is thrown away early.
 */
export function phenoHuntSetupDraftHasGrowerContent(
  content: PhenoHuntSetupDraftContent | null | undefined,
  defaultName: string | null | undefined,
): boolean {
  if (!content) return false;
  if (trimmed(content.notes) !== "") return true;
  const selectedCount = content.selectedCount;
  if (typeof selectedCount === "number" && Number.isFinite(selectedCount) && selectedCount > 0) {
    return true;
  }
  const name = trimmed(content.name);
  if (name === "") return false;
  const knownDefault = trimmed(defaultName);
  if (knownDefault !== "" && name === knownDefault) return false;
  return true;
}
