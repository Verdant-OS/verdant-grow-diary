# PRICING-LATE-PLAN-PRESELECT-20261227

```text
TASK PRICING-LATE-PLAN-PRESELECT-20261227  priority: P2  status: OPEN
goal: (1) A Pro Monthly link must open /pricing on Monthly, also when the page is reached by an in-app redirect. (2) The Paddle price check must fail when a price buyers need is missing or archived, and when the retired Founder price is still active.
why: On the live site on 2026-12-27 14:27 CT (build 2cf6855d411c48ee160d580a6c380b430ec151c8, signed out), /billing/pro_monthly ended at /pricing?plan=pro_monthly with Annual on and $99 showing. A direct load of the same address shows Monthly, $12. A buyer who asked for Monthly is offered Annual. Matthew, 2026-12-27 14:32 CT: "Draft the fixes". Matthew, 2026-12-27 15:05 CT: "Unlock both files", for scripts/verify-paddle-craft-catalog.ts and scripts/render-paddle-craft-preflight-comment.mjs, with Founder archived and Craft allowed to be missing from live. Those words cover the code change only. They are not a yes to a merge, deploy, secret, setting or price change. Matthew marked the PR ready for review himself on 2026-12-27 at 16:34 CT.
branch: claude/project-thread-z9n2sj
base: verdant-grow-diary at 2cf6855d411c48ee160d580a6c380b430ec151c8
checkout: git fetch origin claude/project-thread-z9n2sj verdant-grow-diary && git switch claude/project-thread-z9n2sj && git merge origin/verdant-grow-diary
pr: #3320 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3320); its body names the head SHA and the CI runs
head_sha: the PR body names the full SHA
state: open, not merged; GitHub shows whether it is ready, approved or queued
current_step: RED measured in CI at 5d605099e50bc906a79d97e34800a6632426184a (test only, run 52168275736, shard 10/32): 6 cases of the new file failed on the old page. The fix is 023e9ba5994e2f563fb381653e57dbc375ff92e1. At 394e59b5edef8495ccb90c0ccfa55b6782bef74f the full run 52168922683 passed. The price check came after it. The PR body holds the result at the current head.
next_action: this PR is gated (billing page and tracked price-check scripts). It needs clean passes from both Seat A and Seat C at the same exact head, then Matthew's own-words yes in UK Cheese's chat naming #3320, the full SHA and the gated files, and Matthew's GitHub approval at that head. Then the Merge Steward queues it. A new commit voids earlier passes and the approval.
post_merge_check: on the live build that contains the merge, signed out, open /billing/pro_monthly: Monthly is on and $12 shows. Then /billing/pro_annual: Annual, $99. For the price check: once the owner has added the two Paddle read keys in GitHub, the nightly run lists every id with its own price id. NOT_MEASURED until then.
active_writer: Claude thread session (task u4aff534b25dd0a1776e88d3d4eaff813)
decisions:
- Cause (the toggle is measured, the router part is read from code): src/lib/routerCommittedLocation.ts reports the page being left until a navigation resolves, which the still-mounted page needs. So Pricing can render once with no plan, and its toggle state was initialised only in that render.
- The fix is in Pricing, not in the router layer: many pages rely on the committed-location rule, and react-router-compat-pending-location.test.tsx pins it.
- A new plan in the address is applied once, during render. A toggle click after that wins, and dropping the plan from the address changes nothing.
- Price check, cause: the old script asked Paddle to filter by external_id. Paddle's list-prices endpoint documents no such filter and returns the id as import_meta.external_id. In a simulated Paddle that ignores the parameter, one active price made all seven ids pass. Real Paddle was not called.
- Price check, fix: read the whole list, match import_meta.external_id, and fail when the list cannot be read to its end. What each id must look like is src/lib/paddleCatalogPreflightRules.ts, after docs/billing.md and docs/paddle-paid-launch-runbook.md.
- When Craft goes on sale in live, remove its two live entries in that file, so a missing Craft price fails again.
tried_and_rejected:
- Remounting Pricing with a key: it would drop open checkout-recovery and FAQ state.
- A test that mounts the real /billing/$plan redirect in a TanStack RouterProvider: it passed on the old page in run 52168275736, so it did not reproduce the live bug and was removed. The live check after merge is the evidence for the full path.
- An effect that sets the toggle: it adds a paint with the old period after the plan is known.
commands: bun run test:paddle-craft-preflight-renderer ; bun run test:paddle-craft-preflight-report ; bunx vitest run src/test/paddle-catalog-preflight-rules.test.ts src/test/paddle-preflight-verdict-plumbing.test.ts src/test/paddle-preflight-guards-credit-packs.test.ts src/test/pricing-late-plan-preselect.test.tsx src/test/legacy-billing-redirect-router.test.tsx src/test/pricing-plan-preselect.test.ts src/test/pricing-ui.test.tsx --reporter=dot ; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched: src/pages/Pricing.tsx; src/test/pricing-late-plan-preselect.test.tsx (new); scripts/verify-paddle-craft-catalog.ts and scripts/render-paddle-craft-preflight-comment.mjs (tracked checks, unlocked by Matthew); scripts/lib/paddleCatalogPrices.ts (new); src/lib/paddleCatalogPreflightRules.ts (new); src/test/paddle-catalog-preflight-rules.test.ts (new); README.md; this file
files_remaining: none
blockers: none for review. Local vitest, typecheck, lint and build were not run (dependencies are not installed there); CI is that evidence.
open_questions:
- .github/workflows/paddle-craft-catalog-preflight.yml starts on changes to the two scripts, not on changes to the two new files alone. Not changed here: .github is out of scope.
- A credit-pack link (?plan=credit_pack_50) that arrives the same way does not seed lastCheckoutSkuRef, which picks what "Try again" retries. Read in code, not reproduced, not changed here.
gotchas:
- src/test/legacy-billing-redirect-router.test.tsx passes with the bug present: its MemoryRouter does not go through the pending state the live router has.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3314
reviewer_seat: Seat A and Seat C, neither of which wrote this; Matthew relays
reviewer_sha: at 92f690d951bf226e44520dce07456a5d269eeb69, Seat A PASS (review 6524100928) and Seat C 0 P1 / 2 P2 (review 6524206208), both P2s about outdated wording in this file and the PR body. Those verdicts do not cover a later head; the PR holds the newest ones.
session_state: no routines, no paused workflows
claimed_by: Claude thread session (task u4aff534b25dd0a1776e88d3d4eaff813), 2026-12-27 20:39 UTC
owner: Claude thread session (task u4aff534b25dd0a1776e88d3d4eaff813)
last_updated: 2026-12-27 16:46 CT, by Claude thread session (task u4aff534b25dd0a1776e88d3d4eaff813)
```
