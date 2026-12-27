TASK SEO-PRICING-LINKS-20261227  priority: other  status: OPEN
goal: Use one native link for each of Back to home and both Start Free controls. Preserve the current appearance, freeSignupPath and both tracking calls.
why: On the base, each link contains a button. Edge and Firefox took two Tab stops per control in 24 of 24 visits on 89bbc6acf93ca7b7a6ed8e0754151c9d13f745dc.
branch: codex/seo-pricing-links-20261227
base: verdant-grow-diary at 4c3df95519e720ef7b657fcb3d904039496b2ec9
checkout: git fetch origin codex/seo-pricing-links-20261227 verdant-grow-diary && git switch codex/seo-pricing-links-20261227 && git merge --ff-only origin/codex/seo-pricing-links-20261227 && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3318
head_sha: 098284621e881e996d5cf22b48b3ba2da03a1d0b observed 2026-12-27 00:47 UTC (verified implementation commit immediately before this handoff). Check the latest resume here comment for the head that contains this entry.
state: Ready for independent review. The assigned work is complete on this branch.
current_step: Compare the final head from the resume comment with the base. Check all three links and both plan guards.
next_action: Independently review the exact PR head, its checks and the three changed files. Recheck the plan and footer event sources with the new tests.
post_merge_check: After release, match /version.json to the approved release. On signed-out /pricing, use Tab at 320 and 1366 px. Check one focus stop per control and compare the three href values. No activation or checkout. Reopen with this writer if any check fails.
active_writer: Codex (SEO, 01a2abef-7248-7a80-9f37-3497f01a36aa)
decisions: Use Button asChild so each control renders one native Link. Keep both signup paths on freeSignupPath. Put the existing tracking calls on the links so Enter and clicks both reach them once. Keep source footer on the lower link. Preserve #3243 and every other control.
tried_and_rejected: Changing tabIndex would leave invalid nested controls and keyboard activation could still miss the tracking handler.
commands: Use the pinned Bun lockfile (bun install --frozen-lockfile --ignore-scripts) in a disposable checkout with test-only public configuration. Run node node_modules/vitest/vitest.mjs run --no-cache --maxWorkers=2 --reporter=default --silent=true src/test/brand-logo-wordmark-accessible-name-20261226.test.tsx src/test/free-tier-pricing-contract.test.ts src/test/landing-page-accessibility-20261226.test.tsx src/test/paid-acquisition-attribution-rules.test.ts src/test/paywall-cta-no-nested-interactive.test.tsx src/test/pricing-ai-credit-note-no-works-today-claim.test.ts src/test/pricing-analytics-events.test.ts src/test/pricing-founder-counter-consistency.test.tsx src/test/pricing-founder-refund-slot-footnote.test.ts src/test/pricing-founder-retired.test.tsx src/test/pricing-history-truth.test.ts src/test/pricing-mobile-layout-safety.test.ts src/test/pricing-monthly-label-free-tent.test.tsx src/test/pricing-page-ai-plant-check-copy.test.ts src/test/pricing-page-csp-console.test.ts src/test/pricing-plan-preselect.test.ts src/test/pricing-proof-polish.test.tsx src/test/pricing-sandbox-test-mode-note-rendered.test.tsx src/test/pricing-ui.test.tsx src/test/pricing.test.ts src/test/signup-acquisition-rules.test.ts src/test/test-execution-manifest.test.ts src/test/v0-operating-loop-contract.test.ts src/test/pricing-link-keyboard.test.tsx src/test/pricing-current-plan-cta.test.tsx src/test/pricing-plan-rank.test.ts src/test/help-center-navigation.test.tsx && node node_modules/eslint/bin/eslint.js src/pages/Pricing.tsx src/test/pricing-link-keyboard.test.tsx && node node_modules/prettier/bin/prettier.cjs --check src/pages/Pricing.tsx src/test/pricing-link-keyboard.test.tsx && node --max-old-space-size=8192 node_modules/typescript/bin/tsc -p tsconfig.json --noEmit && node node_modules/vite/bin/vite.js build. For the keyboard check, compare signed-out /pricing on the base and this branch using Tab at 320, 379, 380, 390, 768 and 1366 px, with scripts on and off. Repeat 390 and 1366 px with scripts on and ?utm_source=landing_page&utm_medium=owned&utm_campaign=paid_launch. Do not follow the links.
files_touched: docs/agents/handoffs/SEO-PRICING-LINKS-20261227.md, src/pages/Pricing.tsx, src/test/pricing-link-keyboard.test.tsx
files_remaining: None for this scope
blockers: Independent review and repository checks pending. Release verification is NOT_MEASURED. No approval, merge, deployment, signup, checkout or paid action.
open_questions: None for the assigned fix.
gotchas: #3243 shipped at 4c3df95519e720ef7b657fcb3d904039496b2ec9. Its plan ranking and visibility rules are intact. Both builds have the same existing horizontal overflow on some small screens. A separate layout change is outside this assignment.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3243, https://github.com/Verdant-OS/verdant-grow-diary/pull/3313, https://github.com/Verdant-OS/verdant-grow-diary/pull/2246, https://github.com/Verdant-OS/verdant-grow-diary/pull/3318#issuecomment-8107418432, https://github.com/Verdant-OS/verdant-grow-diary/pull/3318/files
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3318/checks. Before the change, 5 of 8 new cases failed. After the change, 236 tests passed in 27 files including all 8 new cases, the plan guards and V0. Formatting, lint, TypeScript and both Vite builds passed. All 72 paired browser checks kept the same destinations, text, geometry, styling and other controls. Edge and Firefox each went from 6 to 3 stops in 14 of 14 keyboard checks. Default WebKit Tab skips plain links. All 3 links took direct focus in all 24 WebKit cases and their centers were unobstructed after scrolling into view.
reviewer_seat: Review requested from mcheekostick-web. Independent review of the completed change is pending.
reviewer_sha: NOT_MEASURED
session_state: Owner authorized completing #3318 in its current review state after #3243 shipped. No signup, checkout, paid requests, approvals, merge or release.
claimed_by: Codex (SEO, 01a2abef-7248-7a80-9f37-3497f01a36aa), 2026-12-27 00:24 UTC
owner: Codex (SEO, 01a2abef-7248-7a80-9f37-3497f01a36aa)
last_updated: 2026-12-26 18:48 CT, by Codex

task: SEO-PRICING-LINKS-20261227 — one stop per Pricing link
branch: codex/seo-pricing-links-20261227
head: 098284621e881e996d5cf22b48b3ba2da03a1d0b
done: Ready for independent review. The assigned work is complete on this branch.
verified: Before the change, 5 of 8 new cases failed. After the change, 236 tests passed in 27 files including all 8 new cases, the plan guards and V0. Formatting, lint, TypeScript and both Vite builds passed. All 72 paired browser checks kept the same destinations, text, geometry, styling and other controls. Edge and Firefox each went from 6 to 3 stops in 14 of 14 keyboard checks. Default WebKit Tab skips plain links.
not_done: Independent review and post-release check.
next: Independently review the exact PR head, its checks and the three changed files. Recheck the plan and footer event sources with the new tests.
holds: Independent review and repository checks pending. Release verification is NOT_MEASURED. No approval, merge, deployment, signup, checkout or paid action.
