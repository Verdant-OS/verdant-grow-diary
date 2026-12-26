/**
 * Pure rule: what counts as unsaved pheno hunt setup.
 *
 * Regression: the name the page fills in by itself ("<grow> Pheno Hunt") was
 * stored as a draft, so the next visit said "Resumed your unsaved setup from
 * this device." when the grower had entered nothing.
 */
import { describe, expect, it } from "vitest";
import {
  phenoHuntEvidenceGoalsCustomized,
  phenoHuntSetupDraftHasGrowerContent,
} from "@/lib/phenoHuntSetupDraftRules";

const DEFAULT_NAME = "QA-SYNTH Grow Pheno Hunt";

describe("phenoHuntSetupDraftHasGrowerContent", () => {
  it("does not count the auto-filled default name alone (the reported bug)", () => {
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: DEFAULT_NAME, notes: "", selectedCount: 0 },
        DEFAULT_NAME,
      ),
    ).toBe(false);
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: `  ${DEFAULT_NAME}  `, notes: "   ", selectedCount: 0 },
        DEFAULT_NAME,
      ),
    ).toBe(false);
  });

  it("counts a name the grower changed", () => {
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: "Winter keeper hunt", notes: "", selectedCount: 0 },
        DEFAULT_NAME,
      ),
    ).toBe(true);
  });

  it("counts notes or a picked candidate even under the default name", () => {
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: DEFAULT_NAME, notes: "pop 6 seeds", selectedCount: 0 },
        DEFAULT_NAME,
      ),
    ).toBe(true);
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: DEFAULT_NAME, notes: "", selectedCount: 1 },
        DEFAULT_NAME,
      ),
    ).toBe(true);
    expect(
      phenoHuntSetupDraftHasGrowerContent({ name: "", notes: "", selectedCount: 2 }, DEFAULT_NAME),
    ).toBe(true);
  });

  it("counts nothing as nothing", () => {
    expect(
      phenoHuntSetupDraftHasGrowerContent({ name: "", notes: "", selectedCount: 0 }, DEFAULT_NAME),
    ).toBe(false);
    expect(phenoHuntSetupDraftHasGrowerContent({}, DEFAULT_NAME)).toBe(false);
    expect(phenoHuntSetupDraftHasGrowerContent(null, DEFAULT_NAME)).toBe(false);
    expect(phenoHuntSetupDraftHasGrowerContent(undefined, null)).toBe(false);
  });

  it("keeps any name while the default name is not known yet (grow still loading)", () => {
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: DEFAULT_NAME, notes: "", selectedCount: 0 },
        null,
      ),
    ).toBe(true);
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: DEFAULT_NAME, notes: "", selectedCount: 0 },
        undefined,
      ),
    ).toBe(true);
    expect(
      phenoHuntSetupDraftHasGrowerContent({ name: DEFAULT_NAME, notes: "", selectedCount: 0 }, " "),
    ).toBe(true);
  });

  it("is null-safe on missing or malformed fields", () => {
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: null, notes: null, selectedCount: null },
        DEFAULT_NAME,
      ),
    ).toBe(false);
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: DEFAULT_NAME, selectedCount: Number.NaN },
        DEFAULT_NAME,
      ),
    ).toBe(false);
    expect(
      phenoHuntSetupDraftHasGrowerContent({ name: DEFAULT_NAME, selectedCount: -1 }, DEFAULT_NAME),
    ).toBe(false);
  });
});

describe("evidence goals as grower content (review finding on PR #3258)", () => {
  const SUGGESTED = ["structure", "vigor", "aroma"];

  it("an untouched suggested selection is not a change, in any order or with repeats", () => {
    expect(phenoHuntEvidenceGoalsCustomized(SUGGESTED, SUGGESTED)).toBe(false);
    expect(phenoHuntEvidenceGoalsCustomized(["aroma", "structure", "vigor"], SUGGESTED)).toBe(
      false,
    );
    expect(
      phenoHuntEvidenceGoalsCustomized(["vigor", "vigor", "structure", "aroma"], SUGGESTED),
    ).toBe(false);
  });

  it("a removed goal, an added goal, a swapped goal and an emptied selection are changes", () => {
    expect(phenoHuntEvidenceGoalsCustomized(["structure", "vigor"], SUGGESTED)).toBe(true);
    expect(phenoHuntEvidenceGoalsCustomized([...SUGGESTED, "yield"], SUGGESTED)).toBe(true);
    expect(phenoHuntEvidenceGoalsCustomized(["structure", "vigor", "yield"], SUGGESTED)).toBe(true);
    expect(phenoHuntEvidenceGoalsCustomized([], SUGGESTED)).toBe(true);
  });

  it("a value that is not a list is not a selection the grower made", () => {
    expect(phenoHuntEvidenceGoalsCustomized(null, SUGGESTED)).toBe(false);
    expect(phenoHuntEvidenceGoalsCustomized(undefined, SUGGESTED)).toBe(false);
    expect(
      phenoHuntEvidenceGoalsCustomized("structure" as unknown as readonly string[], SUGGESTED),
    ).toBe(false);
  });

  it("is null-safe on the suggested list", () => {
    expect(phenoHuntEvidenceGoalsCustomized([], null)).toBe(false);
    expect(phenoHuntEvidenceGoalsCustomized([], undefined)).toBe(false);
    expect(phenoHuntEvidenceGoalsCustomized(["structure"], null)).toBe(true);
  });

  it("does not change the lists it was given", () => {
    const goals = ["vigor", "structure"];
    const suggested = [...SUGGESTED];
    phenoHuntEvidenceGoalsCustomized(goals, suggested);
    expect(goals).toEqual(["vigor", "structure"]);
    expect(suggested).toEqual(SUGGESTED);
  });

  it("a changed goal selection is unsaved work even under the default name with nothing else", () => {
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: DEFAULT_NAME, notes: "", selectedCount: 0, evidenceGoalsCustomized: true },
        DEFAULT_NAME,
      ),
    ).toBe(true);
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: "", notes: "", selectedCount: 0, evidenceGoalsCustomized: true },
        DEFAULT_NAME,
      ),
    ).toBe(true);
  });

  it("an untouched or unknown goal selection adds nothing", () => {
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: DEFAULT_NAME, notes: "", selectedCount: 0, evidenceGoalsCustomized: false },
        DEFAULT_NAME,
      ),
    ).toBe(false);
    expect(
      phenoHuntSetupDraftHasGrowerContent(
        { name: DEFAULT_NAME, notes: "", selectedCount: 0, evidenceGoalsCustomized: null },
        DEFAULT_NAME,
      ),
    ).toBe(false);
  });
});
