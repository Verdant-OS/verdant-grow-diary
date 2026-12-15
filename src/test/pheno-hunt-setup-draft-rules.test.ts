/**
 * Pure rule: what counts as unsaved pheno hunt setup.
 *
 * Regression: the name the page fills in by itself ("<grow> Pheno Hunt") was
 * stored as a draft, so the next visit said "Resumed your unsaved setup from
 * this device." when the grower had entered nothing.
 */
import { describe, expect, it } from "vitest";
import { phenoHuntSetupDraftHasGrowerContent } from "@/lib/phenoHuntSetupDraftRules";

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
