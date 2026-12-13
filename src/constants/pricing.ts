/**
 * Pricing constants for Verdant tiers.
 *
 * All tier data, feature copy, FAQ copy, and AI credit explainer live here.
 * No business logic should be hardcoded in JSX.
 */

export const PRICING = {
  free: {
    name: "Free",
    slug: "free",
    subtitle: "Grow Diary",
    price: 0,
    cadence: "forever",
    highlighted: false,
    badge: undefined as string | undefined,
    description: "Start free. Build your grow diary and see if Verdant fits your workflow.",
    features: [
      "1 active grow",
      "1 tent",
      "Historical logs kept forever",
      "3 AI Plant Check credits per grow",
      "Manual sensor entries",
      "CSV sensor import",
      "Plant diary and timeline",
      "Cultivation calendar (history-aware)",
      "Basic photo logs",
    ],
  },
  pro: {
    name: "Pro",
    slug: "pro",
    subtitle: "Grow OS",
    monthlyPrice: 12,
    annualPrice: 99,
    cadenceMonthly: "/ month",
    cadenceAnnual: "/ year",
    highlighted: true,
    badge: "Most Popular",
    annualSavingsPercent: 31,
    description: "Upgrade when Verdant becomes your real grow memory system.",
    features: [
      "Unlimited grows",
      "100 AI Plant Check credits / month",
      "Multi-tent grow memory",
      "Post-Grow Learning Report (Print / Save PDF)",
      "Date-range diary report (Print / Save PDF)",
      "Read-only sensor integrations when available",
      "Advanced timeline filtering and jump tools",
      "Full sensor snapshot history",
      "Export / backups",
    ],
  },
  craft: {
    name: "Craft",
    slug: "craft",
    subtitle: "Craft Grower",
    monthlyPrice: 29,
    annualPrice: 249,
    cadenceMonthly: "/ month",
    cadenceAnnual: "/ year",
    highlighted: false,
    badge: "For craft growers" as string | undefined,
    annualSavingsPercent: 28,
    description:
      "For craft growers dialing in every run — the live Blueprint scores each reading against your SOP.",
    features: [
      "Everything in Pro",
      "Pro Blueprint: live per-stage SOP scoring",
      "300 AI Plant Check credits / month",
      "Per-stage VPD, temperature, humidity, EC, pH and light bands",
      "Day/night-aware temperature targets",
    ],
  },
} as const;

/**
 * Historical Founder Lifetime figures. The plan is no longer sold. Slot and
 * entitlement code still imports these numbers; public pricing must not.
 */
export const FOUNDER_LIFETIME_LIMIT = 100;
export const FOUNDER_LIFETIME_PRICE_USD = 129;

/**
 * Founder Lifetime is no longer sold (#2028), but existing holders keep the
 * Pro Blueprint and 100 monthly AI credits (planCatalog), and can still use
 * credit packs. Tell them so without a price or any purchase wording.
 */
export const EXISTING_FOUNDER_HOLDER_NOTE =
  "Existing Founder members keep the Pro Blueprint for live per-stage SOP scoring and 100 AI Plant Check credits per UTC calendar month, and the same one-time packs are available to them.";

export const AI_CREDIT_EXPLAINER = {
  title: "AI Plant Check Credits",
  points: [
    "1 standard AI Plant Check review = 1 credit",
    "Advanced / escalated review may use more credits",
    "Free users can upgrade when credits are used",
    "One-time AI credit packs available",
    "Pro and Craft members can buy one-time credit packs when they need more",
    "AI Plant Check covers plant care only, never human health",
  ],
  note: `Every plan includes AI Plant Check credits: Free includes 3 per grow; Pro includes 100 per month; Craft includes 300. ${EXISTING_FOUNDER_HOLDER_NOTE} Pro and Craft members who are out of monthly credits can buy a one-time top-up pack (50 for $9, 150 for $19) — pack credits are used only inside Verdant after the monthly allowance runs out, are not transferable, and cannot be redeemed for cash.`,
} as const;

/**
 * One-time AI credit packs. Server-authoritative: each `sku` is the Paddle
 * price external id that get-paddle-price resolves and the payments-webhook
 * grants credits for (public.ai_credit_grants). Packs are NOT plans — they add
 * to a per-user balance spent only after the monthly allowance is used.
 */
export const CREDIT_PACKS = [
  { sku: "credit_pack_50", credits: 50, priceUsd: 9 },
  { sku: "credit_pack_150", credits: 150, priceUsd: 19 },
] as const;

export type CreditPackSku = (typeof CREDIT_PACKS)[number]["sku"];

export const TRUST_STRIP = {
  label: "Safe by Design",
  items: ["Read-only", "Honest data labels", "Your history is always yours", "No blind automation"],
} as const;

export const PRO_MONTHLY_PRICE_USD = PRICING.pro.monthlyPrice;
export const PRO_ANNUAL_PRICE_USD = PRICING.pro.annualPrice;
export const CRAFT_MONTHLY_PRICE_USD = PRICING.craft.monthlyPrice;
export const CRAFT_ANNUAL_PRICE_USD = PRICING.craft.annualPrice;
