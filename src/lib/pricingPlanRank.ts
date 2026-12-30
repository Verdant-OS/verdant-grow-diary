/**
 * Rank comparison for the public pricing cards.
 *
 * Display only. It does not grant a plan, read billing, or start checkout.
 * A null viewer plan is a signed-out (or unverified) visitor: every purchase
 * CTA stays, and no card is marked current.
 *
 * Founder Lifetime sits above Craft and Pro, so every public card is at or
 * below that plan. There is no Founder card on the public grid.
 */

export type PricingCardId = "free" | "pro" | "craft";

export class PricingPlanRank {
  static rankOf(planId: string | null | undefined): number | null {
    switch (planId) {
      case "free":
        return 0;
      case "pro_monthly":
      case "pro_annual":
        return 1;
      case "craft_monthly":
      case "craft_annual":
        return 2;
      case "founder_lifetime":
        return 3;
      default:
        return null;
    }
  }

  static cardRank(card: PricingCardId): number {
    switch (card) {
      case "free":
        return 0;
      case "pro":
        return 1;
      case "craft":
        return 2;
      default: {
        const unreachable: never = card;
        return unreachable;
      }
    }
  }

  /** True when this card is a purchase the viewer does not already have. */
  static showsPurchaseCta(viewerPlanId: string | null, card: PricingCardId): boolean {
    const viewer = PricingPlanRank.rankOf(viewerPlanId);
    if (viewer === null) return true;
    return PricingPlanRank.cardRank(card) > viewer;
  }

  /** True when this card is the viewer's plan. Founder matches no public card. */
  static isCurrentCard(viewerPlanId: string | null, card: PricingCardId): boolean {
    const viewer = PricingPlanRank.rankOf(viewerPlanId);
    if (viewer === null) return false;
    return PricingPlanRank.cardRank(card) === viewer;
  }

  /**
   * Where the "Current plan" mark goes.
   * `card` — badge the matching public card.
   * `founder` — name Founder Lifetime; no public card is that plan.
   */
  static currentPlanMark(viewerPlanId: string | null): "card" | "founder" | null {
    if (viewerPlanId === "founder_lifetime") return "founder";
    if (PricingPlanRank.rankOf(viewerPlanId) === null) return null;
    return "card";
  }
}
