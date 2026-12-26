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
 * a picked candidate, a name that differs from the page's own default name, or
 * an evidence goal selection that differs from the suggested one (the Evidence
 * goals step opens before any candidate is picked, so a changed selection can
 * be the only thing the grower did; review finding on PR #3258).
 *
 * No React, no storage, no I/O, no clock.
 */

export interface PhenoHuntSetupDraftContent {
  name?: string | null;
  notes?: string | null;
  /** How many candidate plants are picked. */
  selectedCount?: number | null;
  /**
   * True when the evidence goal selection differs from the suggested default,
   * an emptied selection included. See `phenoHuntEvidenceGoalsCustomized`.
   */
  evidenceGoalsCustomized?: boolean | null;
}

function goalIdSet(value: unknown): Set<string> | null {
  if (!Array.isArray(value)) return null;
  const ids = new Set<string>();
  for (const item of value) {
    if (typeof item === "string" && item.trim() !== "") ids.add(item.trim());
  }
  return ids;
}

/**
 * True when `goals` is not the same set as `defaultGoals`. Order and repeats do
 * not count. An emptied selection differs from a non-empty default. A value
 * that is not a list is not a selection the grower made, so it is not a change.
 */
export function phenoHuntEvidenceGoalsCustomized(
  goals: readonly string[] | null | undefined,
  defaultGoals: readonly string[] | null | undefined,
): boolean {
  const chosen = goalIdSet(goals);
  if (chosen === null) return false;
  const suggested = goalIdSet(defaultGoals) ?? new Set<string>();
  if (chosen.size !== suggested.size) return true;
  for (const id of chosen) {
    if (!suggested.has(id)) return true;
  }
  return false;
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
  if (content.evidenceGoalsCustomized === true) return true;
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
