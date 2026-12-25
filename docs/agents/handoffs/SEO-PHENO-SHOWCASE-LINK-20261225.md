# SEO-PHENO-SHOWCASE-LINK-20261225

```text
TASK SEO-PHENO-SHOWCASE-LINK-20261225  priority: other  status: OPEN
goal: Give the public comparison demo a crawlable link to the Pheno Expression Showcase.
why: The showcase is the only current sitemap page with no incoming anchor from another sitemap page. Existing sample cultivar links come from noindex pages. Readers of the public comparison cannot continue to the ten selectable examples.
branch: codex/seo-pheno-showcase-link
base: verdant-grow-diary
checkout: Before switching, run git fetch origin codex/seo-pheno-showcase-link verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-pheno-showcase-link && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3287
head_sha: 10730ac8c2b766c9fbafd2125681b55bf1b3bc84 (remote implementation observed 2026-12-25 09:22 UTC, see PR for subsequent documentation-only head)
state: Draft, implementation pushed. Independent review pending.
current_step: The red test found zero links. The fix passed 131 tests, ESLint, bun run typecheck:tsgo and bun run build. The built HTML has one link, both pages are self-canonical, and the destination has ten checkboxes.
next_action: Check the current draft head and runs. An independent reviewer can follow the anchor in the built demo HTML and verify the scope.
post_merge_check: After an owner-approved release, verify /version.json, then check the signed-out HTML of /pheno-comparison for one link to /pheno-expression-showcase. Follow it and confirm HTTP 200, a self-canonical URL and the selectable demo. Reopen on failure.
active_writer: Codex on this draft only
decisions: Add one descriptive anchor to the public preview and test its signed-out destination. Leave live hunts, fixtures, the shared presenter, footer and metadata unchanged.
tried_and_rejected: Links from noindex cultivar samples do not connect the two public demos. A global footer change would affect unrelated pages.
commands: node node_modules/vitest/vitest.mjs run src/test/pheno-comparison src/test/pheno-expression-showcase src/test/pheno-copy-regression.test.ts src/test/public-page-recovery-navigation.test.tsx src/test/v0-operating-loop-contract.test.ts --reporter=dot && bun run typecheck:tsgo && bun run build
files_touched: docs/agents/handoffs/SEO-PHENO-SHOWCASE-LINK-20261225.md, src/pages/PhenoComparison.tsx, src/test/pheno-comparison-public.test.tsx
files_remaining: None planned. Verify any new review findings before changes.
blockers: Independent review, required checks and founder decisions on merge and release remain outstanding. Keep the draft unqueued.
open_questions: None for the scoped draft.
gotchas: Keep the link outside the shared presenter. The destination is a demo. No claims about search rankings or new indexing.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3287 | https://verdantgrowdiary.com/pheno-comparison | https://verdantgrowdiary.com/pheno-expression-showcase | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51762326780/job/160020194999
artifacts: Live c981bbcb4156ca15e73e664894a001db76910333 reached 67/68 by traversing links among sitemap pages from /. Substituting the built preview HTML reached 68/68. This local check measures paths, not indexing.
reviewer_seat: Pending independent reviewer. Codex is an author.
reviewer_sha: NOT_MEASURED
session_state: Draft only. No merge, release, credential, setting, analytics, authentication or database change.
claimed_by: Codex, 2026-12-25 09:12 UTC
owner: Codex for this draft only
last_updated: 2026-12-25 09:22 UTC
```

## Resume note

```text
task: SEO-PHENO-SHOWCASE-LINK-20261225 | Give the public comparison demo a crawlable link to the Pheno Expression Showcase.
branch: codex/seo-pheno-showcase-link
head: 10730ac8c2b766c9fbafd2125681b55bf1b3bc84 (remote, 2026-12-25 09:22 UTC)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3287
done: One crawlable anchor in the comparison page links to ten demo examples. The live hunt and shared presenter remain unchanged.
verified: The red test found zero links. The fix passed 131 tests, ESLint, bun run typecheck:tsgo and bun run build. The built HTML has one link, both pages are self-canonical, and the destination has ten checkboxes.
not_done: Independent review, resolution of the shared dependency scan, owner approval, integration and live verification.
next: Check the current draft head and runs. An independent reviewer can follow the anchor in the built demo HTML and verify the scope.
holds: Independent review, required checks and founder decisions on merge and release remain outstanding. Keep the draft unqueued.
```
