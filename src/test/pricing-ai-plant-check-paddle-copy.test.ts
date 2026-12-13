import { describe, it, expect } from "vitest";
import { AI_CREDIT_EXPLAINER, EXISTING_FOUNDER_HOLDER_NOTE, PRICING } from "@/constants/pricing";
import { VERDANT_PRICING_FAQ_ADDITIONS } from "@/constants/verdantSeoCopy";

// Paddle merchant review (Dec 2, 2026): the public Pricing copy names the
// plant-care feature "AI Plant Check", says it covers plant care only, and
// describes credit packs as in-product credits rather than stored value.
// Route slugs, the metered id `ai-doctor-review` and billing config are
// deliberately unchanged.

const planText = JSON.stringify(PRICING);
const explainerText = [
  AI_CREDIT_EXPLAINER.title,
  ...AI_CREDIT_EXPLAINER.points,
  AI_CREDIT_EXPLAINER.note,
].join(" ");
const aiFaq = VERDANT_PRICING_FAQ_ADDITIONS.find(
  (e) => e.question === "Does Verdant charge extra for AI Plant Check?",
);

describe("Pricing copy for Paddle review", () => {
  it("plan cards, explainer, founder note and AI FAQ say AI Plant Check, not AI Doctor", () => {
    expect(aiFaq).toBeDefined();
    for (const text of [planText, explainerText, EXISTING_FOUNDER_HOLDER_NOTE, aiFaq!.answer]) {
      expect(text).not.toContain("AI Doctor");
    }
    expect(AI_CREDIT_EXPLAINER.title).toBe("AI Plant Check Credits");
  });

  it("states that AI Plant Check covers plant care only", () => {
    expect(AI_CREDIT_EXPLAINER.points).toContain(
      "AI Plant Check covers plant care only, never human health",
    );
  });

  it("describes pack credits as in-product only, with no never-expire claim", () => {
    for (const text of [explainerText, aiFaq!.answer]) {
      expect(text).not.toMatch(/never expire/i);
      expect(text).toMatch(/used only inside Verdant/);
      expect(text).toMatch(/cannot be redeemed for cash/);
    }
  });
});
