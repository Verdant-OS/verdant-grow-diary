import { describe, expect, it } from "vitest";

import { AI_CREDIT_EXPLAINER } from "@/constants/pricing";

// The Pricing page renders AI_CREDIT_EXPLAINER.note under the AI Doctor
// Credits list (src/pages/Pricing.tsx). It used to open with "Included AI
// Doctor credits work today", a claim about whether live AI Doctor reviews
// succeed. That is not something static pricing copy can promise, and no live
// review had completed since 2026-11-29 when this was written. The note keeps
// the plan allowances and drops the "works today" claim.

const explainerText = [...AI_CREDIT_EXPLAINER.points, AI_CREDIT_EXPLAINER.note].join(" ");

describe("Pricing AI Doctor credit note", () => {
  it("does not claim AI Doctor credits or reviews work today", () => {
    expect(explainerText).not.toMatch(/\bwork(s|ing)?\s+today\b/i);
  });

  it("opens with the plan allowance sentence", () => {
    expect(AI_CREDIT_EXPLAINER.note.startsWith("Every plan includes AI Plant Check credits: ")).toBe(
      true,
    );
  });

  it("keeps every included allowance", () => {
    expect(AI_CREDIT_EXPLAINER.note).toContain("Free includes 3 per grow");
    expect(AI_CREDIT_EXPLAINER.note).toContain("Pro includes 100 per month");
    expect(AI_CREDIT_EXPLAINER.note).toContain("Craft includes 300");
  });
});
