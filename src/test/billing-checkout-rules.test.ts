import { describe, expect, it } from "vitest";
import { decidePurchase, isUpgrade, type CurrentPaidState } from "@/lib/billingCheckoutRules";

const none: CurrentPaidState = {
  stripeSku: null,
  stripeCancelAtPeriodEnd: false,
  hasPaddleRecurring: false,
  hasFounderLifetime: false,
};

describe("billing purchase rules", () => {
  it("free user starts a new checkout for any plan", () => {
    expect(decidePurchase("craft_annual", none)).toEqual({ kind: "new_checkout" });
  });
  it("refuses unknown skus and founder lifetime", () => {
    expect(decidePurchase("founder_lifetime", none)).toEqual({ kind: "refuse", reason: "unknown_sku" });
  });
  it("refuses buying the plan you already have", () => {
    expect(decidePurchase("pro_monthly", { ...none, stripeSku: "pro_monthly" })).toEqual({
      kind: "refuse",
      reason: "already_on_plan",
    });
  });
  it("upgrades Pro → Craft immediately", () => {
    expect(decidePurchase("craft_monthly", { ...none, stripeSku: "pro_monthly" })).toEqual({
      kind: "change_now",
      from: "pro_monthly",
    });
  });
  it("downgrades Craft → Pro at renewal", () => {
    expect(decidePurchase("pro_annual", { ...none, stripeSku: "craft_annual" })).toEqual({
      kind: "change_at_renewal",
      from: "craft_annual",
    });
  });
  it("monthly → annual is an upgrade, annual → monthly a downgrade", () => {
    expect(isUpgrade("pro_monthly", "pro_annual")).toBe(true);
    expect(isUpgrade("pro_annual", "pro_monthly")).toBe(false);
  });
  it("blocks a second subscription while a Paddle one is active", () => {
    expect(decidePurchase("pro_monthly", { ...none, hasPaddleRecurring: true })).toEqual({
      kind: "refuse",
      reason: "manage_existing_paddle",
    });
  });
  it("credit packs need a paid plan; Founder counts", () => {
    expect(decidePurchase("credit_pack_50", none)).toEqual({
      kind: "refuse",
      reason: "pack_requires_paid_plan",
    });
    expect(decidePurchase("credit_pack_150", { ...none, hasFounderLifetime: true })).toEqual({
      kind: "new_checkout",
    });
  });
  it("founder can still add a recurring plan", () => {
    expect(decidePurchase("pro_monthly", { ...none, hasFounderLifetime: true })).toEqual({
      kind: "new_checkout",
    });
  });
});

import { isStripePurchaseConfirmed } from "@/lib/billingCheckoutRules";
describe("checkout success confirmation", () => {
  it("an existing paid plan does not confirm a new plan", () => {
    expect(
      isStripePurchaseConfirmed({ sessionStatus: "pending", sku: "craft_monthly", currentPlanId: "pro_monthly" }),
    ).toBe(false);
    expect(
      isStripePurchaseConfirmed({ sessionStatus: "paid", sku: "craft_monthly", currentPlanId: "pro_monthly" }),
    ).toBe(false);
  });
  it("confirms a plan once paid and active", () => {
    expect(
      isStripePurchaseConfirmed({ sessionStatus: "paid", sku: "craft_monthly", currentPlanId: "craft_monthly" }),
    ).toBe(true);
  });
  it("confirms a pack only when its own payment is paid", () => {
    expect(isStripePurchaseConfirmed({ sessionStatus: "paid", sku: "credit_pack_50", currentPlanId: "pro_monthly" })).toBe(true);
    expect(isStripePurchaseConfirmed({ sessionStatus: "open", sku: "credit_pack_50", currentPlanId: "pro_monthly" })).toBe(false);
  });
});
