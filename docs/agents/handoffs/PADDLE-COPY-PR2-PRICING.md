TASK PADDLE-COPY-PR2-PRICING  priority: other  status: OPEN
goal: Rename the visible product name to AI Plant Check on /pricing, add the plant-care-only line, and describe credit packs as in-product credits with no never-expire claim. Display copy only.
why: Paddle merchant review (Paddle support reply, 2026-12-02) judges the live site. Paddle's AUP bans medical advice (#15) and stored value (#10). Cheek picked the name AI Plant Check and said "Execute" on 2026-12-03 02:12 UTC. This is PR 2 of 5 in the Paddle copy set (#3149 homepage, #3150 Terms, #3151 how page, #3153 in-app).
branch: claude/project-thread-izqrrq
base: claude/project-thread-1hkzag (stacked on #3147, which owns the "work today" credit line); retarget to verdant-grow-diary after #3147 merges
pr: see the PR that heads this branch
head_sha: set on the PR after push
state: pushed draft
current_step: copy changes in src/constants/pricing.ts, src/pages/Pricing.tsx and the pricing FAQ entry in src/constants/verdantSeoCopy.ts; five scorer pins renegotiated (display strings only); new test src/test/pricing-ai-plant-check-paddle-copy.test.ts
next_action: read the PR's required checks at the exact head; after #3147 merges, retarget the base to verdant-grow-diary and merge the base in
post_merge_check: after live /version.json reports the merge SHA, open /pricing signed out and confirm no visible "AI Doctor", the line "AI Plant Check covers plant care only, never human health" renders, and no "never expire" text remains
active_writer: Claude (thread session)
decisions: Route slugs, the metered id ai-doctor-review, src/config/pricing.ts (billing source of truth, used by /settings and /upgrade) and entitlement code are unchanged. The "One-time AI credit packs available" bullet stays: packs are gated to paid plans, so signed-out "Credit packs unavailable" is expected.
files_touched: src/constants/pricing.ts; src/pages/Pricing.tsx; src/constants/verdantSeoCopy.ts; src/test/pricing-ui.test.tsx; src/test/pricing.test.ts; src/test/founder-blueprint-retained-copy.test.tsx; src/test/pricing-ai-credit-note-no-works-today-claim.test.ts; src/test/pricing-faq-cancel-and-credit-packs-copy.test.ts; src/test/pricing-ai-plant-check-paddle-copy.test.ts
files_remaining: none in this slice. Follow-ups outside it: src/config/pricing.ts copy ("300 AI Doctor credits / month", "How does the AI help?" answer) shown on /settings and /upgrade; src/lib/aiDoctorLowCreditTopUpViewModel.ts never-expire wording (in-app)
blockers: local Vitest and typecheck not run: bun install --frozen-lockfile fails with proxy 403 on lockfile tarballs, and node_modules is absent. CI is the first run.
claimed_by: Claude, 2026-12-03 02:20 UTC
owner: Claude
last_updated: 2026-12-02 20:20 CT, by Claude
