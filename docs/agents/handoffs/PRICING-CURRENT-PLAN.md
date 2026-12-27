TASK: PRICING-CURRENT-PLAN
status: OPEN
owner: Grok
branch: cursor/pricing-current-plan-024c
base: verdant-grow-diary
last_updated: 2026-12-14

## Goal
Display-only: mark the signed-in viewer's current plan on `/pricing` and hide purchase CTAs at or below that plan. Founder/lifetime ranks above Craft and Pro. Signed-out stays the public page.

## Part 2 (not edited)
Settings "10,000 AI credits/month" is the staff note at `src/pages/Settings.tsx:367`, rendered only when `entitlement.isStaff`. Authority is staff SQL `v_per_month := 10000` / `v_plan_id := 'staff'` in `supabase/migrations/20260721194118_d777533e-a1d4-4b36-a75e-ea7742e7cd6e.sql:180` (and `:343`). Gated. Founder catalog stays 100 in `planCatalog.ts`.

## Decisions
- `PricingPlanRank` static methods. Public cards are free, pro, craft. Founder matches no card; the mark is the words "Current plan" without "Founder Lifetime" (source scan in `pricing.test.ts`).
- Plan id is `effectivePlanId` only after a signed-in, finished, non-failed entitlement read. `displayPlanId` can retain a lapsed Pro or Craft plan after `effectivePlanId` has returned to free, so the public cards, founder mark, and footer purchase buttons follow the effective plan. Signed-out, loading, and failed-lookup visitors still see the public page.
- Staff lift (`applyStaffLift`) sets `effectivePlanId` to `pro_monthly` when the billing row is not an active paid plan. A staff viewer whose retained `displayPlanId` is Craft therefore sees Pro as current and the Craft purchase button, matching the lifted capabilities.
- Checkout fixtures that still assert Pro purchase buttons keep paid capabilities and set display/effective plan to free. The Pro-subscriber retry assertion clicks Craft.

## Resume
Scorer unlocks are local in `.claude/scorer-unlock.json` (gitignored). `node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary` exited 0 with those unlocks. Do not edit entitlements, migrations, Settings, Quick Log, or Timeline.
