TASK SEO-PRICING-LINKS-20261227  priority: other  status: OPEN
goal: Use one native link for each of Back to home and both Start Free controls. Preserve the current appearance, freeSignupPath and both tracking calls.
why: The page nests a button inside each of these links. Edge and Firefox took two Tab stops per control in 24 of 24 visits on 89bbc6acf93ca7b7a6ed8e0754151c9d13f745dc.
branch: codex/seo-pricing-links-20261227
base: verdant-grow-diary at 58f21e42668b9c1f67fffee063dd82ce8c32a2c9
checkout: git fetch origin codex/seo-pricing-links-20261227 verdant-grow-diary && git switch codex/seo-pricing-links-20261227 && git merge --ff-only origin/codex/seo-pricing-links-20261227 && git rev-parse HEAD
pr: NOT_MEASURED (opening the draft with this entry)
head_sha: 58f21e42668b9c1f67fffee063dd82ce8c32a2c9 observed 2026-12-27 00:23 UTC (base before creating the draft). Check the latest resume here comment for the head that contains this entry.
state: Setting up the draft before implementation
current_step: Record the separate assignment and claim on the new PR before changing either source file.
next_action: Reproduce all three duplicated focus stops in a component test before editing Pricing.tsx.
post_merge_check: After release, match /version.json to the approved release. On signed-out /pricing, use Tab at 320 and 1366 px. Check one focus stop per control and compare the three href values. No activation or checkout. Reopen with this writer if any check fails.
active_writer: Codex (SEO, 01a2abef-7248-7a80-9f37-3497f01a36aa)
decisions: Limit this branch to signed-out navigation markup, its regression tests and this note. Preserve all tracking, visibility, purchase and plan logic.
tried_and_rejected: A tabIndex change leaves two interactive elements and does not fix the invalid nesting.
commands: bunx vitest run src/test/pricing-link-keyboard.test.tsx (after adding the new regression file)
files_touched: docs/agents/handoffs/SEO-PRICING-LINKS-20261227.md
files_remaining: src/pages/Pricing.tsx, src/test/pricing-link-keyboard.test.tsx
blockers: None for this draft. Release and approval remain outside this assignment.
open_questions: None for the assigned fix.
gotchas: PR #3243 at 0adb75ef0f3e47aa5e3a6a83f99fba33d5fbdbab changes both free CTA conditions. Preserve its guards if it lands first. Do not edit its branch.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3243, https://github.com/Verdant-OS/verdant-grow-diary/pull/3313, https://github.com/Verdant-OS/verdant-grow-diary/pull/2246
artifacts: NOT_MEASURED until PR creation. NOT_MEASURED for the fix. Baseline showed 72 extra Tab stops across 24 visits.
reviewer_seat: Unassigned. Coordinator selects an independent reviewer excluding this writer.
reviewer_sha: NOT_MEASURED
session_state: Owner authorized a separate draft, required notes and offline tests. No signup, checkout, paid requests, approvals, merge or release.
claimed_by: Codex (SEO, 01a2abef-7248-7a80-9f37-3497f01a36aa), 2026-12-27 00:23 UTC
owner: Codex (SEO, 01a2abef-7248-7a80-9f37-3497f01a36aa)
last_updated: 2026-12-26 18:23 CT, by Codex

task: SEO-PRICING-LINKS-20261227 — one stop per Pricing link
branch: codex/seo-pricing-links-20261227
head: 58f21e42668b9c1f67fffee063dd82ce8c32a2c9
done: Setting up the draft before implementation
verified: NOT_MEASURED for the fix. Baseline showed 72 extra Tab stops across 24 visits.
not_done: src/pages/Pricing.tsx, src/test/pricing-link-keyboard.test.tsx
next: Reproduce all three duplicated focus stops in a component test before editing Pricing.tsx.
holds: No merge or publication. Preserve #3243 separately.
