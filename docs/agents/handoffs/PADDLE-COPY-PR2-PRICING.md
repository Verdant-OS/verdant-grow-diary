TASK PADDLE-COPY-PR2-PRICING  priority: other  status: OPEN
goal: Rename the visible product name to AI Plant Check on /pricing, add the plant-care-only line, and describe credit packs as in-product credits with no never-expire claim. Display copy only.
why: Paddle merchant review (Paddle support reply, 2026-12-02) judges the live site. Paddle's AUP bans medical advice (#15) and stored value (#10). Cheek picked the name AI Plant Check and said "Execute" on 2026-12-03 02:12 UTC. This is PR 2 of 5 in the Paddle copy set (#3149 homepage, #3150 Terms, #3151 how page, #3153 in-app).
branch: claude/project-thread-izqrrq
base: verdant-grow-diary (#3147 merged as 958d0a55f4ea87d3d3bdc494fbe1f2ea1d6b5c0b)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3154
head_sha: see PR head
state: pushed; base is verdant-grow-diary; this update does not change draft or ready
current_step: page-local Pricing.tsx strings are pinned by src/test/pricing-page-ai-plant-check-copy.test.ts. The JSX comment at the credit-pack section says AI Plant Check. creditPackEligibility.ts was left unchanged.
next_action: read required checks at the PR head after the single push
post_merge_check: after live /version.json reports the merge SHA, open /pricing signed out and confirm no visible "AI Doctor", the line "AI Plant Check covers plant care only, never human health" renders, and no "never expire" text remains
active_writer: Claude (thread session)
decisions: Route slugs, the metered id ai-doctor-review, src/config/pricing.ts (billing source of truth, used by /settings and /upgrade) and entitlement code are unchanged. The "One-time AI credit packs available" bullet stays: packs are gated to paid plans, so signed-out "Credit packs unavailable" is expected.
files_touched: src/constants/pricing.ts; src/pages/Pricing.tsx; src/constants/verdantSeoCopy.ts; src/test/pricing-ui.test.tsx; src/test/pricing.test.ts; src/test/founder-blueprint-retained-copy.test.tsx; src/test/pricing-ai-credit-note-no-works-today-claim.test.ts; src/test/pricing-faq-cancel-and-credit-packs-copy.test.ts; src/test/pricing-ai-plant-check-paddle-copy.test.ts; src/test/pricing-page-ai-plant-check-copy.test.ts; docs/agents/handoffs/PADDLE-COPY-PR2-PRICING.md.
files_remaining: none in this slice. Follow-ups outside it: src/config/pricing.ts copy ("300 AI Doctor credits / month", "How does the AI help?" answer) shown on /settings and /upgrade; src/lib/aiDoctorLowCreditTopUpViewModel.ts never-expire wording (in-app)
blockers: none for the merge. scorer-lock --report --strict in a clean worktree with no .claude/scorer-unlock.json exits 2 and lists the five already-modified locked tests. That exit is not an unlock. No unlock was granted, and those files were not edited in this merge.
commands: bun run typecheck (exit 0). bunx vitest run of the six prior pricing files plus src/test/pricing-page-ai-plant-check-copy.test.ts: 7 files, 107 tests, all passed. node scripts/scorer-lock.mjs --report --strict in a clean worktree with no .claude/scorer-unlock.json: exit 2; same five LOCKED modified files. That exit is not an unlock. creditPackEligibility.ts left unchanged because the sentence is mirrored under supabase/functions/_shared and pinned by locked tests.
claimed_by: Claude, 2026-12-03 02:20 UTC
owner: Claude
last_updated: 2026-12-03 05:00 CT, by Grok (page-string pin; no locked-test edit)
