import { describe, expect, it } from "vitest";
import { seededQuickLogV2Note } from "@/lib/quickLogV2Rules";

describe("seededQuickLogV2Note", () => {
  it("uses the prefill note when there is no restored draft", () => {
    expect(seededQuickLogV2Note(undefined, "Phenotypic observation: compare the two.")).toBe(
      "Phenotypic observation: compare the two.",
    );
  });

  it("keeps a restored draft, including an empty one", () => {
    expect(seededQuickLogV2Note("Grower kept this.", "prefill")).toBe("Grower kept this.");
    expect(seededQuickLogV2Note("", "prefill")).toBe("");
  });

  it("is empty when neither a draft nor a prefill note exists", () => {
    expect(seededQuickLogV2Note(null, null)).toBe("");
    expect(seededQuickLogV2Note(undefined, undefined)).toBe("");
  });
});
