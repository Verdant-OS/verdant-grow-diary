import { describe, expect, it } from "vitest";
import { PricingPlanRank } from "@/lib/pricingPlanRank";

describe("PricingPlanRank", () => {
  it("ranks free below pro, pro below craft, and founder above craft", () => {
    expect(PricingPlanRank.rankOf("free")).toBeLessThan(PricingPlanRank.rankOf("pro_annual")!);
    expect(PricingPlanRank.rankOf("pro_monthly")).toBe(PricingPlanRank.rankOf("pro_annual"));
    expect(PricingPlanRank.rankOf("pro_annual")).toBeLessThan(
      PricingPlanRank.rankOf("craft_monthly")!,
    );
    expect(PricingPlanRank.rankOf("craft_monthly")).toBe(PricingPlanRank.rankOf("craft_annual"));
    expect(PricingPlanRank.rankOf("founder_lifetime")).toBeGreaterThan(
      PricingPlanRank.rankOf("craft_annual")!,
    );
  });

  it("keeps every purchase CTA for a signed-out viewer", () => {
    expect(PricingPlanRank.showsPurchaseCta(null, "free")).toBe(true);
    expect(PricingPlanRank.showsPurchaseCta(null, "pro")).toBe(true);
    expect(PricingPlanRank.showsPurchaseCta(null, "craft")).toBe(true);
    expect(PricingPlanRank.currentPlanMark(null)).toBeNull();
  });

  it("hides CTAs at or below the viewer and marks the matching card", () => {
    expect(PricingPlanRank.showsPurchaseCta("free", "free")).toBe(false);
    expect(PricingPlanRank.showsPurchaseCta("free", "pro")).toBe(true);
    expect(PricingPlanRank.showsPurchaseCta("free", "craft")).toBe(true);
    expect(PricingPlanRank.isCurrentCard("free", "free")).toBe(true);

    expect(PricingPlanRank.showsPurchaseCta("pro_annual", "free")).toBe(false);
    expect(PricingPlanRank.showsPurchaseCta("pro_monthly", "pro")).toBe(false);
    expect(PricingPlanRank.showsPurchaseCta("pro_annual", "craft")).toBe(true);
    expect(PricingPlanRank.isCurrentCard("pro_annual", "pro")).toBe(true);
    expect(PricingPlanRank.isCurrentCard("pro_annual", "craft")).toBe(false);

    expect(PricingPlanRank.showsPurchaseCta("founder_lifetime", "free")).toBe(false);
    expect(PricingPlanRank.showsPurchaseCta("founder_lifetime", "pro")).toBe(false);
    expect(PricingPlanRank.showsPurchaseCta("founder_lifetime", "craft")).toBe(false);
    expect(PricingPlanRank.currentPlanMark("founder_lifetime")).toBe("founder");
    expect(PricingPlanRank.isCurrentCard("founder_lifetime", "craft")).toBe(false);
  });
});
